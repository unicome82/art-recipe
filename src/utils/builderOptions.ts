import {
  builderCategories,
  defaultBackground,
  defaultDepiction,
  defaultNewDepiction,
  isRequired,
  detailCategories,
  defaultLeadOptions,
  leadCategory,
} from './promptBuilder.ts';
import type { BuilderVersion, ImageType, Option, Selection } from './promptBuilder.ts';

export interface BuilderOptions {
  hidden: string[];
  custom: Option[];
}

export const builderGroups = [
  ...new Set([
    ...builderCategories(false),
    ...builderCategories(true),
    ...builderCategories(false, true),
    ...builderCategories(false, false, 'new'),
    ...builderCategories(true, false, 'new'),
    ...builderCategories(false, true, 'new'),
    ...detailCategories,
  ]),
];
/** The categories Builder settings lists, in the order the Builder shows them. */
export function settingsCategories(type: ImageType, version: BuilderVersion = 'old'): string[] {
  const categories = builderCategories(type === 'photo', type === 'design', version);
  if (version === 'new')
    return [
      'Depiction',
      'Background',
      'Composition',
      ...categories.filter((category) => category !== 'Composition' && category !== 'Color'),
    ];
  categories.splice(categories.indexOf('Depth'), 0, ...detailCategories);
  return categories;
}

export const optionKey = (option: Option) => JSON.stringify([option.category, option.id]);

export function readCustomOptions(value: unknown): Option[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (option): option is Option =>
      option &&
      typeof option.id === 'string' &&
      option.id.startsWith('custom-') &&
      typeof option.category === 'string' &&
      typeof option.label === 'string' &&
      Boolean(option.label.trim()) &&
      (option.description === undefined || typeof option.description === 'string') &&
      typeof option.prompt === 'string' &&
      Boolean(option.prompt.trim()) &&
      (builderGroups.includes(option.category) ||
        (option.category.startsWith('custom-') &&
          typeof option.groupLabel === 'string' &&
          Boolean(option.groupLabel.trim()))),
  );
}

export function readBuilderOptions(key: string): BuilderOptions {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      hidden: Array.isArray(value.hidden)
        ? value.hidden.filter((id: unknown) => typeof id === 'string')
        : [],
      custom: readCustomOptions(value.custom),
    };
  } catch {
    return { hidden: [], custom: [] };
  }
}

export function visibleBuilderOptions(catalog: Option[], hidden: string[]) {
  const groups = new Map<string, Option[]>();
  for (const option of catalog) {
    const group = groups.get(option.category);
    if (group) group.push(option);
    else groups.set(option.category, [option]);
  }
  return [...groups.values()].flatMap((options) => {
    const visible = options.filter((option) => !hidden.includes(optionKey(option)));
    return visible.length ? visible : options.slice(0, 1);
  });
}

export function builderDefaults(
  type: ImageType,
  catalog: Option[],
  version: BuilderVersion = 'old',
): Selection {
  const categories = [
    ...builderCategories(type === 'photo', type === 'design', version),
    'Depiction',
    'Background',
  ];
  // NEW styles are optional, so an empty style marks the selection as NEW until one is chosen.
  const marker =
    version === 'new' ? [[leadCategory(type === 'photo', type === 'design', version), []]] : [];
  return Object.fromEntries([
    ...marker,
    ...categories
      .filter((category) => isRequired(category, version))
      .flatMap((category) => {
        const preferred =
          category === 'Depiction'
            ? version === 'new'
              ? defaultNewDepiction
              : defaultDepiction
            : category === 'Background'
              ? defaultBackground
              : defaultLeadOptions[category]?.[0];
        const options = catalog.filter((option) => option.category === category);
        const id = options.find((option) => option.id === preferred)?.id ?? options[0]?.id;
        return id ? [[category, [id]]] : [];
      }),
  ]);
}

/** Carry compatible options to another image type while keeping its type-specific choices. */
export function carryBuilderSelection(
  source: Selection,
  target: Selection,
  from: ImageType,
  to: ImageType,
  catalog: Option[],
  version: BuilderVersion,
): Selection {
  const customGroups = catalog
    .filter((option) => option.groupLabel)
    .map((option) => option.category);
  const categories = (type: ImageType) =>
    new Set([...settingsCategories(type, version), ...customGroups, 'Color']);
  const typePrefix = (type: ImageType) =>
    leadCategory(type === 'photo', type === 'design', version).replace(/\S+$/, '');
  const sourceCategories = categories(from);
  const fromPrefix = typePrefix(from);
  const toPrefix = typePrefix(to);
  const next = { ...target };

  for (const category of categories(to)) {
    const shared = sourceCategories.has(category);
    const sourceCategory = shared
      ? category
      : category.startsWith(toPrefix)
        ? fromPrefix + category.slice(toPrefix.length)
        : '';
    if (!sourceCategories.has(sourceCategory)) continue;

    const ids = (source[sourceCategory] ?? []).filter((id) =>
      catalog.some((option) => option.category === category && option.id === id),
    );
    if (ids.length || (shared && !isRequired(category, version))) next[category] = ids;
  }
  return next;
}

/** OLD settings opened in the NEW Builder keep only the shared choices; NEW defaults fill the rest. */
export function newBuilderSettings<
  T extends { photo: boolean; design?: boolean; selection: Selection; customOptions?: Option[] },
>(settings: T, catalog: Option[]): T {
  const { customOptions: _custom, ...rest } = settings;
  const categories = [
    ...builderCategories(settings.photo, settings.design === true, 'new'),
    ...detailCategories,
  ];
  const kept = Object.fromEntries(
    Object.entries(settings.selection).flatMap(([category, ids]) => {
      const valid = ids.filter((id) =>
        catalog.some((option) => option.category === category && option.id === id),
      );
      return categories.includes(category) && valid.length ? [[category, valid]] : [];
    }),
  );
  const type = settings.design ? 'design' : settings.photo ? 'photo' : 'illustration';
  return { ...rest, selection: { ...builderDefaults(type, catalog, 'new'), ...kept } } as T;
}
