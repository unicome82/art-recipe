import { createPortal } from 'react-dom';
import Toast from './components/Toast';
import { useTranslation } from 'react-i18next';
import Icon from './components/Icon';
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Header from './components/Header';
import { LoadingMark } from './components/Logo';
import Gallery from './components/Gallery';
import CollectionSort from './components/CollectionSort';
import type { GalleryTile } from './types';
import { sortCollection } from './utils/collectionSort';
import type { GallerySort, CollectionSort as SortOrder } from './utils/collectionSort';
import Filter, { SelectedFilters } from './components/Filter';
import SelectionSummary from './components/SelectionSummary';
import ImageDetail from './components/ImageDetail';
import ImagePreview from './components/ImagePreview';
import {
  isCustomOption,
  leadCategory,
  makeImagePrompt,
  selectionVersion,
  type Option as CatalogOption,
  type Selection,
} from './utils/promptBuilder';
import { allCatalog, newCatalog } from './utils/catalogs';
import {
  useGalleryImage,
  useImageGallery,
  adminHideImage,
  adminSuspendImageOwner,
  adminRemoveImage,
  usePublicFavorites,
  usePublicImageSettings,
  usePublicGallery,
} from './utils/imageGallery';
import { normalizeRatio } from './utils/filters';
import { compactQuery, mobileQuery, useMediaQuery } from './utils/useMediaQuery';
import { filterCatalog, useGalleryFilters } from './utils/useGalleryFilters';
import {
  newBuilderSettings,
  readBuilderOptions,
  visibleBuilderOptions,
  type BuilderOptions,
} from './utils/builderOptions';
import { useBuilderDraft, type PresetSettings } from './utils/useBuilderDraft';
import { closeSheet } from './utils/sheetDialogs';
import { automaticFilenamePrefix } from './utils/imageName';
import { optionLabelKey } from './utils/optionChoices';
import { usePresets } from './utils/usePresets';
import { supabase } from './utils/supabase';
import { useNearViewport } from './utils/useNearViewport';
import { cachedPublicThumbnail } from './utils/publicThumbnails';
import { useSignedThumbnail } from './utils/signedThumbnails';
import { useFavorites } from './utils/useFavorites';
import { readViewState, writeViewState } from './utils/urlState';
import { lazyChunk } from './utils/reloadOnStaleChunk';

// Screens opened on demand load separately, so the gallery's own code arrives first.
const Builder = lazyChunk(() => import('./components/promptbuilder/Builder'));
const UploadImage = lazyChunk(() => import('./components/UploadImage'));
const Presets = lazyChunk(() => import('./components/promptbuilder/Presets'));
// Image storage counted toward the plan: every saved image with its thumbnail.
function storageUsed(tiles: { bytes: number }[]) {
  return tiles.reduce((total, tile) => total + tile.bytes, 0);
}

export type SignInAction =
  | 'builder'
  | 'favorites'
  | 'prompts'
  | 'upload'
  | 'account'
  | { favoriteId: string };

export default function App({
  userId,
  email,
  uploadPrefix,
  avatarUrl,
  paid,
  emailLogin,
  signIn,
  initialAction,
  onInitialActionHandled,
}: {
  userId?: string;
  email: string;
  uploadPrefix: string;
  avatarUrl?: string;
  paid: boolean;
  // Email-and-password accounts can change their password; Google accounts have none.
  emailLogin: boolean;
  signIn: (action: SignInAction) => void;
  initialAction: SignInAction | null;
  onInitialActionHandled: () => void;
}) {
  useEffect(() => {
    if (userId && initialAction) onInitialActionHandled();
  }, [userId, initialAction, onInitialActionHandled]);
  const automaticPrefix = userId ? automaticFilenamePrefix(userId) : '';
  const { t } = useTranslation();
  const [copyFallback, setCopyFallback] = useState('');
  const [builderWidth, setBuilderWidth] = useState(280);
  // The address restores the last screen after a refresh or sign-in; a sign-in action wins.
  const [restored] = useState(() => {
    const state = readViewState(window.location.search);
    const signedIn = Boolean(userId);
    return {
      ...state,
      // Favorites, prompts and the builder need an account.
      view: signedIn && !initialAction ? state.view : 'gallery',
      builder: !initialAction && signedIn && state.builder,
      // A screen chosen at sign-in replaces the image that was open before it.
      image: initialAction && typeof initialAction !== 'object' ? null : state.image,
      zoom: state.zoom && (!initialAction || typeof initialAction === 'object'),
      defaultPanel: window.innerWidth > 1100,
    };
  });
  const [builder, setBuilder] = useState(() => restored.panel ?? restored.defaultPanel);
  const [filterClosing, setFilterClosing] = useState(false);
  const afterFilterClose = useRef<(() => void) | null>(null);
  function finishFilterClose() {
    setBuilder(false);
    setFilterClosing(false);
    const after = afterFilterClose.current;
    afterFilterClose.current = null;
    after?.();
  }
  function closeFilter(after?: () => void) {
    if (filterClosing) return;
    if (
      builder &&
      matchMedia(mobileQuery).matches &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      afterFilterClose.current = after ?? null;
      setFilterClosing(true);
    } else {
      setBuilder(false);
      after?.();
    }
  }
  useEffect(() => {
    if (!filterClosing) return;
    const timer = setTimeout(finishFilterClose, 350);
    return () => clearTimeout(timer);
  }, [filterClosing]);
  const [upload, setUpload] = useState<{ promptId?: string } | null>(
    initialAction === 'upload' ? {} : null,
  );
  const [composerOpen, setComposerOpen] = useState(initialAction === 'builder' || restored.builder);
  const [presetOpen, setPresetOpen] = useState(
    initialAction === 'prompts' || initialAction === 'upload' || restored.view === 'prompts',
  );
  const promptView = presetOpen;
  const [favoriteSort, setFavoriteSort] = useState<SortOrder>(restored.favoriteSort);
  const [gallerySort, setGallerySort] = useState<GallerySort>(restored.sort);
  const [largeThumbnails, setLargeThumbnails] = useState(restored.large);
  const [selectedId, setSelectedId] = useState<string | null>(restored.image);
  const [onlySaved, setOnlySaved] = useState(
    initialAction === 'favorites' || restored.view === 'favorites',
  );
  const favoriteIds = useFavorites(
    userId,
    initialAction && typeof initialAction === 'object' ? initialAction.favoriteId : undefined,
  );
  const bookmarks = favoriteIds.ids;
  const images = useImageGallery(userId);
  // Mirrors the panel's filters for the server query; set after the filters are computed below.
  const [publicFilters, setPublicFilters] = useState<Selection>({});
  const publicGallery = usePublicGallery(userId, gallerySort, publicFilters);
  const [loadMoreArea, setLoadMoreArea] = useState<HTMLDivElement | null>(null);
  const nearLoadMore = useNearViewport(loadMoreArea, 800);
  const { hasMore: publicHasMore, state: publicState, more: loadMorePublic } = publicGallery;
  // Fetch the next page as the end of the gallery approaches; the button remains as a fallback.
  useEffect(() => {
    if (nearLoadMore && publicHasMore && publicState === 'ready') loadMorePublic();
  }, [nearLoadMore, publicHasMore, publicState]);
  // Fetch the on-demand screens once the first gallery page is in, ahead of their first use.
  useEffect(() => {
    // Signed out, these buttons open sign-in instead.
    if (publicState !== 'ready' || !userId) return;
    const timer = window.setTimeout(() => {
      void Builder.preload();
      void UploadImage.preload();
      void Presets.preload();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [publicState === 'ready', userId]);
  const favorites = usePublicFavorites(onlySaved && favoriteIds.ready ? bookmarks : null);
  const ownedById = new Map(images.tiles.map((tile) => [tile.id, tile]));
  const publicIds = new Set(publicGallery.tiles.map((tile) => tile.id));
  const galleryTiles = presetOpen
    ? images.tiles
    : onlySaved
      ? [...images.tiles, ...favorites.tiles.filter((tile) => !ownedById.has(tile.id))]
      : [
          ...publicGallery.tiles.map((tile) => ownedById.get(tile.id) ?? tile),
          ...images.tiles.filter((tile) => !publicIds.has(tile.id)),
        ];
  const galleryState = presetOpen
    ? images.state
    : onlySaved
      ? favorites.state
      : publicGallery.state;
  const retryGallery = presetOpen
    ? () => images.refresh(true)
    : onlySaved
      ? favorites.retry
      : publicGallery.retry;
  const filtersOpen = builder && !promptView;
  const selected = galleryTiles.find((tile) => tile.id === selectedId);
  const owned = selected && ownedById.get(selected.id);
  // Admin tools appear on other members' images; the server checks admin access again.
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    const client = supabase;
    if (!client || !userId) return;
    let active = true;
    void client.rpc('is_studio_admin').then(({ data }) => {
      if (active) setIsAdmin(data === true);
    });
    return () => {
      active = false;
    };
  }, [userId]);
  const detail = owned ?? selected;
  // Signed-in visitors load another member's settings for the prompt and restore button;
  // signed-out visitors see only the image's filter tags.
  const publicSettings = usePublicImageSettings(userId && selected && !owned ? selected.id : null);
  const settings = owned ?? (userId ? publicSettings : selected);
  const fullImage = useGalleryImage(
    detail && !detail.deleting ? detail.id : null,
    'full',
    !owned,
    owned ? undefined : selected?.fileKey,
  );
  const detailThumbnail = useSignedThumbnail(
    owned && !owned.deleting && !selected?.thumb ? owned.id : null,
  );
  // Compact screens show the filter and the detail as overlays, so only one stays open.
  const compact = useMediaQuery(compactQuery);
  useEffect(() => {
    if (compact && selected) setBuilder(false);
  }, [compact, selected]);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [toast, setToast] = useState('');
  const [toastVersion, setToastVersion] = useState(0);
  const [toastCentered, setToastCentered] = useState(false);
  const [modal, setModal] = useState<'prompt' | 'image' | null>(restored.zoom ? 'image' : null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const legacyWarningRef = useRef<HTMLDialogElement>(null);
  const [legacyBuilderAction, setLegacyBuilderAction] = useState<(() => void) | null>(null);
  const dismissLegacyWarning = () =>
    closeSheet(legacyWarningRef.current, () => setLegacyBuilderAction(null));
  const galleryRef = useRef<HTMLElement>(null);
  function resetGalleryScroll(behavior: ScrollBehavior = 'auto') {
    const scroller = compact ? window : galleryRef.current;
    scroller?.scrollTo({ top: 0, behavior });
    setHeaderHidden(false);
  }
  // Bump the version so a repeated message restarts its timer.
  // A centered toast stands on its own, apart from the control that was pressed.
  function showToast(message: string, centered = false) {
    setToastCentered(centered);
    setToast(message);
    setToastVersion((version) => version + 1);
  }
  const gallery = useGalleryFilters({
    tiles: galleryTiles,
    onlySaved,
    bookmarks,
    favoriteSort,
    gallerySort,
    extraOptions: presetOpen || onlySaved ? undefined : publicGallery.options,
    onChange: () => setSelectedId(null),
    initialFilters: restored.filters,
    initialQuery: restored.query,
  });
  const { effectiveFilters, filterType, query, displayGroups } = gallery;
  const screen = presetOpen ? 'prompts' : onlySaved ? 'favorites' : 'gallery';
  const address = writeViewState(
    {
      view: screen,
      image: selectedId,
      zoom: modal === 'image',
      builder: composerOpen,
      panel: builder === restored.defaultPanel ? null : builder,
      filters: gallery.selection,
      query,
      sort: gallerySort,
      favoriteSort,
      large: largeThumbnails,
    },
    window.location.search,
  );
  const historyScreen = useRef<{ view: typeof screen; builder: boolean } | null>(null);
  useEffect(() => {
    const previous = historyScreen.current;
    historyScreen.current = { view: screen, builder: composerOpen };
    if (address === window.location.search) return;
    const { pathname, hash } = window.location;
    const url = pathname + address + hash;
    if (previous && (previous.view !== screen || previous.builder !== composerOpen))
      window.history.pushState(null, '', url);
    else window.history.replaceState(window.history.state, '', url);
  });
  const publicFiltersKey = JSON.stringify(effectiveFilters);
  useEffect(() => setPublicFilters(JSON.parse(publicFiltersKey)), [publicFiltersKey]);
  const settingsKey = `my-studio-builder-options-new:${userId}`;
  const [builderOptions, setBuilderOptions] = useState(() => readBuilderOptions(settingsKey));
  function builderCatalog(options: BuilderOptions) {
    return visibleBuilderOptions(
      [...newCatalog, ...options.custom.filter((option) => paid || !option.groupLabel)],
      options.hidden,
    );
  }
  const visibleCatalog = builderCatalog(builderOptions);
  const draft = useBuilderDraft(visibleCatalog, newCatalog);
  function openBuilderSettings<T extends PresetSettings>(settings: T, open: (settings: T) => void) {
    if (selectionVersion(settings.selection) === 'new') {
      open(settings);
      return;
    }
    setLegacyBuilderAction(() => () => open(newBuilderSettings(settings, newCatalog)));
  }
  useLayoutEffect(() => {
    if (legacyBuilderAction) legacyWarningRef.current?.showModal();
  }, [legacyBuilderAction]);
  useEffect(() => {
    function restoreScreen() {
      setLegacyBuilderAction(null);
      const next = readViewState(window.location.search);
      const view = userId ? next.view : 'gallery';
      const composer = Boolean(userId) && next.builder;
      historyScreen.current = { view, builder: composer };
      afterFilterClose.current = null;
      setFilterClosing(false);
      setPresetOpen(view === 'prompts');
      setOnlySaved(view === 'favorites');
      if (!composer) draft.endEdit();
      setComposerOpen(composer);
      setBuilder(!matchMedia(mobileQuery).matches && (next.panel ?? restored.defaultPanel));
      setSelectedId(null);
      setModal(null);
      setCopyFallback('');
      setUpload(null);
      setGallerySort(next.sort);
      setFavoriteSort(next.favoriteSort);
      setLargeThumbnails(next.large);
      gallery.restore(next.filters, next.query);
    }
    window.addEventListener('popstate', restoreScreen);
    return () => window.removeEventListener('popstate', restoreScreen);
  }, [userId, restored.defaultPanel, draft.endEdit, gallery.restore]);
  function saveBuilderOptions(options: BuilderOptions) {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(options));
    } catch {
      return false;
    }
    setBuilderOptions(options);
    draft.reset(builderCatalog(options));
    // Toasts go inside the top open popup; wait for the settings popup to close first.
    window.setTimeout(() => showToast('Settings saved.', true));
    return true;
  }
  const presets = usePresets({ userId, filterType, query, effectiveFilters, showToast });
  const promptChoices = presets.allPresets.map((preset) => {
    const category = leadCategory(preset.photo, preset.design, selectionVersion(preset.selection));
    const option = [...allCatalog, ...(preset.customOptions ?? [])].find(
      (entry) => entry.category === category && entry.id === preset.selection[category]?.[0],
    );
    return {
      id: preset.id,
      name:
        preset.fields.Subject?.trim() ||
        (option
          ? isCustomOption(option)
            ? option.label
            : t(optionLabelKey(option))
          : t('Untitled mockup')),
    };
  });
  const savedPromptIds = new Set(presets.allPresets.map(({ id }) => id));
  const visiblePromptIds = new Set(presets.visiblePresets.map(({ id }) => id));
  const unassigned = (tile: GalleryTile) => !tile.promptId || !savedPromptIds.has(tile.promptId);
  // The prompt list always shows images newest first, whatever the gallery sort.
  const promptTiles = promptView
    ? sortCollection(
        displayGroups[0].tiles.filter(
          (tile) =>
            unassigned(tile) || (!tile.deleting && visiblePromptIds.has(tile.promptId ?? '')),
        ),
        'newest',
        (tile) => tile.added,
      )
    : [];
  function openUpload() {
    if (!userId) return signIn('upload');
    setUpload({});
  }

  function openComposer() {
    if (!userId) return signIn('builder');
    draft.applyFilters(effectiveFilters, filterType);
    if (filtersOpen && matchMedia(mobileQuery).matches) {
      closeFilter(() => setComposerOpen(true));
      return;
    }
    if (matchMedia(compactQuery).matches) setBuilder(false);
    setComposerOpen(true);
  }
  function toggleBookmark(id: string) {
    if (!userId) return signIn({ favoriteId: id });
    void favoriteIds.toggle(id).then((saved) => {
      if (!saved) showToast('Could not update favorites. Try again.');
    });
  }
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(timer);
  }, [toast, toastVersion]);
  useEffect(() => {
    if (modal === 'prompt') modalRef.current?.showModal();
    else modalRef.current?.close();
  }, [modal]);
  // Opening or closing a panel reflows the gallery and moves the scroll position;
  // those jumps are not the user scrolling up, so they leave the header as it is.
  const layoutShiftUntil = useRef(0);
  useLayoutEffect(() => {
    layoutShiftUntil.current = performance.now() + 400;
  }, [selectedId, builder, filterClosing, composerOpen, presetOpen, modal]);
  useEffect(() => {
    // CSS owns the header height and sticky offsets; JS only reads scroll direction.
    const header = document.querySelector<HTMLElement>('.header');
    const galleryScroller = compact ? null : galleryRef.current;
    const scroller = galleryScroller ?? window;
    const scrollPosition = () => galleryScroller?.scrollTop ?? window.scrollY;
    let lastY = scrollPosition();
    const scroll = () => {
      const y = Math.max(0, scrollPosition());
      const delta = y - lastY;
      // Hiding the header expands the gallery and can clamp its scroll position at the end.
      const clampedAtBottom =
        galleryScroller &&
        delta < 0 &&
        y > 0 &&
        y >= galleryScroller.scrollHeight - galleryScroller.clientHeight - 1;
      if (clampedAtBottom) {
        lastY = y;
      } else if (y <= (header?.offsetHeight ?? 0)) {
        setHeaderHidden(false);
        lastY = y;
      } else if (
        performance.now() < layoutShiftUntil.current ||
        document.querySelector('dialog[open]')
      ) {
        lastY = y;
      } else if (Math.abs(delta) >= 8) {
        setHeaderHidden(delta > 0 && !header?.contains(document.activeElement));
        lastY = y;
      }
    };
    const reveal = () => setHeaderHidden(false);
    reveal();
    scroller.addEventListener('scroll', scroll, { passive: true });
    header?.addEventListener('focusin', reveal);
    return () => {
      scroller.removeEventListener('scroll', scroll);
      header?.removeEventListener('focusin', reveal);
    };
  }, [compact]);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard');
    } catch {
      showToast('Clipboard unavailable. Select and copy the prompt manually.');
      setCopyFallback(text);
      setModal('prompt');
    }
  }
  async function copyImage() {
    if (!fullImage.url) return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error();
      const image = new Image();
      image.src = fullImage.url;
      const png = image.decode().then(() => {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error();
        context.drawImage(image, 0, 0);
        return new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error())), 'image/png');
        });
      });
      // Start the clipboard write during the click, before the image finishes decoding.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not copy the image.');
    }
  }
  // Staying keeps the builder open, as when saving before opening builder settings.
  async function saveDraft(stay = false) {
    if (draft.pending) return 'Could not save the prompt. Try again.';
    const error = await presets.save(draft.settings, draft.editingId ?? undefined);
    if (error || stay) return error;
    closeComposer();
    if (draft.editingId) return null;
    setPresetOpen(true);
    setOnlySaved(false);
    setSelectedId(null);
    gallery.clearAll();
    resetGalleryScroll();
    return null;
  }
  function closeComposer() {
    draft.endEdit();
    setComposerOpen(false);
  }
  const snapshot = settings?.type
    ? {
        photo: settings.type === 'photo',
        design: settings.type === 'design',
        selection: settings.selection,
        fields: settings.fields,
        customOptions: settings.customOptions,
      }
    : null;
  const detailCatalog = [...allCatalog, ...(snapshot?.customOptions ?? [])];
  const detailPrompt =
    detail && settings?.type && snapshot
      ? makeImagePrompt(
          detailCatalog,
          snapshot.selection,
          {
            ...snapshot.fields,
            'Aspect Ratio': normalizeRatio(`${detail.width}:${detail.height}`),
          },
          settings.type,
        )
      : '';
  return (
    <>
      <Header
        signIn={() => signIn('account')}
        account={
          userId
            ? {
                email,
                uploadPrefix,
                automaticPrefix,
                avatarUrl,
                emailLogin,
                imageUsage: images.state === 'ready' ? storageUsed(images.tiles) : images.state,
                promptUsage:
                  presets.loadState === 'ready' ? presets.allPresets.length : presets.loadState,
                retryUsage: () => {
                  if (images.state === 'error') images.refresh(true);
                  if (presets.loadState === 'error') presets.retry();
                },
              }
            : undefined
        }
        hidden={headerHidden}
        home={() => {
          gallery.clearAll();
          closeComposer();
          setOnlySaved(false);
          setPresetOpen(false);
          setSelectedId(null);
          setModal(null);
          setCopyFallback('');
          resetGalleryScroll('instant');
        }}
        query={query}
        search={gallery.search}
        showBookmarks={onlySaved}
        showPrompts={presetOpen}
        toggleBookmarks={() => {
          if (!userId) return signIn('favorites');
          setOnlySaved(!onlySaved);
          gallery.clearAll();
          setPresetOpen(false);
          setSelectedId(null);
          resetGalleryScroll();
        }}
        togglePrompts={() => {
          if (!userId) return signIn('prompts');
          setPresetOpen(!presetOpen);
          gallery.clearAll();
          setOnlySaved(false);
          setSelectedId(null);
          resetGalleryScroll();
        }}
      />
      <div
        className={
          'workspace ' + (filtersOpen ? 'with-builder ' : '') + (selected ? 'with-detail' : '')
        }
        style={{ '--builder-width': `${builderWidth}px` } as CSSProperties}
      >
        {filtersOpen && (
          <>
            <button
              className="mobile-scrim"
              aria-label={t('Close filters')}
              onClick={() => closeFilter()}
            />
            <Filter
              width={builderWidth}
              resize={setBuilderWidth}
              catalog={gallery.availableCatalog}
              filters={gallery.filters}
              effectiveFilters={effectiveFilters}
              toggle={gallery.toggle}
              reset={gallery.reset}
              close={() => closeFilter()}
              closing={filterClosing}
              closed={finishFilterClose}
              compose={openComposer}
            />
          </>
        )}
        <main
          ref={galleryRef}
          className="gallery"
          aria-label={t(
            promptView
              ? 'Saved mockups'
              : presetOpen
                ? 'My gallery'
                : onlySaved
                  ? 'Favorites'
                  : 'Image gallery',
          )}
        >
          {!promptView && (
            <div className="results-heading">
              <div className="section-heading">
                <div className="results-heading-start">
                  <button
                    className="icon-button filter-toggle"
                    aria-label={t('Toggle filters')}
                    aria-pressed={builder}
                    aria-expanded={builder}
                    onClick={() => {
                      if (builder) return closeFilter();
                      if (compact) setSelectedId(null);
                      setBuilder(true);
                    }}
                  >
                    <Icon name="filter_list" size="20" />
                  </button>
                  <span className="result-count" role="status" aria-live="polite">
                    {displayGroups[0].tiles.length}
                  </span>
                </div>
                <div className="gallery-heading-actions">
                  {onlySaved ? (
                    <CollectionSort value={favoriteSort} change={setFavoriteSort} />
                  ) : (
                    <CollectionSort value={gallerySort} change={setGallerySort} random />
                  )}
                  <div className="thumbnail-sizes" role="group" aria-label={t('Thumbnail size')}>
                    <button
                      className="icon-button"
                      aria-label={t('Small thumbnails')}
                      title={t('Small thumbnails')}
                      aria-pressed={!largeThumbnails}
                      onClick={() => setLargeThumbnails(false)}
                    >
                      <Icon name="grid_view" size="20" className={!largeThumbnails ? 'fill' : ''} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t('Large thumbnails')}
                      title={t('Large thumbnails')}
                      aria-pressed={largeThumbnails}
                      onClick={() => setLargeThumbnails(true)}
                    >
                      <Icon
                        name="view_agenda"
                        size="20"
                        className={largeThumbnails ? 'fill' : ''}
                      />
                    </button>
                  </div>
                </div>
              </div>
              {Object.keys(effectiveFilters).length > 0 && (
                <SelectionSummary label={t('Selected filters')}>
                  <SelectedFilters
                    catalog={gallery.availableCatalog}
                    filters={effectiveFilters}
                    remove={gallery.toggle}
                  />
                </SelectionSummary>
              )}
            </div>
          )}
          {promptView ? (
            <Suspense fallback={<LoadingMark label={t('Loading gallery…')} screen />}>
              <Presets
                presets={presets.visiblePresets}
                loadState={presets.loadState}
                retry={presets.retry}
                localCount={presets.localCount}
                importing={presets.importing}
                importLocal={presets.importLocal}
                catalog={allCatalog}
                upload={(promptId) => setUpload({ promptId })}
                edit={(preset) =>
                  openBuilderSettings(preset, (settings) => {
                    draft.startEdit(settings);
                    setComposerOpen(true);
                  })
                }
                remove={async (id) => {
                  const removed = await presets.remove(id);
                  if (removed && selected?.promptId === id) setSelectedId(null);
                  return removed;
                }}
                hasLinkedImages={(id) => images.tiles.some((tile) => tile.promptId === id)}
                copy={copy}
                gallery={(promptId) => {
                  const belongs = promptId
                    ? (tile: GalleryTile) => tile.promptId === promptId
                    : unassigned;
                  const tiles = promptTiles.filter(belongs);
                  if (!tiles.length) return null;
                  return (
                    <Gallery
                      largeThumbnails={largeThumbnails}
                      groups={[
                        {
                          id: 'all',
                          label: '',
                          tiles,
                        },
                      ]}
                      bookmarks={bookmarks}
                      selectedId={selected && belongs(selected) ? selected.id : undefined}
                      emptyMessage="No images"
                      tagLabel={(tile) => {
                        if (!tile.type || tile.label === tile.fileName) return tile.group;
                        const category = leadCategory(
                          tile.type === 'photo',
                          tile.type === 'design',
                          selectionVersion(tile.selection),
                        );
                        return isCustomOption({ id: tile.group })
                          ? tile.label
                          : t(optionLabelKey({ label: tile.label, category }));
                      }}
                      select={(tile) => {
                        if (compact) setBuilder(false);
                        setSelectedId(tile.id);
                      }}
                      toggleBookmark={userId ? toggleBookmark : undefined}
                    />
                  );
                }}
              />
            </Suspense>
          ) : galleryState !== 'ready' && galleryTiles.length === 0 ? (
            <div className="empty-state">
              {galleryState === 'loading' ? (
                <LoadingMark label={t('Loading gallery…')} screen />
              ) : (
                <>
                  <p role="alert">{t('Could not load the gallery.')}</p>
                  <button className="secondary" onClick={retryGallery}>
                    {t('Try again')}
                  </button>
                </>
              )}
            </div>
          ) : (
            <Gallery
              largeThumbnails={largeThumbnails}
              groups={displayGroups.filter((group) => group.id === 'all' || group.tiles.length > 0)}
              bookmarks={bookmarks}
              selectedId={selected?.id}
              emptyMessage={
                query || Object.values(effectiveFilters).some((ids) => ids.length)
                  ? 'No results'
                  : onlySaved
                    ? 'No bookmarks'
                    : 'No images'
              }
              select={(tile) => {
                if (compact) setBuilder(false);
                setSelectedId(tile.id);
              }}
              toggleBookmark={userId ? toggleBookmark : undefined}
            />
          )}
          {!presetOpen &&
            !onlySaved &&
            galleryTiles.length > 0 &&
            (publicGallery.hasMore || publicGallery.state === 'error') && (
              <div className="gallery-more" ref={setLoadMoreArea}>
                {publicGallery.state === 'loading' ? (
                  <LoadingMark label={t('Loading gallery…')} />
                ) : (
                  <button
                    className="secondary"
                    onClick={
                      publicGallery.state === 'error' ? publicGallery.retry : publicGallery.more
                    }
                  >
                    {t(publicGallery.state === 'error' ? 'Try again' : 'Load more images')}
                  </button>
                )}
              </div>
            )}
          <footer className="site-footer">
            {t('Copyright notice', { year: new Date().getFullYear() })}
          </footer>
          <div className="gallery-actions">
            <button
              type="button"
              className="gallery-action upload-floating"
              onClick={openUpload}
              aria-label={t('Upload images')}
              title={t('Upload images')}
            >
              <Icon name="cloud_upload" size="24" />
              <span className="gallery-action-label" aria-hidden="true">
                {t('Upload Image label')}
              </span>
            </button>
            <button
              className="primary gallery-action compose-floating"
              onClick={openComposer}
              aria-label={t('Generate prompt')}
            >
              <Icon name="auto_awesome" size="24" className="fill" />
              <span className="gallery-action-label" aria-hidden="true">
                {t('Generate Prompt label')}
              </span>
            </button>
          </div>
        </main>
        {selected && (
          <>
            <button
              className="detail-scrim"
              aria-label={t('Close image detail')}
              onClick={() => setSelectedId(null)}
            />
            <ImageDetail
              key={selected.id}
              image={{
                ...(detail ?? selected),
                thumb:
                  (selected.thumb && (cachedPublicThumbnail(selected.id) ?? selected.thumb)) ||
                  detailThumbnail.url,
                src: fullImage.url,
              }}
              prompts={promptChoices}
              promptsReady={presets.loadState === 'ready'}
              imageError={fullImage.error}
              retryImage={fullImage.retry}
              bookmarked={bookmarks.includes(selected.id)}
              stylePrompt={detailPrompt}
              copyImage={copyImage}
              promptOptions={snapshot ? { catalog: detailCatalog, ...snapshot } : null}
              guest={!userId}
              restore={
                snapshot && userId
                  ? () =>
                      openBuilderSettings(snapshot, (settings) => {
                        setSelectedId(null);
                        draft.restoreCopy(settings);
                        if (compact) setBuilder(false);
                        setComposerOpen(true);
                      })
                  : undefined
              }
              update={
                owned && !owned.deleting
                  ? (name, visibility, promptId) =>
                      images.update(owned.id, name, visibility, promptId)
                  : undefined
              }
              remove={
                owned
                  ? async () => {
                      try {
                        await images.remove(selected.id);
                        publicGallery.refresh();
                        favoriteIds.forget(selected.id);
                        setSelectedId((current) => (current === selected.id ? null : current));
                        showToast('Image deleted.');
                        return true;
                      } catch {
                        return false;
                      }
                    }
                  : undefined
              }
              moderate={
                isAdmin && !owned
                  ? {
                      // The admin keeps seeing a hidden image, so the detail stays open.
                      hide:
                        selected.visibility !== 'private'
                          ? async () => {
                              try {
                                await adminHideImage(selected.id, true);
                              } catch {
                                return false;
                              }
                              publicGallery.refresh();
                              showToast('Image hidden.');
                              return true;
                            }
                          : undefined,
                      unhide:
                        selected.hidden === 'admin'
                          ? async () => {
                              try {
                                await adminHideImage(selected.id, false);
                              } catch {
                                return false;
                              }
                              publicGallery.refresh();
                              showToast('Image shown again.');
                              return true;
                            }
                          : undefined,
                      suspend: async () => {
                        try {
                          await adminSuspendImageOwner(selected.id);
                        } catch {
                          return false;
                        }
                        publicGallery.refresh();
                        setSelectedId((current) => (current === selected.id ? null : current));
                        showToast('Uploader suspended.');
                        return true;
                      },
                      remove: async () => {
                        try {
                          await adminRemoveImage(selected.id);
                        } catch {
                          return false;
                        }
                        publicGallery.refresh();
                        favoriteIds.forget(selected.id);
                        setSelectedId((current) => (current === selected.id ? null : current));
                        showToast('Image deleted.');
                        return true;
                      },
                    }
                  : undefined
              }
              copy={copy}
              toggleBookmark={() => toggleBookmark(selected.id)}
              close={() => setSelectedId(null)}
              preview={() => setModal('image')}
            />
          </>
        )}
      </div>
      {upload && (
        <Suspense fallback={null}>
          <UploadImage
            initialPromptId={upload.promptId}
            uploadPrefix={uploadPrefix || automaticPrefix}
            existingFileNames={images.tiles.map((tile) => tile.fileName)}
            close={() => {
              setUpload(null);
              images.refresh();
              publicGallery.refresh();
            }}
            saved={() => {
              setUpload(null);
              images.refresh();
              publicGallery.refresh();
              showToast('Upload complete.');
            }}
            usedBytes={images.state === 'ready' ? storageUsed(images.tiles) : undefined}
            promptState={presets.loadState}
            retryPrompts={presets.retry}
            prompts={promptChoices}
          />
        </Suspense>
      )}
      {composerOpen && (
        <Suspense fallback={null}>
          <Builder
            catalog={draft.catalog}
            visibleCatalog={visibleCatalog}
            settings={builderOptions}
            settingsCatalog={newCatalog}
            paid={paid}
            saveSettings={saveBuilderOptions}
            hasDraft={draft.hasDraft}
            resetDraft={() => draft.reset()}
            filterCatalog={filterCatalog}
            pending={draft.pendingChoices}
            pendingSelection={draft.pendingSelection}
            choosePending={draft.choosePending}
            applyPending={draft.applyPending}
            selection={draft.selection}
            toggle={draft.toggle}
            removeOption={draft.removeOption}
            fields={draft.fields}
            setFields={draft.setFields}
            photo={draft.photo}
            type={draft.type}
            setType={draft.setType}
            close={closeComposer}
            mockupPrompt={draft.mockupPrompt}
            copy={copy}
            save={saveDraft}
            editing={Boolean(draft.editingId)}
          />
        </Suspense>
      )}
      {legacyBuilderAction && (
        <dialog
          ref={legacyWarningRef}
          className="modal builder-warning"
          aria-labelledby="legacy-builder-warning"
          data-own-cancel=""
          onCancel={(event) => {
            event.preventDefault();
            dismissLegacyWarning();
          }}
        >
          <div className="builder-warning-heading">
            <h3 id="legacy-builder-warning">
              {t(
                'Some saved options are unavailable in the current Builder and will be left out. Continue?',
              )}
            </h3>
            <button
              className="icon-button close-button"
              aria-label={t('Close dialog')}
              onClick={dismissLegacyWarning}
            >
              <Icon name="close" size="24" className="w200" />
            </button>
          </div>
          <div className="prompt-actions builder-actions">
            <button className="secondary action-button" autoFocus onClick={dismissLegacyWarning}>
              {t('Cancel')}
            </button>
            <button
              className="primary action-button"
              onClick={() => {
                if (legacyWarningRef.current?.hasAttribute('data-closing')) return;
                closeSheet(legacyWarningRef.current, () => {
                  setLegacyBuilderAction(null);
                  legacyBuilderAction();
                });
              }}
            >
              {t('OK')}
            </button>
          </div>
        </dialog>
      )}
      <dialog
        ref={modalRef}
        className="modal"
        aria-label={t('Full prompt')}
        onCancel={() => setModal(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModal(null);
        }}
      >
        <div className="panel-heading">
          <span className="uppercase">{t('YOUR PROMPT')}</span>
          <button
            className="icon-button close-button"
            aria-label={t('Close dialog')}
            onClick={() => setModal(null)}
          >
            <Icon name="close" size="24" className="w200" />
          </button>
        </div>
        <div className="prompt-textarea" aria-label={t('Full prompt')} role="region" tabIndex={0}>
          {copyFallback || draft.mockupPrompt}
        </div>
        <button className="primary" onClick={() => copy(copyFallback || draft.mockupPrompt)}>
          <Icon name="content_copy" size="14" />
          {t('Copy')}
        </button>
      </dialog>
      {modal === 'image' && selected && (
        <ImagePreview image={{ ...selected, src: fullImage.url }} close={() => setModal(null)} />
      )}
      {toast &&
        createPortal(
          <Toast key={toastVersion} message={t(toast)} centered={toastCentered} />,
          Array.from(document.querySelectorAll('dialog[open]:not([data-closing])')).at(-1) ??
            document.body,
        )}
    </>
  );
}
