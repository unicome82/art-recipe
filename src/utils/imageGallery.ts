import { useEffect, useState } from 'react';
import catalog from 'virtual:prompt-catalog';
import type { GalleryTile } from '../types';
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
  deleting: boolean;
  storage_state: string;
  prompt_snapshot: {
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
    deleting: row.deleting || row.storage_state !== 'ready',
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

export function useImageGallery(userId: string) {
  const [tiles, setTiles] = useState<GalleryTile[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await supabase
          ?.from('images')
          .select(
            'id,file_name,width,height,bytes,created_at,deleting,prompt_snapshot,storage_state',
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
      if (!supabase) throw new Error('Storage unavailable');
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

  return { tiles, state, refresh, remove };
}

export function usePrivateImage(id: string | null, rendition: 'full' | 'thumbnail') {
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
        const session = await supabase.auth.getSession();
        if (!session.data.session) throw new Error('No image session');
        const path = imagePath(session.data.session.user.id, imageId, rendition);
        const { data: blob, error } = await supabase.storage.from(imageBucket).download(path);
        if (error) throw error;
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
  }, [id, rendition, retry]);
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
