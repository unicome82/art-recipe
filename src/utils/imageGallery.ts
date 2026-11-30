import { useEffect, useState } from 'react';
import catalog from 'virtual:prompt-catalog';
import type { GalleryTile, ImageVisibility } from '../types';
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

export function useImageGallery(userId?: string) {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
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
      if (!supabase || !userId) throw new Error('Storage unavailable');
      const begin = await supabase.rpc('begin_image_removal', { image_id: id });
      if (begin.error) throw begin.error;
      if (begin.data) {
        const removed = await supabase.storage
          .from(imageBucket)
          .remove([imagePath(userId, id, 'full'), imagePath(userId, id, 'thumbnail')]);
        if (removed.error) throw removed.error;
        const done = await supabase.rpc('finish_image_removal', { image_id: id });
        if (done.error) throw done.error;
      }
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
    visibility: 'public',
    thumb: publicImageUrl(row.id, 'thumbnail'),
  };
}

export function usePublicFavorites(ids: string[] | null) {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    setState('loading');
    async function load() {
      try {
        const rows: ImageRow[] = [];
        for (let offset = 0; ids && offset < ids.length; offset += pageSize) {
          const result = await supabase
            ?.rpc('list_studio_images', {
              only_ids: ids.slice(offset, offset + pageSize),
            })
            .abortSignal(controller.signal);
          if (controller.signal.aborted) return;
          if (!result || result.error || !Array.isArray(result.data))
            throw new Error('Could not load favorites');
          rows.push(...result.data);
        }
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

export function usePublicGallery() {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const [cursor, setCursor] = useState<{ id: string; createdAt: string } | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await supabase
          ?.rpc(
            'list_studio_images',
            cursor ? { before_created_at: cursor.createdAt, before_id: cursor.id } : {},
          )
          .abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (!result || result.error || !Array.isArray(result.data))
          throw new Error('Could not load public images');
        const rows: ImageRow[] = result.data;
        setHasMore(rows.length > pageSize);
        const page = rows.slice(0, pageSize).map(asPublicTile);
        setTiles((previous) =>
          cursor
            ? [...previous, ...page.filter((tile) => !previous.some((old) => old.id === tile.id))]
            : randomize(page),
        );
        const last = rows[pageSize - 1];
        setNextCursor(last ? { id: last.id, createdAt: last.created_at } : null);
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [cursor, version]);
  const [nextCursor, setNextCursor] = useState<typeof cursor>(null);
  return {
    tiles,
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

export function useImageNote(userId: string | undefined, id: string | undefined) {
  const [result, setResult] = useState<{ id: string; note: string } | null>(null);
  useEffect(() => {
    if (!supabase || !userId || !id) return;
    let active = true;
    void supabase.storage
      .from(imageBucket)
      .info(imagePath(userId, id, 'full'))
      .then(({ data }) => {
        const note = data?.metadata?.note;
        if (active) setResult({ id, note: typeof note === 'string' ? note : '' });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, id]);
  return userId && id && result?.id === id ? result.note : '';
}

export function useGalleryImage(id: string | null, rendition: Rendition, publicImage = false) {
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
        if (publicImage) {
          const response = await fetch(publicImageUrl(imageId, rendition), {
            cache: 'no-store',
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
  }, [id, rendition, retry, publicImage]);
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
