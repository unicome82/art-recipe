export interface Option {
  id: string;
  label: string;
  category: string;
  path: string;
  prompt: string;
  /** One-line rule from the source MD, printed after the label in the prompt. */
  cue?: string;
  groupLabel?: string;
  description?: string;
}
export type Selection = Record<string, string[]>;
export type ImageType = 'illustration' | 'photo' | 'design';
// Curated display order of design formats.
export const designFormatOrder = [
  'poster',
  'logo',
  'packaging',
  'infographic',
  'iconset',
  'pattern',
  'greetingcard',
  'website',
  'emblem',
  'product',
  'character',
  'appscreen',
  'signage',
];
// Curated display order of tones: light and contrast, shadow finish, light quality, then mood.
export const toneOrder = [
  'highkey',
  'lowkey',
  'flatlighting',
  'highcontrast',
  'lowcontrast',
  'faded',
  'matte',
  'soft',
  'hazy',
  'backlit',
  'dramatic',
  'moody',
  'calm',
  'dreamy',
  'elegant',
];
// Curated display orders of the photo and design style and technique choices.
export const photoStyleOrder = [
  'editorial',
  'fashion',
  'cinematic',
  'minimal',
  'fineart',
  'street',
  'stilllife',
  'abstract',
];
export const photoTechniqueOrder = [
  'film',
  'lofi',
  'flash',
  'polaroid',
  'disposable',
  'expiredfilm',
  'crossprocess',
  'silvergelatin',
  'pictorialism',
  'newsprint',
  'mediumformat',
];
export const designStyleOrder = [
  'minimalist',
  'maximalism',
  'swiss',
  'artdeco',
  'midcentury',
  'brutalist',
  'y2k',
  'avantgarde',
  'retro',
  'futurism',
  'postmodernism',
];
export const designGraphicOrder = [
  'geometric',
  'abstract',
  'risograph',
  'halftone',
  'gradient',
  'glassmorphism',
  'chrome',
  'collage',
  '3d',
  'generative',
];
// The typeface pool runs from sans and serif families to display, effect and hand-made letters.
export const typographyOrder = [
  'sansserif',
  'serif',
  'display',
  'monospace',
  'outlinetype',
  'bubblelettering',
  'calligraphy',
  'handlettering',
  'childlikehandwriting',
  'experimentaltypography',
];
// Letter weights that typography picks from at random.
export const typographyWeights = ['thin', 'bold'];
// Spatial depth runs from a flat plane through layered planes to deep perspective.
export const depthOrder = ['flat', 'layered', 'perspective'];
// The NEW Builder's composition sets how the gallery's images vary across the theme;
// left unchosen, each image takes its own angle.
export const composition = 'Composition';
export const compositionOrder = [
  'mix',
  'closeup',
  'wide',
  'objects',
  'figures',
  'story',
  'moodboard',
];
// How much text each image carries, from a small caption to many text blocks; shown with Typography.
export const textHierarchy = 'Text Hierarchy';
export const textHierarchyOrder = ['headline', 'sub', 'submulti'];
// Categories whose options follow a curated order instead of folder names.
// How simply or richly each mockup image depicts its subject; every mockup states one level.
export const depictionLevels = ['verysimple', 'simple', 'balanced', 'complex', 'verycomplex'];
// Depiction sets how finely the subject is rendered; Background sets how much the setting holds.
// Both share the five levels and leave the layout to the style.
export const detailCategories = ['Depiction', 'Background'];
// The NEW Builder splits each type into format, style and technique; its category names
// carry a prefix so they never mix with the OLD Builder's categories of the same name.
export const newPrefix = 'New ';
export const colorCount = 'New Color Count';
export const colorIntensity = 'New Color Intensity';
export const palette = 'New Palette';
export const contrast = 'New Contrast';
export const legacyPalettes = ['warm', 'cool', 'earthy', 'jewel', 'neutral'];
export const colorCategories = [colorCount, colorIntensity, palette, contrast];
export const isLegacyContrast = (id: string) => id === 'lowcontrast' || id === 'highcontrast';

export function activeColorOption(selection: Selection, category: string, id: string) {
  if (
    selection[palette]?.length === 1 &&
    selection[palette][0] === 'grayscale' &&
    [colorCount, colorIntensity].includes(category)
  )
    return false;
  if (
    category === 'Color' &&
    [colorCount, colorIntensity, palette].some((key) => selection[key]?.length)
  )
    return false;
  return !(category === 'Tone' && isLegacyContrast(id) && selection[contrast]?.length);
}

const sharedStyleOrder = [
  'editorial',
  'experimental',
  'surreal',
  'absurdist',
  'uncanny',
  'minimal',
];
export const newOptionOrder: Record<string, string[]> = {
  [colorCount]: ['one', 'two', 'three', 'fourplus'],
  [colorIntensity]: ['pastel', 'natural', 'muted', 'vivid', 'rich', 'monotone'],
  [palette]: [
    'blue-wasabi-burgundy',
    'persimmon-jade-cream',
    'cobalt-orange-ivory',
    'lavender-navy-mustard',
    'aqua-pink-salmon',
    'lilac-mint-butter',
    'cherry-butter-indigo',
    'desert-aqua-mocha',
    'grayscale',
    ...legacyPalettes,
  ],
  [contrast]: ['low', 'high'],
  'New Illustration Style': [
    ...sharedStyleOrder,
    'contemporary',
    'cozy',
    'childlikeillustration',
    'boho',
    'anime',
    'celestial',
    'botanical',
    'midcentury',
    'retro70s',
    'naivefolk',
  ],
  'New Illustration Technique': [
    'flatvector',
    'grainy',
    'digitalpainting',
    'lineart',
    'watercolor',
    'gouache',
    'oilpaint',
    'oilpastel',
    'coloredpencil',
    'ink',
    'papercutout',
    'collage',
    'risograph',
    'pixel',
    '3drender',
    'sandart',
    'isometric',
  ],
  'New Photo Style': [
    ...sharedStyleOrder,
    'cinematic',
    'lightairy',
    'darkmoody',
    'vintage',
    'documentary',
    'dreamy',
    'fineart',
    'commercial',
  ],
  'New Photo Technique': [
    '35mmfilm',
    'mediumformat',
    'digital',
    'disposable',
    'polaroid',
    'toycamera',
    'expiredfilm',
    'faded',
    'flash',
    'lightleak',
    'doubleexposure',
    'longexposure',
    'tiltshift',
  ],
  'New Design Format': [
    'poster',
    'socialpost',
    'magazine',
    'bookcover',
    'card',
    'packaging',
    'logo',
    'pattern',
    'website',
    'appscreen',
  ],
  'New Design Style': [
    'contemporary',
    'swiss',
    'bauhaus',
    'brutalism',
    'y2k',
    'retro',
    'midcentury',
    'artdeco',
    'postmodern',
    'boho',
    'luxury',
    'acid',
    'experimental',
  ],
  'New Design Technique': [
    'flat',
    'gradient',
    'typeonly',
    'lettering',
    'halftone',
    'risograph',
    'collage',
    'lineillustration',
    '3d',
    'chrome',
    'glass',
    'generative',
  ],
};
export const optionOrder: Record<string, string[]> = {
  ...newOptionOrder,
  'Photo Style': photoStyleOrder,
  'Photo Technique': photoTechniqueOrder,
  'Design Format': designFormatOrder,
  'Design Style': designStyleOrder,
  'Design Graphic': designGraphicOrder,
  Tone: toneOrder,
  Typography: typographyOrder,
  'Typography Weight': typographyWeights,
  Depth: depthOrder,
  [composition]: compositionOrder,
  [textHierarchy]: textHierarchyOrder,
  Depiction: depictionLevels,
  Background: depictionLevels,
};
export const aspectRatios = ['1:1', '4:5', '3:4', '2:3', '9:16', '4:3', '3:2', '16:9'];
// Required categories keep at least one choice.
export const requiredCategories = [
  'Illustration Style',
  'Photo Style',
  'Design Format',
  'Design Style',
  'Depiction',
];
// The style each type starts with, also filled into saved mockups that lack one.
export const defaultLeadOptions: Selection = {
  'Illustration Style': ['contemporaryflat'],
  'Photo Style': ['editorial'],
  'Design Format': ['poster'],
  'Design Style': ['minimalist'],
};
export const defaultDepiction = 'simple';
// The NEW Builder starts the subject at the middle level, like its background.
export const defaultNewDepiction = 'balanced';
export const depictionDefault = (selection: Selection) =>
  selectionVersion(selection) === 'new' ? defaultNewDepiction : defaultDepiction;
// The NEW Builder always sets a background level, starting from the middle one.
export const defaultBackground = 'balanced';
export function isRequired(category: string, version: BuilderVersion = 'old') {
  return requiredCategories.includes(category) || (version === 'new' && category === 'Background');
}
const multiCategories = [
  colorIntensity,
  palette,
  contrast,
  'Color',
  'Illustration Style',
  'Photo Style',
  'Photo Technique',
  'Design Style',
  'Design Format',
  'Design Graphic',
  'New Illustration Style',
  'New Illustration Technique',
  'New Photo Style',
  'New Photo Technique',
  'New Design Style',
  'New Design Format',
  'New Design Technique',
  textHierarchy,
];
export function optionLimit(category?: string): number {
  return category && multiCategories.includes(category) ? 3 : 1;
}
// Saved mockups keep the subject, the subject and background notes, and the typography switch and text.
export function compactFields(fields: Record<string, string>): Record<string, string> {
  const imageCount = promptImageCount(fields);
  return {
    Subject: fields.Subject ?? '',
    ...(isBriefPrompt(fields) ? { 'Brief Prompt': 'true' } : {}),
    ...(imageCount !== '9+' ? { 'Image Count': imageCount } : {}),
    ...(fields['Subject Note'] ? { 'Subject Note': fields['Subject Note'] } : {}),
    ...(fields['Background Note'] ? { 'Background Note': fields['Background Note'] } : {}),
    ...(isTypographyEnabled(fields) ? { 'Typography Enabled': 'true' } : {}),
    ...(fields.Text ? { Text: fields.Text } : {}),
    ...(!hasSubject(fields) ? { 'No Subject': 'true' } : {}),
    ...(!hasBackground(fields) ? { 'No Background': 'true' } : {}),
  };
}
// The subject and background switches start on; turned off, the mockup states there is none.
export const hasSubject = (fields: Record<string, string>) => fields['No Subject'] !== 'true';
export const hasBackground = (fields: Record<string, string>) => fields['No Background'] !== 'true';
export const isBriefPrompt = (fields: Record<string, string>) => fields['Brief Prompt'] === 'true';
export const promptImageCounts = ['1', '2', '4', '6', '8', '9+'] as const;
export const promptImageCount = (fields: Record<string, string>) =>
  promptImageCounts.find((count) => count === fields['Image Count']) ??
  (fields['Single Image'] === 'true' ? '1' : '9+');
/** Typography is optional for every type and applies only while its switch is on. */
export function isTypographyEnabled(fields: Record<string, string>): boolean {
  return fields['Typography Enabled'] === 'true';
}
export type BuilderVersion = 'old' | 'new';
/** Saved settings name no version; a NEW category in the selection, even an empty one, marks NEW settings. */
export const selectionVersion = (selection: Selection): BuilderVersion =>
  Object.keys(selection).some((category) => category.startsWith(newPrefix)) ? 'new' : 'old';
// Categories both Builders share; Tone Faded moved into the NEW photo techniques.
const sharedCategories = [
  'Depiction',
  'Background',
  'Color',
  'Tone',
  'Texture',
  'Typography',
  'Typography Weight',
];
/** The NEW Builder's options: its own format, style and technique, then the shared categories. */
export function composeNewCatalog(oldCatalog: Option[], newOptions: Option[]): Option[] {
  return [
    ...newOptions.filter((option) => option.category.startsWith(newPrefix)),
    ...oldCatalog.filter(
      (option) =>
        sharedCategories.includes(option.category) &&
        !(option.category === 'Tone' && option.id === 'faded'),
    ),
    ...newOptions.filter((option) => !option.category.startsWith(newPrefix)),
  ];
}
const typeLabel = (photo: boolean, design = false) =>
  design ? 'Design' : photo ? 'Photo' : 'Illustration';
export function imageType(photo: boolean, design = false): ImageType {
  return design ? 'design' : photo ? 'photo' : 'illustration';
}
// The lead style and its optional technique come first so the defining look is read before color.
// Every type takes an optional spatial depth, shown after the detail level.
export function builderCategories(
  photo: boolean,
  design = false,
  version: BuilderVersion = 'old',
): string[] {
  if (version === 'new') {
    const type = `${newPrefix}${typeLabel(photo, design)}`;
    return [
      `${type} Style`,
      // Only designs pick a format; illustrations and photos leave content to the subject.
      ...(design ? [`${type} Format`] : []),
      `${type} Technique`,
      composition,
      ...colorCategories,
      'Color',
      'Tone',
      textHierarchy,
    ];
  }
  return design
    ? ['Design Format', 'Design Style', 'Design Graphic', 'Depth', 'Color', 'Tone']
    : photo
      ? ['Photo Style', 'Photo Technique', 'Depth', 'Color', 'Tone']
      : ['Illustration Style', 'Depth', 'Color', 'Tone'];
}
// Gallery images also carry the texture they were made with.
export function imageCategories(
  photo: boolean,
  design = false,
  version: BuilderVersion = 'old',
): string[] {
  return [...builderCategories(photo, design, version), 'Texture'];
}
/** The category that names a saved mockup: the lead style, or the OLD design format. */
export function leadCategory(photo: boolean, design = false, version: BuilderVersion = 'old') {
  return version === 'new'
    ? `${newPrefix}${typeLabel(photo, design)} Style`
    : builderCategories(photo, design)[0];
}
export function toggleOption(selection: Selection, category: string, id: string): Selection {
  const current = selection[category] ?? [];
  const limit = optionLimit(category);
  const selected = current.includes(id);
  const required = isRequired(category, selectionVersion(selection));
  if (selected && required && current.length === 1) return selection;
  if (!selected && limit > 1 && current.length >= limit) return selection;
  const next = {
    ...selection,
    [category]: selected ? current.filter((v) => v !== id) : limit === 1 ? [id] : [...current, id],
  };
  if (next[category].length && [colorCount, colorIntensity, palette].includes(category))
    delete next.Color;
  if (category === palette && next[palette].length === 1 && next[palette][0] === 'grayscale') {
    delete next[colorCount];
    delete next[colorIntensity];
  }
  if (category === contrast && next[contrast].length && next.Tone?.some(isLegacyContrast))
    delete next.Tone;
  return next;
}
// The prompt drops the type from technique categories.
const promptNames: Record<string, string> = {
  'Photo Technique': 'Technique',
  'Design Graphic': 'Graphic',
};
// NEW categories print as Format, Style or Technique.
const promptCategory = (category: string) =>
  promptNames[category] ?? category.replace(/^New (?:(?:Illustration|Photo|Design) )?/, '');
// Option lines after Color: tone first, then the photo technique or graphic treatment.
const mockupLineOrder = ['Tone', 'Photo Technique', 'Design Graphic'];
// Each option prints its label plus the MD's one-line cue so the model gets the decisive rule.
const customLine = (option: Option) =>
  `${option.groupLabel ?? promptCategory(option.category)}: ${option.prompt}`;
export const isCustomOption = (option: { id: string }) => option.id.startsWith('custom-');
// A custom option's own prompt stands where a catalog option's cue goes.
const cueOf = (o: Option) => (isCustomOption(o) ? o.prompt : o.cue);
const optionLine = (o: Option) => {
  const cue = cueOf(o);
  return `${promptCategory(o.category)}: ${o.label}${cue ? ` — ${cue}` : ''}`;
};
const colorPriorityLine =
  'Color Priority: Follow the selected color settings when they conflict with the style, format, technique, or tone.';
const isMonotone = (selection: Selection) =>
  selection[colorIntensity]?.length === 1 && selection[colorIntensity][0] === 'monotone';
const colorCountLine = (option: Option, selection: Selection, chosenPalette?: Option) => {
  if (isCustomOption(option)) return optionLine(option);
  const count = newOptionOrder[colorCount].indexOf(option.id) + 1;
  const amount = count === 4 ? 'at least 4' : `exactly ${count}`;
  if (isMonotone(selection)) {
    return chosenPalette
      ? `Color Count: Randomly choose one hue from the palette and use ${amount} distinct ${count === 1 ? 'tone' : 'tones'} of that hue.`
      : `Color Count: Use ${amount} distinct ${count === 1 ? 'tone' : 'tones'} within the single hue family.`;
  }
  return chosenPalette
    ? `Color Count: Use ${amount} ${count === 1 ? 'color' : 'colors'} per image, randomly selected from the palette, with variations within each.`
    : optionLine(option);
};
// Several choices in one category share one line, like the style line: "A + B — cue A; cue B".
const joinCues = (options: Option[]) =>
  options
    .map(cueOf)
    .filter(Boolean)
    .map((cue) => cue!.replace(/[.]$/, ''))
    .join('; ');
const groupLine = (options: Option[]) => {
  const cues = joinCues(options);
  return `${promptCategory(options[0].category)}: ${options.map((o) => o.label).join(' + ')}${cues ? ` — ${cues}` : ''}`;
};
const paletteGroupLine = (options: Option[]) =>
  `Palette: ${options.map((o) => (cueOf(o) || o.label).replace(/[.]$/, '')).join('; ')}.`;
/** Groups options by category in order of first appearance; one line per group. */
function byCategory(options: Option[]): Option[][] {
  const groups = new Map<string, Option[]>();
  for (const option of options)
    groups.set(option.category, [...(groups.get(option.category) ?? []), option]);
  return [...groups.values()];
}

function paletteBeforeCount(options: Option[], palettes: Option[]): Option[] {
  const countIndex = options.findIndex((option) => option.category === colorCount);
  if (!palettes.length || countIndex < 0) return options;
  return options.flatMap((option, index) =>
    index === countIndex ? [...palettes, option] : option.category === palette ? [] : [option],
  );
}

function optionChoiceGuidance(options: Option[]): string[] {
  const colors = options.filter(
    ({ category }) => colorCategories.includes(category) || category === 'Color',
  );
  const formats = options.filter(
    ({ category }) => category === 'New Design Format' || category === 'Design Format',
  );
  return [
    ...(formats.length > 1
      ? ['Format Variations: Use one of the selected formats per image.']
      : []),
    ...(new Set(colors.map(({ category }) => category)).size < colors.length
      ? [
          'Color Variations: When a color setting lists several choices, use one of those choices per image. Apply color count and intensity only to images that use color.',
        ]
      : []),
  ];
}

// NEW categories print custom options in their own lines, not in the custom block.
const inlineCustom = (category: string) =>
  category.startsWith(newPrefix) ||
  category === composition ||
  category === textHierarchy ||
  category === 'Background';

function selectedCustomOptions(catalog: Option[], selection: Selection) {
  return catalog.filter(
    (option) => isCustomOption(option) && selection[option.category]?.includes(option.id),
  );
}

function chosenOptions(categories: string[], catalog: Option[], selection: Selection): Option[] {
  return categories.flatMap((category) =>
    (selection[category] ?? []).flatMap((id) =>
      catalog.filter(
        (o) => o.category === category && o.id === id && activeColorOption(selection, category, id),
      ),
    ),
  );
}
const illustrationGuidance =
  'Create depth through overlapping forms and subtle variations in edges and detail. Keep the focal area most defined. In colored areas, build up rich, full color in a way that suits the selected technique.';
const peopleGuidance =
  'When people appear, depict different individuals with varied facial expressions, directions of gaze, and head angles.';

const words: Record<ImageType, { site: string; one: string }> = {
  illustration: { site: 'minimal gallery website', one: 'illustration' },
  photo: { site: 'minimal photography portfolio website', one: 'photograph' },
  design: { site: 'minimal design studio portfolio website', one: 'design' },
};
// The lead style names the look; design reads as "Swiss Poster".
function styleName(
  catalog: Option[],
  selection: Selection,
  type: ImageType,
  version: BuilderVersion,
) {
  const lead =
    version === 'new'
      ? [leadCategory(type === 'photo', type === 'design', version)]
      : type === 'design'
        ? ['Design Style', 'Design Format']
        : [builderCategories(type === 'photo')[0]];
  return lead
    .map((category) =>
      chosenOptions([category], catalog, selection)
        .map((o) => o.label)
        .join(' + '),
    )
    .filter(Boolean)
    .join(' ');
}
/** The subject detail level's Cue such as "simple subject detail, clean forms, light texture"; missing levels read as Simple. */
export function depictionPhrase(catalog: Option[], selection: Selection) {
  const id = selection.Depiction?.[0] ?? depictionDefault(selection);
  return catalog.find((o) => o.category === 'Depiction' && o.id === id)?.cue ?? '';
}
// A note names what to draw and the level's Cue how finely: "copper pot — intricate subject detail, …".
const noted = (note: string | undefined, cue: string | undefined) =>
  [note?.trim(), cue].filter(Boolean).join(' — ');
// The subject follows a colon so any input, with or without an article, reads naturally.
// Typography is mentioned only when on; naming it when off can itself invite lettering.
// No style is chosen: the image picks its typeface and weight at random from the catalog's pool.
// Chosen text levels read from headline to many subtexts, whatever order they were picked in.
const textLevels = (catalog: Option[], selection: Selection) =>
  chosenOptions([textHierarchy], catalog, selection).sort((a, b) => rank(a) - rank(b));
// Custom levels follow the catalog ones.
const rank = (o: Option) => {
  const index = textHierarchyOrder.indexOf(o.id);
  return index < 0 ? textHierarchyOrder.length : index;
};
function typographyLines(
  catalog: Option[],
  selection: Selection,
  fields: Record<string, string>,
  mockup: boolean,
) {
  if (!isTypographyEnabled(fields)) return [];
  const levels = textLevels(catalog, selection);
  const hierarchy = levels.map(cueOf).join('; ');
  const supportingTextOnly =
    selectionVersion(selection) === 'new' && !levels.some((option) => option.id === 'headline');
  const labels = (category: string, order: string[]) =>
    catalog
      .filter((o) => o.category === category)
      .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
      .map((o) => o.label);
  const faces = labels('Typography', typographyOrder).join(', ');
  const weights = labels('Typography Weight', typographyWeights)
    .map((label) => label.toLowerCase())
    .join(' or ');
  const target = mockup ? 'each image' : 'the image';
  return [
    `Typography: ${mockup ? 'a different typeface and lettering style for each image' : 'one typeface and lettering style'}, picked at random from ${faces}, in a ${weights} weight`,
    ...(hierarchy ? [`Text Hierarchy: ${hierarchy}`] : []),
    ...(supportingTextOnly
      ? [
          `Text Placement: Use small supporting text only within ${target}. Omit image headlines and titles.`,
        ]
      : []),
    fields.Text?.trim()
      ? `Text: ${fields.Text}`
      : supportingTextOnly
        ? `Text: Choose suitable wording for the supporting text in ${target}.`
        : `Text: Not specified. Choose suitable wording freely to complement ${target}.`,
  ];
}
// One theme runs through the gallery; each image takes its own angle on it.
const subjectVariation =
  'Each image takes a different angle on that theme, changing what it focuses on and how it is framed';
// A chosen composition's cue replaces the variation; every gallery keeps one style and mood.
const subjectLine = (subject: string | undefined, variation: string) =>
  `${subject ? `All images explore the same theme: ${subject}.` : 'All images explore one shared theme of your choice.'} ${variation}, and all share one consistent style and mood.`;
// Every mockup keeps an editorial, artistic art-magazine mood.
const mockupMood = 'Mood: editorial and artistic, refined art-magazine feel';
// Each image gets its own colors so the gallery does not settle on one color;
// black and white varies its grayscale tone and monochrome varies its hue.
const colorVariation: Record<string, string> = {
  blackwhite: 'a different grayscale tone',
  monochrome: 'a different hue',
};
const colorLine = (color?: Option) =>
  color
    ? `Color: ${color.label}, with ${colorVariation[color.id] ?? 'different colors'} for each image`
    : 'Color: different colors for each image';
function briefInputLines(fields: Record<string, string>) {
  const subjectNote = hasSubject(fields) && fields['Subject Note']?.trim();
  const backgroundNote = hasBackground(fields) && fields['Background Note']?.trim();
  const typographyOn = isTypographyEnabled(fields);
  return [
    ...(subjectNote ? [`Subject Detail: ${subjectNote}`] : []),
    ...(backgroundNote ? [`Image Background: ${backgroundNote}`] : []),
    ...(typographyOn ? ['Typography: On'] : []),
    ...(typographyOn && fields.Text?.trim() ? [`Text: ${fields.Text}`] : []),
  ];
}
/** Generate the selected Builder output, defaulting to a gallery mockup. */
export function makeMockupPrompt(
  catalog: Option[],
  selection: Selection,
  fields: Record<string, string>,
  type: ImageType,
) {
  const imageCount = promptImageCount(fields);
  if (imageCount === '1') return makeImagePrompt(catalog, selection, fields, type, true);
  const custom = selectedCustomOptions(catalog, selection);
  const version = selectionVersion(selection);
  const photo = type === 'photo';
  const design = type === 'design';
  const style = styleName(catalog, selection, type, version);
  // The style's cue spells out its form, line and surface; a design uses its Design Style cue.
  const styleCategory =
    version === 'new'
      ? leadCategory(photo, design, version)
      : design
        ? 'Design Style'
        : photo
          ? 'Photo Style'
          : 'Illustration Style';
  const styleCue = chosenOptions([styleCategory], catalog, selection)
    .map((option) => (version === 'new' ? cueOf(option) : option.cue))
    .filter(Boolean)
    .join('; ');
  // A NEW format and technique follow the style line, each with its cue.
  const axis =
    version === 'new'
      ? chosenOptions(
          builderCategories(photo, design, version).filter(
            (category) =>
              category.startsWith(newPrefix) &&
              category !== styleCategory &&
              !colorCategories.includes(category),
          ),
          catalog,
          selection,
        )
      : [];
  const colors = version === 'new' ? chosenOptions(colorCategories, catalog, selection) : [];
  const palettes = colors.filter((option) => option.category === palette);
  // Naming the medium keeps an illustration style such as Minimalism from turning into photos.
  const media = `${words[type].one}s`;
  // Optional options are listed only when chosen; color always asks for different colors per image.
  const extras = chosenOptions(
    builderCategories(photo, design, version),
    catalog,
    selection,
  ).filter(
    (o) =>
      !o.category.startsWith(newPrefix) &&
      ![
        'Illustration Style',
        'Photo Style',
        'Design Format',
        'Design Style',
        'Depth',
        composition,
        textHierarchy,
      ].includes(o.category),
  );
  const guidance = optionChoiceGuidance([
    ...axis,
    ...colors,
    ...extras,
    ...(version === 'old' ? chosenOptions(['Design Format'], catalog, selection) : []),
  ]);
  // Depth follows the detail level and spells out its cue, like the detail line.
  const depth = chosenOptions(['Depth'], catalog, selection)[0];
  const subjectOn = hasSubject(fields);
  const showPeopleGuidance = version === 'new' && subjectOn && !design;
  const backgroundOn = hasBackground(fields);
  // Composition only applies while subject controls are enabled.
  const arrangement = subjectOn ? chosenOptions([composition], catalog, selection)[0] : undefined;
  // The header spells out the chosen look so each mockup labels its own settings.
  const depictionId = selection.Depiction?.[0] ?? depictionDefault(selection);
  const depiction = subjectOn
    ? catalog.find((o) => o.category === 'Depiction' && o.id === depictionId)
    : undefined;
  const detail = noted(fields['Subject Note'], depictionPhrase(catalog, selection));
  // The background level is optional; a custom level prints its own prompt.
  const backdrop = backgroundOn
    ? catalog.find((o) => o.category === 'Background' && o.id === selection.Background?.[0])
    : undefined;
  const background = noted(
    fields['Background Note'],
    backdrop && (isCustomOption(backdrop) ? backdrop.prompt : backdrop.cue),
  );
  // Levels name what they describe, so "Minimal Detail" never reads as a Minimal style.
  const headerText = [
    style,
    ...axis.map((o) => o.label),
    ...colors.filter((o) => o.category !== palette).map((o) => o.label),
    ...extras.map((o) => o.label),
    depiction && `${depiction.label} Detail`,
    backdrop && `${backdrop.label} Background`,
    depth?.label,
    arrangement?.label,
    ...(isTypographyEnabled(fields) ? textLevels(catalog, selection).map((o) => o.label) : []),
    ...custom.filter((o) => o.groupLabel).map((o) => o.label),
  ]
    .filter(Boolean)
    .join(' · ');
  const pair = imageCount === '2';
  const amount = imageCount === '9+' ? 'at least 9' : `exactly ${imageCount}`;
  const intro = pair
    ? `Create exactly two ${media} from scratch. Place them side by side in two equal panels on one canvas.`
    : `Generate a new image from scratch, with no reference image: a mockup of a ${words[type].site} with a white background, only a simple header and a masonry gallery of ${amount} ${media} in mixed aspect ratios.`;
  if (isBriefPrompt(fields)) {
    const subject = fields.Subject?.trim();
    return [
      intro,
      ...(headerText
        ? [
            pair
              ? `Apply these options to both images: ${headerText}`
              : `Apply these options to the images and show their names in the header: ${headerText}`,
          ]
        : []),
      ...palettes.map((option) => `Palette: ${option.label}`),
      ...guidance,
      ...briefInputLines(fields),
      subject
        ? `All images explore the same theme: ${subject}.`
        : 'All images explore one shared theme of your choice.',
    ].join('\n');
  }
  return [
    intro,
    ...(pair
      ? headerText
        ? [`Options: ${headerText}`]
        : []
      : [`The header shows the style and options as text: ${headerText}`]),
    '',
    style
      ? `All ${media} share one style: ${style}${styleCue ? ` — ${styleCue}` : ''}`
      : `All ${media} share one consistent style.`,
    ...byCategory(axis).map((group) =>
      group.length > 1 ? groupLine(group) : optionLine(group[0]),
    ),
    mockupMood,
    ...(version === 'new' && type === 'illustration' ? [illustrationGuidance] : []),
    ...(version === 'new' && (colors.length || extras.some((option) => option.category === 'Color'))
      ? [colorPriorityLine]
      : []),
    ...guidance,
    ...byCategory(paletteBeforeCount(colors, palettes)).map((group) =>
      group[0].category === palette
        ? paletteGroupLine(group)
        : group.length > 1
          ? groupLine(group)
          : group[0].category === colorCount
            ? colorCountLine(
                group[0],
                selection,
                palettes.find((option) => option.id !== 'grayscale'),
              )
            : optionLine(group[0]),
    ),
    ...(!palettes.length &&
    !custom.some(
      (option) =>
        option.category === 'Color' && activeColorOption(selection, option.category, option.id),
    )
      ? extras.some((o) => o.category === 'Color')
        ? extras.filter((o) => o.category === 'Color').map(colorLine)
        : [colorLine()]
      : []),
    ...extras
      .filter((o) => o.category !== 'Color' && !isCustomOption(o))
      .sort((a, b) => mockupLineOrder.indexOf(a.category) - mockupLineOrder.indexOf(b.category))
      // Keep the rendering instruction for Flat Lighting after its move to Tone.
      .map((o) =>
        o.category === 'Photo Technique' || (o.category === 'Tone' && o.id === 'flatlighting')
          ? optionLine(o)
          : `${promptCategory(o.category)}: ${o.label}`,
      ),
    // Subject and background detail are set apart so each reaches its own part of the image.
    ...(subjectOn && detail ? [`Subject Detail: ${detail}`] : []),
    ...(showPeopleGuidance ? [peopleGuidance] : []),
    ...(depth?.cue ? [`Depth: ${depth.cue}`] : []),
    ...custom
      .filter(
        (o) =>
          !inlineCustom(o.category) &&
          (subjectOn || o.category !== 'Depiction') &&
          activeColorOption(selection, o.category, o.id),
      )
      .map(customLine),
    // The mockup site already has a white background, so the line names the images' background.
    ...(backgroundOn && background ? [`Image Background: ${background}`] : []),
    ...typographyLines(catalog, selection, fields, true),
    subjectLine(fields.Subject?.trim(), (arrangement && cueOf(arrangement)) || subjectVariation),
  ].join('\n');
}
/** A standalone prompt for one gallery image, usable without the mockup chat. */
export function makeImagePrompt(
  catalog: Option[],
  selection: Selection,
  fields: Record<string, string>,
  type: ImageType,
  fromBuilder = false,
) {
  const subject = fields.Subject?.trim();
  const version = selectionVersion(selection);
  const options = chosenOptions(
    imageCategories(type === 'photo', type === 'design', version),
    catalog,
    selection,
  );
  const intro = `Create a standalone ${words[type].one} of ${subject ? `"${subject}"` : 'a subject you choose'}.`;
  const aspectRatio = fields['Aspect Ratio']?.trim();
  const ratio = fromBuilder && !aspectRatio ? [] : [`Aspect Ratio: ${aspectRatio || '1:1'}`];
  const custom = selectedCustomOptions(catalog, selection).filter(
    (option) => option.groupLabel || (hasSubject(fields) && option.category === 'Depiction'),
  );
  const depiction =
    fromBuilder && hasSubject(fields)
      ? catalog.find(
          (option) =>
            option.category === 'Depiction' &&
            option.id === (selection.Depiction?.[0] ?? depictionDefault(selection)),
        )
      : undefined;
  const backdrop =
    fromBuilder && hasBackground(fields)
      ? chosenOptions(['Background'], catalog, selection)[0]
      : undefined;
  if (isBriefPrompt(fields)) {
    const labels = options
      .filter((option) => option.category !== composition && option.category !== textHierarchy)
      .map((option) => option.label);
    if (depiction) labels.push(`${depiction.label} Detail`);
    if (backdrop) labels.push(`${backdrop.label} Background`);
    labels.push(...custom.map((option) => option.label));
    if (isTypographyEnabled(fields))
      labels.push(...textLevels(catalog, selection).map((option) => option.label));
    return [
      intro,
      ...(labels.length ? [`Options: ${labels.join(' · ')}`] : []),
      ...optionChoiceGuidance(options),
      ...briefInputLines(fields),
      ...ratio,
    ].join('\n');
  }
  const palettes = options.filter((option) => option.category === palette);
  const hasColorSettings =
    version === 'new' &&
    options.some(
      (option) => colorCategories.includes(option.category) || option.category === 'Color',
    );
  const detail =
    fromBuilder && hasSubject(fields) ? noted(fields['Subject Note'], depiction?.cue) : undefined;
  const background =
    fromBuilder && hasBackground(fields)
      ? noted(fields['Background Note'], backdrop && cueOf(backdrop))
      : undefined;
  return [
    intro,
    ...(fromBuilder ? [mockupMood] : []),
    ...(fromBuilder && version === 'new' && type === 'illustration' ? [illustrationGuidance] : []),
    ...(hasColorSettings ? [colorPriorityLine] : []),
    ...optionChoiceGuidance(options),
    ...byCategory(
      paletteBeforeCount(options, palettes).filter(
        (option) =>
          // Composition shapes a whole gallery, not one standalone image.
          option.category !== composition && option.category !== textHierarchy,
      ),
    ).map((group) => {
      const option = group[0];
      return option.category === palette
        ? paletteGroupLine(group)
        : group.length > 1
          ? groupLine(group)
          : isCustomOption(option)
            ? customLine(option)
            : option.category === colorCount
              ? colorCountLine(
                  option,
                  selection,
                  palettes.find((option) => option.id !== 'grayscale'),
                )
              : optionLine(option);
    }),
    ...custom.map(customLine),
    ...(detail ? [`Subject Detail: ${detail}`] : []),
    ...(fromBuilder && version === 'new' && hasSubject(fields) && type !== 'design'
      ? [peopleGuidance]
      : []),
    ...(background ? [`Image Background: ${background}`] : []),
    ...typographyLines(catalog, selection, fields, false),
    ...ratio,
  ].join('\n');
}
