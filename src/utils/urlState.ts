import type { CollectionSort, GallerySort } from './collectionSort';
import type { Selection } from './promptBuilder';

/** The screen state kept in the address so a refresh or sign-in reopens the same view. */
export interface ViewState {
  view: 'gallery' | 'favorites' | 'prompts';
  image: string | null;
  zoom: boolean;
  builder: boolean;
  // null follows the screen-width default.
  panel: boolean | null;
  filters: Selection;
  query: string;
  sort: GallerySort;
  favoriteSort: CollectionSort;
  large: boolean;
}

const filterPrefix = 'f.';
const ownedKeys = ['view', 'image', 'zoom', 'builder', 'panel', 'q', 'sort', 'fsort', 'size'];
const owned = (key: string) => ownedKeys.includes(key) || key.startsWith(filterPrefix);

export function readViewState(search: string): ViewState {
  const params = new URLSearchParams(search);
  const view = params.get('view');
  const sort = params.get('sort');
  const panel = params.get('panel');
  const filters: Selection = {};
  for (const [key, value] of params) {
    if (!key.startsWith(filterPrefix)) continue;
    const ids = value.split(',').filter(Boolean);
    if (ids.length) filters[key.slice(filterPrefix.length)] = [...new Set(ids)];
  }
  const image = params.get('image') || null;
  return {
    view: view === 'favorites' || view === 'prompts' ? view : 'gallery',
    image,
    zoom: Boolean(image) && params.get('zoom') === '1',
    builder: params.get('builder') === '1',
    panel: panel === 'open' ? true : panel === 'closed' ? false : null,
    filters,
    query: params.get('q') ?? '',
    sort: sort === 'newest' || sort === 'oldest' ? sort : 'random',
    favoriteSort: params.get('fsort') === 'oldest' ? 'oldest' : 'newest',
    large: params.get('size') === 'large',
  };
}

/** Rewrites only the keys this state owns, so sign-in callback parameters stay untouched. */
export function writeViewState(state: ViewState, search: string): string {
  const params = new URLSearchParams(search);
  for (const key of [...params.keys()]) if (owned(key)) params.delete(key);
  if (state.view !== 'gallery') params.set('view', state.view);
  for (const [category, ids] of Object.entries(state.filters))
    if (ids.length) params.set(filterPrefix + category, ids.join(','));
  if (state.query) params.set('q', state.query);
  if (state.sort !== 'random') params.set('sort', state.sort);
  if (state.favoriteSort !== 'newest') params.set('fsort', state.favoriteSort);
  if (state.large) params.set('size', 'large');
  if (state.panel !== null) params.set('panel', state.panel ? 'open' : 'closed');
  if (state.image) {
    params.set('image', state.image);
    if (state.zoom) params.set('zoom', '1');
  }
  if (state.builder) params.set('builder', '1');
  const next = params.toString();
  return next ? `?${next}` : '';
}
