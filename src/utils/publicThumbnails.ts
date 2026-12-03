import { useEffect, useState } from 'react';
import { publicImageUrl } from './imageGallery';
import { readThumbnailBundle } from './thumbnailBundle';

// Public thumbnails that mount together are fetched in bundles of 12 from one Edge Function
// call each, instead of one call per image that the function then answers one after another.
// Each image appears as soon as its bytes arrive. An image missing from its bundle, or a bundle
// that fails, falls back to the single-image address.
const bundleSize = 12;

const cache = new Map<string, string>();
const waiting = new Map<string, ((url: string) => void)[]>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
// After a bundle the function cannot answer (for example before it is redeployed), stop asking.
let bundlesUnavailable = false;

async function load(ids: string[], resolve: (id: string, url: string) => void) {
  const pending = new Set(ids);
  try {
    if (bundlesUnavailable) throw new Error('Bundles unavailable');
    const response = await fetch(publicImageUrl('', 'thumbnail', ids));
    // A function without bundles answers 404 to an address with no single id.
    if (response.status === 404) bundlesUnavailable = true;
    if (!response.ok || !response.body) throw new Error('Bundle unavailable');
    await readThumbnailBundle(response.body, (id, bytes) => {
      if (!pending.delete(id) || !bytes.length) return;
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
      cache.set(id, url);
      resolve(id, url);
    });
  } catch {
    // Images already shown stay; the rest load one by one below.
  }
  for (const id of ids) if (!cache.has(id)) resolve(id, publicImageUrl(id, 'thumbnail'));
}

function flush() {
  flushTimer = null;
  const ids = [...waiting.keys()];
  const listeners = new Map(waiting);
  waiting.clear();
  for (let index = 0; index < ids.length; index += bundleSize)
    void load(ids.slice(index, index + bundleSize), (id, url) =>
      listeners.get(id)?.forEach((done) => done(url)),
    );
}

function thumbnailUrl(id: string) {
  const cached = cache.get(id);
  if (cached) return Promise.resolve(cached);
  return new Promise<string>((resolve) => {
    waiting.set(id, [...(waiting.get(id) ?? []), resolve]);
    flushTimer ??= setTimeout(flush, 0);
  });
}

/** A bundled thumbnail already loaded for this public image, if any. */
export function cachedPublicThumbnail(id: string) {
  return cache.get(id.toLowerCase());
}

/** The thumbnail address of a public image, loaded with the others that mount together. */
export function usePublicThumbnail(id: string) {
  const key = id.toLowerCase();
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(() => {
    const url = cache.get(key);
    return url ? { id: key, url } : null;
  });
  useEffect(() => {
    let active = true;
    void thumbnailUrl(key).then((url) => {
      if (active) setLoaded({ id: key, url });
    });
    return () => {
      active = false;
    };
  }, [key]);
  return loaded?.id === key ? loaded.url : '';
}
