// Kept apart from the gallery code so the sign-in gate can start these requests early
// without loading the option catalog.
import type { GallerySort } from './collectionSort';
import type { Selection } from './promptBuilder';
import { requestCache } from './requestCache';
import { presignThumbnails } from './signedThumbnails';
import { readViewState } from './urlState';
import { supabase } from './supabase';

// One random order per visit; the server pages through it with this seed.
const visitSeed =
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Math.random()).slice(2);

// Pages and filter options already seen are reused for a few minutes, so returning to a
// filter combination shows at once. The key holds the account: signed-in lists add own images.
const cache = requestCache(5 * 60 * 1000, 60);

export function clearPublicRequests() {
  cache.clear();
}

export function publicPage<Row>(
  userId: string | undefined,
  sort: GallerySort,
  filters: Selection,
  cursor: { id: string; key: string } | null,
) {
  return cache.get(JSON.stringify([userId ?? null, sort, filters, cursor]), async () => {
    const result = await supabase?.rpc('list_public_images', {
      sort,
      seed: visitSeed,
      filters,
      after_key: cursor?.key ?? null,
      after_id: cursor?.id ?? null,
    });
    if (!result || result.error || !Array.isArray(result.data))
      throw new Error('Could not load public images');
    return result.data as Row[];
  });
}

export function publicFilterOptions(userId: string | undefined) {
  return cache.get(JSON.stringify([userId ?? null, 'filters']), async () => {
    const result = await supabase?.rpc('list_public_image_filters');
    if (!result || result.error || !result.data || typeof result.data !== 'object')
      throw new Error('Could not load filter options');
    return result.data as Selection;
  });
}

// The signed-in visitor's own images, asked for once alongside the membership check. RLS
// limits the rows to the visitor's own, so starting before membership is known exposes nothing.
let ownImages: { userId: string; request: Promise<unknown> } | null = null;

async function loadOwnImages(userId: string, signal?: AbortSignal) {
  let query = supabase!
    .from('images')
    .select(
      'id,file_name,width,height,bytes,created_at,deleting,prompt_snapshot,storage_state,visibility,prompt_id',
    )
    .not('storage_state', 'is', null)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id');
  if (signal) query = query.abortSignal(signal);
  const result = await query;
  if (result.error) throw new Error('Could not load images');
  return result.data;
}

/** The visitor's own image rows: the early request the first time, a new one after that. */
export function ownImageRows<Row>(userId: string, signal: AbortSignal) {
  const early = ownImages?.userId === userId ? ownImages.request : null;
  ownImages = null;
  return (early ?? loadOwnImages(userId, signal)) as Promise<Row[]>;
}

/** Starts the gallery's first requests while the gallery code and membership check load. */
export function prefetchPublicGallery(userId: string | undefined) {
  if (!supabase) return;
  if (userId) {
    const request = loadOwnImages(userId);
    // Their thumbnail addresses are signed as soon as the list arrives.
    request.then(
      (rows) =>
        presignThumbnails(
          userId,
          rows.filter((row) => row.storage_state === 'ready').map((row) => row.id),
        ),
      () => undefined,
    );
    ownImages = { userId, request };
  }
  // The first request has no filters; filters from the address apply once options arrive.
  publicPage(userId, readViewState(window.location.search).sort, {}, null).catch(() => undefined);
  publicFilterOptions(userId).catch(() => undefined);
}
