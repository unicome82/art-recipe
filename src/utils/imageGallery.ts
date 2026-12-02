import { useEffect, useRef, useState } from 'react';
import catalog from 'virtual:prompt-catalog';
import type { GalleryTile, ImageVisibility } from '../types';
import type { GallerySort } from './collectionSort';
import { builderCategories, imageType, type ImageType, type Selection } from './promptBuilder';
import { parsePresets } from './presets';
import { supabase } from './supabase';
import { imageBucket, imagePath } from './uploadImage';

interface ImageRow {
  id: string;
  file_name: string;
  width: number;
  height: number;
  bytes: number;
  created_at: string;
  deleting?: boolean;
  visibility?: ImageVisibility;
  hidden_reason?: 'admin' | 'suspended' | null;
  file_key?: string | null;
  thumb_key?: string | null;
  prompt_id?: string | null;
  storage_state?: string;
  filter_type?: ImageType | null;
  filter_options?: Selection;
  prompt_snapshot?: {
    version: number;
    type: ImageType;
    options: Selection;
    subject: string;
    typography: { enabled?: boolean; text?: string };
  } | null;
}

function asTile(row: ImageRow, index: number): GalleryTile {
  const snapshot = row.prompt_snapshot?.version === 1 ? row.prompt_snapshot : null;
  const [preset] = snapshot
    ? parsePresets(
        JSON.stringify([
          {
            id: row.id,
            photo: snapshot.type === 'photo',
            design: snapshot.type === 'design',
            selection: snapshot.options,
            fields: {
              Subject: snapshot.subject,
              'Typography Enabled': snapshot.typography.enabled === true ? 'true' : '',
              Text: snapshot.typography.text,
            },
          },
        ]),
        catalog,
      )
    : [];
  const category = preset ? builderCategories(preset.photo, preset.design)[0] : '';
  const group = preset?.selection[category]?.[0] ?? '';
  return {
    id: row.id,
    fileName: row.file_name,
    width: row.width,
    height: row.height,
    bytes: row.bytes,
    added: Date.parse(row.created_at),
    deleting: Boolean(row.deleting || (row.storage_state && row.storage_state !== 'ready')),
    visibility: row.visibility,
    promptId: row.prompt_id,
    type: preset ? imageType(preset.photo, preset.design) : null,
    selection: preset?.selection ?? {},
    fields: preset?.fields ?? {},
    customOptions: preset?.customOptions,
    index,
    color: '#f2f2f5',
    src: '',
    thumb: '',
    group,
    label:
      [...catalog, ...(preset?.customOptions ?? [])].find(
        (entry) => entry.category === category && entry.id === group,
      )?.label ?? row.file_name,
  };
}

function randomize(tiles: GalleryTile[]) {
  for (let index = tiles.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [tiles[index], tiles[other]] = [tiles[other], tiles[index]];
  }
  return tiles;
}

async function removeStoredImage(userId: string | undefined, id: string) {
  if (!supabase || !userId) throw new Error('Storage unavailable');
  const begin = await supabase.rpc('begin_image_removal', { image_id: id });
  if (begin.error) throw begin.error;
  if (!begin.data) return;
  const removed = await supabase.storage
    .from(imageBucket)
    .remove([imagePath(userId, id, 'full'), imagePath(userId, id, 'thumbnail')]);
  if (removed.error) throw removed.error;
  const done = await supabase.rpc('finish_image_removal', { image_id: id });
  if (done.error) throw done.error;
}

// The admin removes any member's image: the server marks it and returns its file paths,
// storage lets the admin delete those files, and the row goes once both are gone.
export async function adminRemoveImage(id: string) {
  if (!supabase) throw new Error('Storage unavailable');
  const begin = await supabase.rpc('admin_begin_image_removal', { image_id: id });
  if (begin.error) throw begin.error;
  const keys = (begin.data as { file_key: string; thumb_key: string }[] | null)?.[0];
  if (keys) {
    const removed = await supabase.storage
      .from(imageBucket)
      .remove([keys.file_key, keys.thumb_key]);
    if (removed.error) throw removed.error;
  }
  const done = await supabase.rpc('admin_finish_image_removal', { image_id: id });
  if (done.error) throw done.error;
}

// Stops the account that uploaded the image; the server hides its public images too.
export async function adminSuspendImageOwner(id: string) {
  if (!supabase) throw new Error('Storage unavailable');
  const { error } = await supabase.rpc('admin_suspend_image_owner', { image_id: id });
  if (error) throw error;
}

export async function adminHideImage(id: string, hide: boolean) {
  if (!supabase) throw new Error('Storage unavailable');
  const { error } = await supabase.rpc('admin_hide_image', { image_id: id, hide });
  if (error) throw error;
}

// An upload stopped midway keeps its quota slot and name until removed; uploads finish in
// seconds, so an hour-old reservation is abandoned.
const abandonedUploadAge = 60 * 60 * 1000;

export function useImageGallery(userId?: string) {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const cleaned = useRef(new Set<string>());
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await supabase
          ?.from('images')
          .select(
            'id,file_name,width,height,bytes,created_at,deleting,prompt_snapshot,storage_state,visibility,prompt_id',
          )
          .not('storage_state', 'is', null)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id')
          .abortSignal(controller.signal)
          .returns<ImageRow[]>();
        if (controller.signal.aborted) return;
        if (!result || result.error) throw new Error('Could not load images');
        setTiles((current) => {
          const incoming = new Map(result.data.map(asTile).map((tile) => [tile.id, tile]));
          const retained = current.flatMap((tile) => {
            const match = incoming.get(tile.id);
            incoming.delete(tile.id);
            return match ? [match] : [];
          });
          for (const tile of randomize([...incoming.values()])) {
            retained.splice(Math.floor(Math.random() * (retained.length + 1)), 0, tile);
          }
          return retained;
        });
        setState('ready');
        // Finish interrupted deletions and release abandoned uploads once per visit.
        const stale = result.data.filter(
          (row) =>
            !cleaned.current.has(row.id) &&
            (row.storage_state === 'deleting' ||
              (row.storage_state === 'pending' &&
                Date.now() - Date.parse(row.created_at) > abandonedUploadAge)),
        );
        for (const row of stale) {
          cleaned.current.add(row.id);
          try {
            await removeStoredImage(userId, row.id);
            setTiles((current) => current.filter((tile) => tile.id !== row.id));
          } catch {
            // The tile keeps showing the incomplete state; the next visit tries again.
          }
        }
      } catch {
        if (!controller.signal.aborted) setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, version]);

  function refresh(showLoading = false) {
    if (showLoading) setState('loading');
    setVersion((previous) => previous + 1);
  }

  async function remove(id: string) {
    try {
      await removeStoredImage(userId, id);
    } finally {
      refresh();
    }
    setTiles((current) => current.filter((tile) => tile.id !== id));
  }

  async function update(id: string, name: string, visibility: ImageVisibility, promptId?: string) {
    const fields = { image_id: id, display_name: name, image_visibility: visibility };
    const result =
      promptId === undefined
        ? await supabase?.rpc('update_studio_image', fields)
        : await supabase?.rpc('update_studio_image_prompt', {
            ...fields,
            linked_prompt: promptId || null,
          });
    if (!result || result.error || !result.data) {
      if (result?.error?.message === 'upload_prompt_not_found')
        return 'The selected prompt is unavailable. Choose another prompt or continue without one.';
      if (result?.error?.message === 'duplicate_image_name')
        return 'This filename is already in use. Choose another name.';
      if (result?.error?.message === 'invalid_image_name')
        return 'Use English letters, numbers, hyphens, or underscores. Start with a letter or number.';
      return 'Could not update the image. Try again.';
    }
    setTiles((current) =>
      current.map((tile) => (tile.id === id ? { ...tile, fileName: name, visibility } : tile)),
    );
    if (promptId !== undefined) refresh();
    return null;
  }

  return { tiles, state, refresh, remove, update };
}

type Rendition = 'full' | 'thumbnail';

export function publicImageUrl(id: string, rendition: Rendition) {
  const base = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  return base ? `${base}/functions/v1/public-image?${new URLSearchParams({ id, rendition })}` : '';
}

const pageSize = 48;

function asPublicTile(row: ImageRow, index: number): GalleryTile {
  return {
    ...asTile(row, index),
    type: row.filter_type ?? null,
    selection: row.filter_options ?? {},
    // The admin also gets hidden and private images, read from storage by their paths.
    visibility: row.visibility ?? 'public',
    hidden: row.hidden_reason ?? null,
    fileKey: row.file_key ?? undefined,
    thumbKey: row.thumb_key ?? undefined,
    thumb: row.thumb_key ? '' : publicImageUrl(row.id, 'thumbnail'),
  };
}

// Settings of another member's public image, read when its detail opens.
export function usePublicImageSettings(id: string | null) {
  const [loaded, setLoaded] = useState<{ id: string; tile: GalleryTile } | null>(null);
  useEffect(() => {
    const client = supabase;
    if (!client || !id) return;
    let active = true;
    void client.rpc('public_image_snapshot', { image_id: id }).then(({ data, error }) => {
      if (!active || error || !data) return;
      const row = { id, file_name: '', width: 0, height: 0, bytes: 0, created_at: '' };
      setLoaded({ id, tile: asTile({ ...row, prompt_snapshot: data }, 0) });
    });
    return () => {
      active = false;
    };
  }, [id]);
  return loaded && loaded.id === id && loaded.tile.type ? loaded.tile : null;
}

export function usePublicFavorites(ids: string[] | null) {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ids) return;
    const requested = ids;
    const controller = new AbortController();
    setState('loading');
    async function load() {
      try {
        const pages = await Promise.all(
          Array.from({ length: Math.ceil(requested.length / pageSize) }, async (_, page) => {
            const result = await supabase
              ?.rpc('list_studio_images', {
                only_ids: requested.slice(page * pageSize, (page + 1) * pageSize),
              })
              .abortSignal(controller.signal);
            if (!result || result.error || !Array.isArray(result.data))
              throw new Error('Could not load favorites');
            return result.data as ImageRow[];
          }),
        );
        if (controller.signal.aborted) return;
        const rows = pages.flat();
        setTiles(rows.map(asPublicTile));
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [ids, version]);
  return { tiles, state, retry: () => setVersion((previous) => previous + 1) };
}

// One random order per visit; the server pages through it with this seed.
const visitSeed =
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Math.random()).slice(2);

interface PublicRow extends ImageRow {
  sort_key: string;
}

/** Public images in the chosen order with the filters applied on the server, page by page. */
export function usePublicGallery(sort: GallerySort, filters: Selection) {
  const query = JSON.stringify({ sort, filters });
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const [options, setOptions] = useState<Selection>({});
  const [cursor, setCursor] = useState<{ id: string; key: string } | null>(null);
  const [nextCursor, setNextCursor] = useState<typeof cursor>(null);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState(query);
  // A new order or filter starts again from the first page.
  if (loadedQuery !== query) {
    setLoadedQuery(query);
    setCursor(null);
    setState('loading');
  }
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const { sort, filters } = JSON.parse(query) as { sort: GallerySort; filters: Selection };
        const result = await supabase
          ?.rpc('list_public_images', {
            sort,
            seed: visitSeed,
            filters,
            after_key: cursor?.key ?? null,
            after_id: cursor?.id ?? null,
          })
          .abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (!result || result.error || !Array.isArray(result.data))
          throw new Error('Could not load public images');
        const rows: PublicRow[] = result.data;
        setHasMore(rows.length > pageSize);
        const page = rows.slice(0, pageSize).map(asPublicTile);
        setTiles((previous) =>
          cursor
            ? [...previous, ...page.filter((tile) => !previous.some((old) => old.id === tile.id))]
            : page,
        );
        const last = rows[pageSize - 1];
        setNextCursor(last ? { id: last.id, key: last.sort_key } : null);
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [cursor, version, query]);
  // The filter panel lists every option found among public images, not only loaded pages.
  useEffect(() => {
    const controller = new AbortController();
    void supabase
      ?.rpc('list_public_image_filters')
      .abortSignal(controller.signal)
      .then((result) => {
        if (!result.error && result.data && typeof result.data === 'object')
          setOptions(result.data as Selection);
      });
    return () => controller.abort();
  }, [version]);
  return {
    tiles,
    options,
    state,
    hasMore,
    more: () => {
      if (!nextCursor || state !== 'ready') return;
      setState('loading');
      setCursor(nextCursor);
    },
    retry: () => {
      setState('loading');
      setVersion((previous) => previous + 1);
    },
    refresh: () => {
      setCursor(null);
      setVersion((previous) => previous + 1);
    },
  };
}

export function useGalleryImage(
  id: string | null,
  rendition: Rendition,
  publicImage = false,
  // A storage path the admin reads another member's non-public image from.
  storageKey?: string,
) {
  const [image, setImage] = useState<{ id: string; url?: string; error?: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setImage(null);
    if (!id) return;
    const controller = new AbortController();
    let url: string | undefined;
    async function load(imageId: string) {
      try {
        if (!supabase) throw new Error('Storage unavailable');
        let blob: Blob;
        if (storageKey) {
          const result = await supabase.storage.from(imageBucket).download(storageKey);
          if (result.error) throw result.error;
          blob = result.data;
        } else if (publicImage) {
          const response = await fetch(publicImageUrl(imageId, rendition), {
            signal: controller.signal,
          });
          if (!response.ok) throw new Error('Image unavailable');
          blob = await response.blob();
        } else {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!session) throw new Error('No image session');
          const path = imagePath(session.user.id, imageId, rendition);
          const result = await supabase.storage.from(imageBucket).download(path);
          if (result.error) throw result.error;
          blob = result.data;
        }
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setImage({ id: imageId, url });
      } catch {
        if (!controller.signal.aborted) setImage({ id: imageId, error: true });
      }
    }
    void load(id);
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, rendition, retry, publicImage, storageKey]);
  const active = image?.id === id ? image : null;
  return {
    url: active?.url ?? '',
    error: active?.error ?? false,
    retry: () => {
      setImage(null);
      setRetry((value) => value + 1);
    },
  };
}
