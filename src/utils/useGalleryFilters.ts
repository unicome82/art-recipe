import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import catalog from 'virtual:prompt-catalog';
import { sortCollection, type CollectionSort, type GallerySort } from './collectionSort';
import { imageName } from './imageName';
import { optionLabelKey } from './optionChoices';
import {
  activeFilters,
  filterMetadata,
  filterTypeOf,
  imageTypes,
  matchesFilters,
  normalizeRatio,
  retainFilters,
  toggleFilter,
} from './filters';
import type { Selection } from './promptBuilder';
import type { GalleryTile } from '../types';

const typeLabel = { illustration: 'Illustration', photo: 'Photo', design: 'Design' };
export const filterCatalog = [
  // Image types are multi-select buttons like any other filter category.
  ...imageTypes.map((id) => ({ id, label: typeLabel[id], category: 'Type', path: '', prompt: '' })),
  ...catalog,
];
interface Options {
  tiles?: GalleryTile[];
  onlySaved: boolean;
  bookmarks: string[];
  favoriteSort: CollectionSort;
  gallerySort: GallerySort;
  // Runs after any filter, type or query change, e.g. to close the image detail.
  onChange: () => void;
}

export function useGalleryFilters({
  tiles = [],
  onlySaved,
  bookmarks,
  favoriteSort,
  gallerySort,
  onChange,
}: Options) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<Selection>({});
  const filterType = filterTypeOf(filters);
  const [query, setQuery] = useState('');
  const effectiveFilters = activeFilters(filters, filterCatalog);
  // Every word must appear in the image name or one of its tags; a leading # is ignored.
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/^#+/, ''))
    .filter(Boolean);
  const label = (option?: { label: string; category?: string }) =>
    option ? [option.label, t(optionLabelKey(option))] : [];
  // Categories some image actually carries; the filter panel hides the rest.
  const availableCategories = new Set<string>();
  const visible = tiles.filter((tile) => {
    [...Object.keys(tile.selection), ...(tile.type ? ['Type'] : [])].forEach((category) =>
      availableCategories.add(category),
    );
    const applied = Object.entries(tile.selection).flatMap(([category, ids]) =>
      ids.map((id) => catalog.find((o) => o.category === category && o.id === id)),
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
    filters,
    effectiveFilters,
    availableCategories: [...availableCategories],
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
    // Header navigation clears the query or the whole filter state without other side effects.
    clearQuery: () => setQuery(''),
    clearAll() {
      setFilters({});
      setQuery('');
    },
  };
}
