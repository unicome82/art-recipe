import { useRef, useState } from 'react';
import oldCatalog from 'virtual:prompt-catalog';
import { builderDefaults, carryBuilderSelection } from './builderOptions';
import { pendingBuilderFilters, type FilterType } from './filters';
import type { StylePreset } from './presets';
import {
  builderCategories,
  colorCount,
  type Option,
  isCustomOption,
  imageType,
  makeMockupPrompt,
  optionLimit,
  toggleOption,
  type BuilderVersion,
  type ImageType,
  type Selection,
} from './promptBuilder';

export type BuilderType = ImageType;
export type PresetSettings = Pick<
  StylePreset,
  'photo' | 'design' | 'selection' | 'fields' | 'customOptions'
>;

const defaultFields: Record<string, string> = { Subject: '' };

/** One Builder's draft; the OLD and NEW Builders each keep their own. */
export function useBuilderDraft(
  visibleCatalog: Option[],
  version: BuilderVersion = 'old',
  baseCatalog: Option[] = oldCatalog,
) {
  const [builderType, setBuilderType] = useState<BuilderType>('illustration');
  const photo = builderType === 'photo';
  const design = builderType === 'design';
  const [illustrationSelection, setIllustrationSelection] = useState<Selection>(() =>
    builderDefaults('illustration', visibleCatalog, version),
  );
  const [photoSelection, setPhotoSelection] = useState<Selection>(() =>
    builderDefaults('photo', visibleCatalog, version),
  );
  const [designSelection, setDesignSelection] = useState<Selection>(() =>
    builderDefaults('design', visibleCatalog, version),
  );
  const [fields, setFields] = useState<Record<string, string>>(defaultFields);
  const [pendingChoices, setPendingChoices] = useState<Selection>({});
  const [pendingSelection, setPendingSelection] = useState<Selection>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const backup = useRef<(() => void) | null>(null);
  const appliedFilters = useRef('');
  const selections = {
    illustration: [illustrationSelection, setIllustrationSelection],
    photo: [photoSelection, setPhotoSelection],
    design: [designSelection, setDesignSelection],
  } as const;
  const [selection, setSelection] = selections[builderType];
  const [restoredOptions, setRestoredOptions] = useState<Option[]>([]);
  const catalog = [
    ...restoredOptions,
    ...visibleCatalog.filter(
      (option) =>
        !restoredOptions.some(
          (saved) => saved.category === option.category && saved.id === option.id,
        ),
    ),
  ];
  const hasDraft =
    builderType !== 'illustration' ||
    Object.entries(fields).some(([key, value]) =>
      key === 'Typography Enabled' ? value === 'true' : Boolean(value),
    ) ||
    Object.entries(selections).some(([type, [values]]) => {
      const defaults = builderDefaults(type as ImageType, visibleCatalog, version);
      return Object.entries(values).some(
        ([category, ids]) =>
          ids.length > 1 || (ids.length === 1 && ids[0] !== defaults[category]?.[0]),
      );
    }) ||
    Object.keys(pendingChoices).length > 0;
  function reset(options = visibleCatalog) {
    setBuilderType('illustration');
    setIllustrationSelection(builderDefaults('illustration', options, version));
    setPhotoSelection(builderDefaults('photo', options, version));
    setDesignSelection(builderDefaults('design', options, version));
    setFields(defaultFields);
    setPendingChoices({});
    setPendingSelection({});
    setRestoredOptions([]);
  }
  const pending = Object.keys(pendingChoices).length > 0;
  const mockupPrompt = pending ? '' : makeMockupPrompt(catalog, selection, fields, builderType);

  // Seed the draft from gallery filters that changed since the last time the Builder opened.
  function applyFilters(effectiveFilters: Selection, filterType: FilterType) {
    const composerPhoto = filterType === 'photo';
    const composerDesign = filterType === 'design';
    const signature = JSON.stringify([effectiveFilters, filterType]);
    if (signature !== appliedFilters.current) {
      effectiveFilters = Object.fromEntries(
        Object.entries(effectiveFilters).flatMap(([category, ids]) => {
          const visible = ids.filter((id) =>
            visibleCatalog.some((option) => option.category === category && option.id === id),
          );
          return visible.length ? [[category, visible]] : [];
        }),
      );
      const relevant = Object.fromEntries(
        Object.entries(effectiveFilters).filter(
          ([category, ids]) =>
            builderCategories(composerPhoto, composerDesign, version).includes(category) &&
            ids.length <= optionLimit(category),
        ),
      );
      setPendingChoices(
        pendingBuilderFilters(effectiveFilters, composerPhoto, composerDesign, version),
      );
      setPendingSelection({});
      const composerType = imageType(composerPhoto, composerDesign);
      selections[composerType][1]((previous) => ({ ...previous, ...relevant }));
      setBuilderType(composerType);
    }
    appliedFilters.current = signature;
  }
  function choosePending(category: string, id: string) {
    setPendingSelection((previous) => ({
      ...previous,
      [category]: toggleOption({ [category]: previous[category] ?? [] }, category, id)[category],
    }));
  }
  function applyPending() {
    if (
      Object.entries(pendingChoices).some(([category, ids]) => {
        const chosen = pendingSelection[category] ?? [];
        return (
          chosen.length === 0 ||
          chosen.length > optionLimit(category) ||
          chosen.some((id) => !ids.includes(id))
        );
      })
    )
      return;
    const resolved = Object.fromEntries(
      Object.entries(pendingSelection).filter(([category]) =>
        builderCategories(photo, design, version).includes(category),
      ),
    );
    setSelection((previous) => ({ ...previous, ...resolved }));
    setPendingChoices({});
    setPendingSelection({});
  }
  function toggle(category: string, id: string) {
    setSelection((previous) => toggleOption(previous, category, id));
  }
  function removeOption(category: string, id: string) {
    setSelection((previous) =>
      previous[category]?.includes(id) ? toggleOption(previous, category, id) : previous,
    );
  }
  function changeType(type: ImageType) {
    if (type === builderType) return;
    selections[type][1]((previous) =>
      carryBuilderSelection(selection, previous, builderType, type, catalog, version),
    );
    setBuilderType(type);
  }
  function changeFields(next: Record<string, string>) {
    setFields(next);
  }
  function restore(preset: PresetSettings) {
    const type = imageType(preset.photo, preset.design);
    setRestoredOptions([
      ...(preset.customOptions ?? []),
      ...baseCatalog.filter(
        (option) =>
          preset.selection[option.category]?.includes(option.id) &&
          !visibleCatalog.some(
            (visible) => visible.category === option.category && visible.id === option.id,
          ),
      ),
    ]);
    setBuilderType(type);
    const restoredSelection = structuredClone(preset.selection);
    if (restoredSelection[colorCount])
      restoredSelection[colorCount] = restoredSelection[colorCount].slice(0, 1);
    selections[type][1](restoredSelection);
    setFields({ ...defaultFields, ...preset.fields });
    setPendingChoices({});
    setPendingSelection({});
  }
  // Keep the floating-button draft so a restored or edited preset never replaces it.
  function keepDraft() {
    backup.current ??= () => {
      setBuilderType(builderType);
      setIllustrationSelection(illustrationSelection);
      setPhotoSelection(photoSelection);
      setDesignSelection(designSelection);
      setFields(fields);
      setPendingChoices(pendingChoices);
      setPendingSelection(pendingSelection);
      setRestoredOptions(restoredOptions);
    };
  }
  function restoreCopy(preset: PresetSettings) {
    keepDraft();
    restore(preset);
  }
  function startEdit(preset: StylePreset) {
    keepDraft();
    restore(preset);
    setEditingId(preset.id);
  }
  function endEdit() {
    backup.current?.();
    backup.current = null;
    setEditingId(null);
  }
  const customOptions = catalog.filter(
    (option) => isCustomOption(option) && selection[option.category]?.includes(option.id),
  );
  const settings: PresetSettings = { photo, design, selection, fields, customOptions };
  return {
    catalog,
    hasDraft,
    reset,
    type: builderType,
    setType: changeType,
    photo,
    selection,
    fields,
    setFields: changeFields,
    pendingChoices,
    pendingSelection,
    pending,
    mockupPrompt,
    settings,
    applyFilters,
    choosePending,
    applyPending,
    toggle,
    removeOption,
    restoreCopy,
    editingId,
    startEdit,
    endEdit,
  };
}
