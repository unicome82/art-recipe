import { readCustomOptions } from './builderOptions.ts';
import {
  builderCategories,
  detailCategories,
  compactFields,
  defaultBackground,
  defaultLeadOptions,
  optionLimit,
  selectionVersion,
  toggleOption,
  type Option,
  type Selection,
} from './promptBuilder.ts';
export interface StylePreset {
  id: string;
  photo: boolean;
  design?: boolean;
  selection: Selection;
  fields: Record<string, string>;
  customOptions?: Option[];
}
export const presetKey = 'my-studio-presets';
// Older saves used these category names before they were aligned per image type.
const legacyCategories: Record<string, string> = {
  'Base Style': 'Illustration Style',
  Photography: 'Photo Style',
};
// Removed options map to the options that absorbed them, as [category, id] pairs.
const legacyOptions: Record<string, [string, string][]> = {
  'New Illustration Technique:pencil': [['New Illustration Technique', 'coloredpencil']],
  'New Illustration Technique:crayon': [['New Illustration Technique', 'oilpastel']],
  'New Illustration Style:popart': [['New Illustration Style', 'retro70s']],
  'New Illustration Style:kawaii': [['New Illustration Style', 'cozy']],
  'New Photo Style:abstract': [['New Photo Style', 'minimal']],
  'New Photo Technique:lofi': [['New Photo Technique', 'disposable']],
  'New Design Style:avantgarde': [['New Design Style', 'brutalism']],
  'New Design Style:futurism': [['New Design Style', 'y2k']],
  // Distance folded into Composition; Background Depth was removed with it.
  'Distance:extremecloseup': [['Composition', 'closeup']],
  'Distance:closeup': [['Composition', 'closeup']],
  'Distance:wide': [['Composition', 'wide']],
  'Distance:extremewide': [['Composition', 'wide']],
  // Illustration and photo formats were removed; the editorial format became a style.
  'New Illustration Format:editorial': [['New Illustration Style', 'editorial']],
  'New Design Format:signage': [['New Design Format', 'poster']],
  'New Design Format:iconset': [['New Design Format', 'pattern']],
  'New Design Format:infographic': [['New Design Format', 'magazine']],
  'Illustration Style:constructivism': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:suprematism': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:dadaism': [['Illustration Style', 'surrealism']],
  'Illustration Style:cubism': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:fauvism': [['Illustration Style', 'expressionism']],
  'Illustration Style:opticalart': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:retrographicdesign': [['Illustration Style', 'midcentury']],
  'Illustration Style:swissgraphicdesign': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:celshadedanime': [['Illustration Style', 'contemporaryflat']],
  'Illustration Style:storybookillustration': [['Illustration Style', 'naivefolk']],
  'Technique:risograph': [['Illustration Style', 'risograph']],
  'Technique:linocut': [['Illustration Style', 'risograph']],
  'Technique:woodcut': [['Illustration Style', 'risograph']],
  'Technique:screenprinting': [['Illustration Style', 'risograph']],
  'Technique:halftoneprinting': [['Illustration Style', 'risograph']],
  'Color:vintage': [['Color', 'muted']],
  'Color:midcenturypalette': [['Color', 'muted']],
  'Color:jeweltones': [['Color', 'vivid']],
  'Color:highkey': [['Tone', 'highkey']],
  'Color:lowkey': [['Tone', 'lowkey']],
  'Tone:bright': [['Tone', 'highkey']],
  'Tone:dark': [['Tone', 'lowkey']],
  'Tone:deep': [['Tone', 'lowkey']],
  'Tone:subtle': [['Tone', 'lowcontrast']],
  'Illustration Style:lowpoly': [['Illustration Style', 'geometricillustration']],
  'Photo Style:film': [['Photo Technique', 'film']],
  'Photo Style:analog': [['Photo Technique', 'film']],
  'Photo Style:monochrome': [['Color', 'blackwhite']],
  'Photo Style:portrait': [['Photo Style', 'editorial']],
  'Photo Style:landscape': [['Photo Style', 'fineart']],
  'Photo Style:architectural': [['Photo Style', 'minimal']],
  'Photo Style:documentary': [['Photo Style', 'street']],
  'Photo Style:food': [['Photo Style', 'stilllife']],
  'Photo Style:product': [['Photo Style', 'stilllife']],
  'Design Style:bauhaus': [['Design Style', 'swiss']],
  'Design Style:memphis': [['Design Style', 'postmodernism']],
  'Design Style:boldgeometric': [['Design Graphic', 'geometric']],
  'Design Style:gradientglass': [['Design Graphic', 'glassmorphism']],
  'Illustration Style:bauhaus': [['Illustration Style', 'geometricillustration']],
  'Illustration Style:memphisdesign': [['Illustration Style', 'geometricillustration']],
  'Outline:outlineonly': [['Illustration Style', 'outlineillustration']],
};
export function parsePresets(raw: string | null, catalog: Option[]): StylePreset[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.flatMap((item) => {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.id !== 'string' ||
        seen.has(item.id) ||
        typeof item.photo !== 'boolean' ||
        (item.design !== undefined && typeof item.design !== 'boolean') ||
        (item.design === true && item.photo) ||
        !item.selection ||
        typeof item.selection !== 'object' ||
        Array.isArray(item.selection) ||
        !item.fields ||
        typeof item.fields !== 'object' ||
        Array.isArray(item.fields)
      )
        return [];
      const { __customOptions, __notes, ...savedSelection } = item.selection;
      // Subject and background notes ride in the options as __notes, like custom options.
      const notes: Record<string, string> =
        __notes && typeof __notes === 'object' && !Array.isArray(__notes) ? __notes : {};
      const noteFields = Object.fromEntries(
        [
          ['Subject Note', notes.subject],
          ['Background Note', notes.background],
          // A subject or background switched off is kept as a flag beside the notes.
          ['No Subject', notes.noSubject],
          ['No Background', notes.noBackground],
          ['Brief Prompt', notes.briefPrompt],
          ['Single Image', notes.singleImage],
          ['Image Count', notes.imageCount],
        ].filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
      );
      const customOptions = readCustomOptions(__customOptions ?? item.customOptions);
      const available = [...catalog, ...customOptions];
      const exists = (category: string, id: string) =>
        available.some((option) => option.category === category && option.id === id);
      let selection: Selection = {};
      const migrated: [string, string][] = [];
      // Only the categories the mockup Builder still offers are kept, by the Builder that saved them.
      const version = selectionVersion(savedSelection);
      const categories = [
        ...builderCategories(item.photo, item.design === true, version),
        ...detailCategories,
        ...customOptions.filter((option) => option.groupLabel).map((option) => option.category),
      ];
      for (const [saved, ids] of Object.entries(savedSelection)) {
        if (!Array.isArray(ids)) return [];
        const category = legacyCategories[saved] ?? saved;
        for (const id of ids)
          if (typeof id === 'string' && !exists(category, id))
            migrated.push(...(legacyOptions[`${category}:${id}`] ?? []));
        if (!categories.includes(category)) continue;
        selection[category] = [
          ...new Set(
            ids.filter((id): id is string => typeof id === 'string' && exists(category, id)),
          ),
        ].slice(0, optionLimit(category));
      }
      // Replacements only fill categories the kept choices left empty.
      for (const [category, id] of migrated)
        if (categories.includes(category) && exists(category, id) && !selection[category]?.length)
          selection = toggleOption(selection, category, id);
      // Flat Lighting occupied an independent technique slot before becoming a tone.
      if (
        exists('Tone', 'flatlighting') &&
        ['New Illustration Technique', 'New Photo Technique', 'New Design Technique'].some(
          (category) =>
            Array.isArray(savedSelection[category]) &&
            savedSelection[category].includes('flatlighting'),
        )
      ) {
        selection.Tone = ['flatlighting'];
      }
      // OLD mockups keep their type's required lead style, so none is left untitled.
      for (const [category, ids] of Object.entries(defaultLeadOptions))
        if (categories.includes(category) && !selection[category]?.length)
          selection = { ...selection, [category]: ids };
      // NEW saves made before the background level became required take its default.
      if (version === 'new' && !selection.Background?.length)
        selection = { ...selection, Background: [defaultBackground] };
      const fields = compactFields({
        ...noteFields,
        ...Object.fromEntries(
          Object.entries(item.fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        ),
      });
      seen.add(item.id);
      return [
        {
          id: item.id,
          photo: item.photo,
          ...(item.design === true ? { design: true } : {}),
          selection,
          fields,
          ...(customOptions.length ? { customOptions } : {}),
        },
      ];
    });
  } catch {
    return [];
  }
}
