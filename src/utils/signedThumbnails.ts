import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { imageBucket, imagePath } from './uploadImage';

// Signed thumbnail addresses for the visitor's own images (and the admin's storage paths).
// Tiles that mount together are signed in one request instead of one authenticated download
// each, and the browser then loads, caches and defers them like any other image.
const lifetime = 60 * 60;
// Reuse an address only while it has time left to finish loading.
const reuseMargin = 10 * 60 * 1000;
const batchSize = 100;

const cache = new Map<string, { url: string; expires: number }>();
const waiting = new Map<string, ((url: string) => void)[]>();
// Addresses being signed ahead of time, which tiles wait for instead of asking again.
const presigning = new Map<string, Promise<string>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

async function sign(paths: string[]) {
  const signedAt = Date.now();
  const result = await supabase?.storage.from(imageBucket).createSignedUrls(paths, lifetime);
  const urls = new Map<string, string>();
  for (const entry of result?.data ?? []) {
    if (entry.path && entry.signedUrl && !entry.error) {
      urls.set(entry.path, entry.signedUrl);
      cache.set(entry.path, { url: entry.signedUrl, expires: signedAt + lifetime * 1000 });
    }
  }
  return urls;
}

async function flush() {
  flushTimer = null;
  const paths = [...waiting.keys()];
  const listeners = new Map(waiting);
  waiting.clear();
  await Promise.all(
    Array.from({ length: Math.ceil(paths.length / batchSize) }, async (_, index) => {
      const chunk = paths.slice(index * batchSize, (index + 1) * batchSize);
      const urls = await sign(chunk).catch(() => new Map<string, string>());
      for (const path of chunk)
        listeners.get(path)?.forEach((resolve) => resolve(urls.get(path) ?? ''));
    }),
  );
}

/** Signs thumbnails ahead of the gallery code, so tiles that mount later find them ready. */
export function presignThumbnails(userId: string, ids: string[]) {
  const paths = ids.slice(0, batchSize).map((id) => imagePath(userId, id, 'thumbnail'));
  if (!paths.length) return;
  const request = sign(paths).catch(() => new Map<string, string>());
  for (const path of paths)
    presigning.set(
      path,
      request.then((urls) => {
        presigning.delete(path);
        return urls.get(path) ?? '';
      }),
    );
}

function signedUrl(path: string) {
  const cached = cache.get(path);
  if (cached && cached.expires - Date.now() > reuseMargin) return Promise.resolve(cached.url);
  const early = presigning.get(path);
  if (early)
    return early.then((url): Promise<string> => (url ? Promise.resolve(url) : signedUrl(path)));
  return new Promise<string>((resolve) => {
    waiting.set(path, [...(waiting.get(path) ?? []), resolve]);
    flushTimer ??= setTimeout(() => void flush(), 0);
  });
}

/** A signed thumbnail address for the visitor's image, or for a storage path the admin reads. */
export function useSignedThumbnail(id: string | null, storageKey?: string) {
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = id ? `${id}:${storageKey ?? ''}` : '';
  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load(imageId: string) {
      let path = storageKey;
      if (!path) {
        const session = (await supabase?.auth.getSession())?.data.session;
        if (!session) return;
        path = imagePath(session.user.id, imageId, 'thumbnail');
      }
      const url = await signedUrl(path);
      if (active) setLoaded({ key: `${imageId}:${storageKey ?? ''}`, url });
    }
    void load(id);
    return () => {
      active = false;
    };
  }, [id, storageKey, attempt]);
  const url = loaded?.key === key ? loaded.url : '';
  return {
    url,
    // An address that failed to load is signed again once, in case it had expired.
    retry: () => {
      if (attempt > 0) return;
      for (const [path, entry] of cache) if (entry.url === url) cache.delete(path);
      setAttempt(1);
    },
  };
}
