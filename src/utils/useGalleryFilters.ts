import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { allCatalog, newCatalog } from './catalogs';
import { sortCollection, type CollectionSort, type GallerySort } from './collectionSort';
import { imageName } from './imageName';
import { optionLabelKey } from './optionChoices';
import {
  activeFilters,
  filterMetadata,
  filterCategories,
  filterTypeOf,
  imageTypes,
  matchesFilters,
  normalizeRatio,
  retainFilters,
  toggleFilter,
} from './filters';
import type { Selection } from './promptBuilder';
import type { GalleryTile } from '../types';

const emptyTiles: GalleryTile[] = [];
const typeLabel = { illustration: 'Illustration', photo: 'Photo', design: 'Design' };
export const filterCatalog = [
  // Image types are multi-select buttons like any other filter category.
  ...imageTypes.map((id) => ({ id, label: typeLabel[id], category: 'Type', path: '', prompt: '' })),
  ...newCatalog.filter((option) => filterCategories({}).includes(option.category)),
];
interface Options {
  tiles?: GalleryTile[];
  onlySaved: boolean;
  bookmarks: string[];
  favoriteSort: CollectionSort;
  gallerySort: GallerySort;
  // Options found beyond the loaded tiles, e.g. on public gallery pages not loaded yet.
  extraOptions?: Selection;
  // Runs after any filter, type or query change, e.g. to close the image detail.
  onChange: () => void;
  // Filters and query restored from the address.
  initialFilters?: Selection;
  initialQuery?: string;
}

export function useGalleryFilters({
  tiles = emptyTiles,
  onlySaved,
  bookmarks,
  favoriteSort,
  gallerySort,
  extraOptions,
  onChange,
  initialFilters = {},
  initialQuery = '',
}: Options) {
  const { t } = useTranslation();
  const [selected, setFilters] = useState<Selection>(() => retainFilters(initialFilters));
  const imageOptions = useMemo(() => {
    const present = new Map<string, Set<string>>(
      Object.entries(extraOptions ?? {}).map(([category, ids]) => [category, new Set(ids)]),
    );
    for (const tile of tiles) {
      if (!tile.type || tile.deleting) continue;
      const metadata = filterMetadata(
        tile.selection,
        tile.type === 'photo',
        tile.type === 'design',
      );
      for (const [category, ids] of Object.entries(metadata)) {
        const values = present.get(category) ?? new Set<string>();
        for (const id of ids) values.add(id);
        present.set(category, values);
      }
    }
    return present;
  }, [tiles, extraOptions]);
  const availableCatalog = useMemo(
    () => filterCatalog.filter((option) => imageOptions.get(option.category)?.has(option.id)),
    [imageOptions],
  );
  const filters = Object.fromEntries(
    Object.entries(selected).flatMap(([category, ids]) => {
      const matching = ids.filter((id) => imageOptions.get(category)?.has(id));
      return matching.length ? [[category, matching]] : [];
    }),
  );
  const filterType = filterTypeOf(filters);
  const [query, setQuery] = useState(initialQuery);
  const effectiveFilters = activeFilters(filters, filterCatalog);
  // Every word must appear in the image name or one of its tags; a leading # is ignored.
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/^#+/, ''))
    .filter(Boolean);
  const label = (option?: { label: string; category?: string }) =>
    option ? [option.label, t(optionLabelKey(option))] : [];
  const visible = tiles.filter((tile) => {
    const applied = Object.entries(tile.selection).flatMap(([category, ids]) =>
      ids.map((id) => allCatalog.find((o) => o.category === category && o.id === id)),
    );
    // Mirrors the thumbnail and detail tags: name, subject, type, ratio and every applied option.
    const text = [
      imageName(tile),
      tile.fields.Subject ?? '',
      tile.group,
      ...applied.flatMap(label),
      ...(tile.type ? [typeLabel[tile.type], t(typeLabel[tile.type])] : []),
      normalizeRatio(`${tile.width}:${tile.height}`),
    ]
      .join(' ')
      .toLowerCase();
    return (
      terms.every((term) => text.includes(term)) &&
      (!onlySaved || bookmarks.includes(tile.id)) &&
      matchesFilters(
        tile.type
          ? filterMetadata(tile.selection, tile.type === 'photo', tile.type === 'design')
          : {},
        effectiveFilters,
      )
    );
  });
  const displayGroups = onlySaved
    ? [
        {
          id: 'favorites',
          label: 'Favorites',
          tiles: sortCollection(visible, favoriteSort, (tile) => bookmarks.indexOf(tile.id)),
        },
      ]
    : [
        {
          id: 'all',
          label: 'All',
          tiles:
            gallerySort === 'random'
              ? visible
              : sortCollection(visible, gallerySort, (tile) => tile.added),
        },
      ];
  return {
    // The full choice, kept while the images that match it are still loading.
    selection: selected,
    filters,
    effectiveFilters,
    availableCatalog,
    filterType,
    query,
    displayGroups,
    toggle(category: string, id: string) {
      const next = toggleFilter(filters, category, id);
      // Changing the types keeps shared choices and drops options the new type set lacks.
      setFilters(category === 'Type' ? retainFilters(next) : next);
      onChange();
    },
    reset() {
      setFilters({});
      setQuery('');
      onChange();
    },
    search(value: string) {
      setQuery(value);
      onChange();
    },
    restore(selection: Selection, search: string) {
      setFilters(retainFilters(selection));
      setQuery(search);
    },
    // Header navigation clears the query or the whole filter state without other side effects.
    clearQuery: () => setQuery(''),
    clearAll() {
      setFilters({});
      setQuery('');
    },
  };
}
