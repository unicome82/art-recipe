// Kept apart from the gallery code so the sign-in gate can start these requests early
// without loading the option catalog.
import type { GallerySort } from './collectionSort';
import type { Selection } from './promptBuilder';
import { requestCache } from './requestCache';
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

/** Starts the gallery's first requests while the gallery code and membership check load. */
export function prefetchPublicGallery(userId: string | undefined) {
  if (!supabase) return;
  // The first request has no filters; filters from the address apply once options arrive.
  publicPage(userId, readViewState(window.location.search).sort, {}, null).catch(() => undefined);
  publicFilterOptions(userId).catch(() => undefined);
}
