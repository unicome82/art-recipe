import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import Icon from './components/Icon';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import catalog from 'virtual:prompt-catalog';
import Header from './components/Header';
import Gallery from './components/Gallery';
import CollectionSort from './components/CollectionSort';
import type { GallerySort, CollectionSort as SortOrder } from './utils/collectionSort';
import Filter, { SelectedFilters } from './components/Filter';
import SelectionSummary from './components/SelectionSummary';
import ImageDetail from './components/ImageDetail';
import ImagePreview from './components/ImagePreview';
import UploadImage from './components/UploadImage';
import Presets from './components/promptbuilder/Presets';
import Builder from './components/promptbuilder/Builder';
import { builderCategories, isCustomOption, makeImagePrompt } from './utils/promptBuilder';
import { useImageGallery, usePrivateImage } from './utils/imageGallery';
import { normalizeRatio } from './utils/filters';
import { compactQuery, mobileQuery, useMediaQuery } from './utils/useMediaQuery';
import { filterCatalog, useGalleryFilters } from './utils/useGalleryFilters';
import {
  readBuilderOptions,
  visibleBuilderOptions,
  type BuilderOptions,
} from './utils/builderOptions';
import { useBuilderDraft } from './utils/useBuilderDraft';
import { optionLabelKey } from './utils/optionChoices';
import { usePresets } from './utils/usePresets';
function storedBookmarks(key: string): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(data) ? data.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export default function App({
  userId,
  email,
  avatarUrl,
  paid,
}: {
  userId: string;
  email: string;
  avatarUrl?: string;
  paid: boolean;
}) {
  const bookmarkKey = `my-studio-bookmarks:${userId}`;
  const { t } = useTranslation();
  const [copyFallback, setCopyFallback] = useState('');
  const [builderWidth, setBuilderWidth] = useState(280);
  const [builder, setBuilder] = useState(() => window.innerWidth > 1100);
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
  const [upload, setUpload] = useState<{ promptId?: string } | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [favoriteSort, setFavoriteSort] = useState<SortOrder>('newest');
  const [gallerySort, setGallerySort] = useState<GallerySort>('random');
  const [largeThumbnails, setLargeThumbnails] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const images = useImageGallery(userId);
  const selected = images.tiles.find((tile) => tile.id === selectedId);
  const fullImage = usePrivateImage(selected && !selected.deleting ? selected.id : null, 'full');
  // Compact screens show the filter and the detail as overlays, so only one stays open.
  const compact = useMediaQuery(compactQuery);
  useEffect(() => {
    if (compact && selected) setBuilder(false);
  }, [compact, selected]);
  const [bookmarks, setBookmarks] = useState(() => storedBookmarks(bookmarkKey));
  const [onlySaved, setOnlySaved] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [toast, setToast] = useState('');
  const [toastVersion, setToastVersion] = useState(0);
  const [modal, setModal] = useState<'prompt' | 'image' | null>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const galleryRef = useRef<HTMLElement>(null);
  function resetGalleryScroll(behavior: ScrollBehavior = 'auto') {
    const scroller = compact ? window : galleryRef.current;
    scroller?.scrollTo({ top: 0, behavior });
    setHeaderHidden(false);
  }
  // Bump the version so a repeated message restarts its timer.
  function showToast(message: string) {
    setToast(message);
    setToastVersion((version) => version + 1);
  }
  const gallery = useGalleryFilters({
    tiles: images.tiles,
    onlySaved,
    bookmarks,
    favoriteSort,
    gallerySort,
    onChange: () => setSelectedId(null),
  });
  const { effectiveFilters, filterType, query, displayGroups } = gallery;
  const settingsKey = `my-studio-builder-options:${userId}`;
  const [builderOptions, setBuilderOptions] = useState(() => readBuilderOptions(settingsKey));
  function builderCatalog(options: BuilderOptions) {
    return visibleBuilderOptions(
      [...catalog, ...options.custom.filter((option) => paid || !option.groupLabel)],
      options.hidden,
    );
  }
  const visibleCatalog = builderCatalog(builderOptions);
  const draft = useBuilderDraft(visibleCatalog);
  function saveBuilderOptions(options: BuilderOptions) {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(options));
    } catch {
      return false;
    }
    setBuilderOptions(options);
    draft.reset(builderCatalog(options));
    return true;
  }
  const presets = usePresets({ userId, filterType, query, effectiveFilters, showToast });
  const resultCount = presetOpen ? presets.visiblePresets.length : displayGroups[0].tiles.length;
  function openComposer() {
    draft.applyFilters(effectiveFilters, filterType);
    if (builder && matchMedia(mobileQuery).matches) {
      closeFilter(() => setComposerOpen(true));
      return;
    }
    if (matchMedia(compactQuery).matches) setBuilder(false);
    setComposerOpen(true);
  }
  const toggleBookmark = (id: string) =>
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  useEffect(() => {
    try {
      localStorage.setItem(bookmarkKey, JSON.stringify(bookmarks));
    } catch {
      /* Storage may be disabled. */
    }
  }, [bookmarks, bookmarkKey]);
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
  async function saveDraft() {
    if (draft.pending) return 'Could not save the prompt. Try again.';
    return presets.save(draft.settings);
  }
  function closeComposer() {
    setComposerOpen(false);
  }
  const snapshot = selected?.type
    ? {
        photo: selected.type === 'photo',
        design: selected.type === 'design',
        selection: selected.selection,
        fields: selected.fields,
        customOptions: selected.customOptions,
      }
    : null;
  const detailCatalog = [...catalog, ...(snapshot?.customOptions ?? [])];
  const detailPrompt =
    selected?.type && snapshot
      ? makeImagePrompt(
          detailCatalog,
          snapshot.selection,
          {
            ...snapshot.fields,
            'Aspect Ratio': normalizeRatio(`${selected.width}:${selected.height}`),
          },
          selected.type,
        )
      : '';
  return (
    <>
      <Header
        account={{
          email,
          avatarUrl,
          imageUsage: images.state === 'ready' ? images.tiles.length : images.state,
          promptUsage:
            presets.loadState === 'ready' ? presets.allPresets.length : presets.loadState,
          retryUsage: () => {
            if (images.state === 'error') images.refresh(true);
            if (presets.loadState === 'error') presets.retry();
          },
        }}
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
          setOnlySaved(!onlySaved);
          gallery.clearQuery();
          setPresetOpen(false);
          setSelectedId(null);
          resetGalleryScroll();
        }}
        togglePrompts={() => {
          setPresetOpen(!presetOpen);
          gallery.clearQuery();
          setOnlySaved(false);
          setSelectedId(null);
          resetGalleryScroll();
        }}
      />
      <div
        className={
          'workspace ' + (builder ? 'with-builder ' : '') + (selected ? 'with-detail' : '')
        }
        style={{ '--builder-width': `${builderWidth}px` } as CSSProperties}
      >
        {builder && (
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
          aria-label={t(presetOpen ? 'Saved mockups' : onlySaved ? 'Favorites' : 'Image gallery')}
        >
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
                  {resultCount}
                </span>
              </div>
              <div className="gallery-heading-actions">
                {presetOpen ? (
                  <CollectionSort value={presets.presetSort} change={presets.setPresetSort} />
                ) : onlySaved ? (
                  <CollectionSort value={favoriteSort} change={setFavoriteSort} />
                ) : (
                  <CollectionSort value={gallerySort} change={setGallerySort} random />
                )}
                {!presetOpen && (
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
                )}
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
          {presetOpen ? (
            <Presets
              presets={presets.visiblePresets}
              loadState={presets.loadState}
              retry={presets.retry}
              localCount={presets.localCount}
              importing={presets.importing}
              importLocal={presets.importLocal}
              catalog={catalog}
              upload={(promptId) => setUpload({ promptId })}
              remove={presets.remove}
              copy={copy}
            />
          ) : images.state !== 'ready' ? (
            <div className="empty-state">
              {images.state === 'loading' ? (
                <p role="status">{t('Loading gallery…')}</p>
              ) : (
                <>
                  <p role="alert">{t('Could not load the gallery.')}</p>
                  <button className="secondary" onClick={() => images.refresh(true)}>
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
              upload={onlySaved ? undefined : () => setUpload({})}
              select={(tile) => {
                if (compact) setBuilder(false);
                setSelectedId(tile.id);
              }}
              toggleBookmark={toggleBookmark}
            />
          )}
          <footer className="site-footer">
            {t('Copyright notice', { year: new Date().getFullYear() })}
          </footer>
          <button
            className="primary compose-floating"
            onClick={openComposer}
            aria-label={t('Generate prompt')}
          >
            <Icon name="auto_awesome" size="24" className="fill" />
            <span className="compose-floating-label" aria-hidden="true">
              {t('Generate Prompt label')}
            </span>
          </button>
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
              image={{ ...selected, src: fullImage.url }}
              imageError={fullImage.error}
              retryImage={fullImage.retry}
              bookmarked={bookmarks.includes(selected.id)}
              stylePrompt={detailPrompt}
              promptOptions={snapshot ? { catalog: detailCatalog, ...snapshot } : null}
              restore={
                snapshot
                  ? () => {
                      setSelectedId(null);
                      draft.restore(snapshot);
                      if (compact) setBuilder(false);
                      setComposerOpen(true);
                    }
                  : undefined
              }
              remove={async () => {
                try {
                  await images.remove(selected.id);
                  setBookmarks((current) => current.filter((id) => id !== selected.id));
                  setSelectedId((current) => (current === selected.id ? null : current));
                  showToast('Image deleted.');
                  return true;
                } catch {
                  return false;
                }
              }}
              copy={copy}
              toggleBookmark={() => toggleBookmark(selected.id)}
              close={() => setSelectedId(null)}
              preview={() => setModal('image')}
            />
          </>
        )}
      </div>
      {upload && (
        <UploadImage
          initialPromptId={upload.promptId}
          existingFileNames={images.tiles.map((tile) => tile.fileName)}
          close={() => {
            setUpload(null);
            images.refresh();
          }}
          saved={() => {
            setUpload(null);
            images.refresh();
            showToast('Upload complete.');
          }}
          imageCount={images.state === 'ready' ? images.tiles.length : undefined}
          promptState={presets.loadState}
          retryPrompts={presets.retry}
          prompts={presets.allPresets.map((preset) => {
            const category = builderCategories(preset.photo, preset.design)[0];
            const option = [...catalog, ...(preset.customOptions ?? [])].find(
              (entry) =>
                entry.category === category && entry.id === preset.selection[category]?.[0],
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
          })}
        />
      )}
      {composerOpen && (
        <Builder
          catalog={draft.catalog}
          visibleCatalog={visibleCatalog}
          settings={builderOptions}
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
        />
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
          <div className="toast" role="status">
            <Icon name="check" size="16" />
            <span className="toast-message">{t(toast)}</span>
          </div>,
          Array.from(document.querySelectorAll('dialog[open]')).at(-1) ?? document.body,
        )}
    </>
  );
}
