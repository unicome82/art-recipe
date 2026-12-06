import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  builderCategories,
  compactFields,
  defaultDepiction,
  depictionPhrase,
  imageCategories,
  depictionLevels,
  makeImagePrompt,
  makeMockupPrompt,
  optionOrder,
  toggleOption,
  type Option,
  type Selection,
} from '../src/utils/promptBuilder.ts';
import { parsePresets } from '../src/utils/presets.ts';
function catalogAt(dir: string): Option[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return catalogAt(path);
    if (entry.name !== 'prompt.md') return [];
    const text = readFileSync(path, 'utf8');
    return [
      {
        id: text.match(/\*\*Style ID:\*\* `([^`]+)`/)![1],
        category: text.match(/\*\*Category:\*\* (.+)/)![1],
        label: text.match(/^## (.+)$/m)![1],
        cue: text.match(/\*\*Cue:\*\* (.+)/)?.[1]?.trim(),
        path,
        prompt: '',
      },
    ];
  });
}
const catalog = catalogAt('reference');

test('each type keeps its lead style, technique, depth, color and tone; images add texture', () => {
  assert.deepEqual(builderCategories(false), ['Illustration Style', 'Depth', 'Color', 'Tone']);
  assert.deepEqual(builderCategories(true), [
    'Photo Style',
    'Photo Technique',
    'Depth',
    'Color',
    'Tone',
  ]);
  assert.deepEqual(builderCategories(false, true), [
    'Design Format',
    'Design Style',
    'Design Graphic',
    'Depth',
    'Color',
    'Tone',
  ]);
  assert.deepEqual(imageCategories(true), [
    'Photo Style',
    'Photo Technique',
    'Depth',
    'Color',
    'Tone',
    'Texture',
  ]);
  const offered = new Set([
    ...imageCategories(false),
    ...imageCategories(true),
    ...imageCategories(false, true),
    ...imageCategories(false, false, 'new'),
    ...imageCategories(true, false, 'new'),
    ...imageCategories(false, true, 'new'),
    'Depiction',
    'Background',
    // Typography options stay in the catalog as the random typeface and weight pool.
    'Typography',
    'Typography Weight',
  ]);
  for (const option of catalog) assert.ok(offered.has(option.category), option.path);
  const levels = catalog.filter((o) => o.category === 'Depiction');
  assert.deepEqual(levels.map((o) => o.id).sort(), [...depictionLevels].sort());
  // The Subject Detail line uses each level's Cue, Balanced included.
  assert.deepEqual(
    depictionLevels.map((id) => depictionPhrase(catalog, { Depiction: [id] })),
    [
      'minimal subject detail, simplified forms, smooth surfaces',
      'simple subject detail, clean forms, light texture',
      'balanced subject detail, moderate texture',
      'detailed subject, rich surface texture and fine variations',
      'intricate subject detail, fine texture rendered across every surface',
    ],
  );
  // Background shares the five levels.
  assert.deepEqual(
    catalog
      .filter((o) => o.category === 'Background')
      .map((o) => o.id)
      .sort(),
    [...depictionLevels].sort(),
  );
  assert.ok(
    makeMockupPrompt(catalog, { Depiction: ['balanced'] }, { Subject: 'A cat' }, 'photo').endsWith(
      '\nAll images explore the same theme: A cat. Each image takes a different angle on that theme, changing what it focuses on and how it is framed, and all share one consistent style and mood.',
    ),
  );
});

// Lead styles describe form, line and surface in detail; every other option stays brief.
const cueLimit = (option: { category: string }) =>
  /^(New )?(Illustration|Photo|Design) Style$/.test(option.category) ? 35 : 20;

test('every source MD carries a short Cue', () => {
  for (const option of catalog)
    assert.ok(option.cue && option.cue.split(' ').length <= cueLimit(option), option.path);
});

test('mockup prompt names one style, the depiction level and the subject without a ratio', () => {
  const text = makeMockupPrompt(
    catalog,
    { 'Illustration Style': ['geometricillustration'], Depiction: ['verysimple'] },
    { Subject: 'A tall building' },
    'illustration',
  );
  assert.equal(
    text,
    [
      'Generate a new image from scratch, with no reference image: a mockup of a minimal gallery website with a white background, only a simple header and a masonry gallery of at least 9 illustrations in mixed aspect ratios.',
      'The header shows the style and options as text: Geometric Illustration · Minimal Detail',
      '',
      'All illustrations share one style: Geometric Illustration — Subjects constructed from circles, arcs, polygons and intersecting planes, precise tangencies, calculated proportions, repeated geometric relationships, clean structural boundaries, deliberate overlaps, mathematically balanced compositions, clearly defined spatial divisions',
      'Mood: editorial and artistic, refined art-magazine feel',
      'Color: different colors for each image',
      'Subject Detail: minimal subject detail, simplified forms, smooth surfaces',
      'All images explore the same theme: A tall building. Each image takes a different angle on that theme, changing what it focuses on and how it is framed, and all share one consistent style and mood.',
    ].join('\n'),
  );
  // Depth follows the detail level in the header and adds its cue after the Detail line.
  const deep = makeMockupPrompt(
    catalog,
    { 'Photo Style': ['street'], Depiction: ['complex'], Depth: ['perspective'] },
    {},
    'photo',
  );
  assert.ok(deep.includes('text: Street · Detailed Detail · Perspective\n'));
  assert.ok(
    deep.includes(
      '\nSubject Detail: detailed subject, rich surface texture and fine variations\nDepth: deep perspective space, converging lines, strong scale change from near foreground to distant background\n',
    ),
  );
  const rich = makeMockupPrompt(
    catalog,
    {
      'Illustration Style': ['risograph'],
      Color: ['pastel'],
      Tone: ['hazy'],
      Texture: ['papergrain'],
      Depiction: ['verycomplex'],
      'Photo Style': ['street'],
    },
    {},
    'illustration',
  );
  assert.ok(
    rich.includes(
      '\nColor: Pastel, with different colors for each image\nTone: Hazy\nSubject Detail: ',
    ),
  );
  assert.ok(
    rich.includes(
      'The header shows the style and options as text: Risograph · Pastel · Hazy · Intricate Detail\n',
    ),
  );
  assert.ok(!rich.includes('Texture'));
  const tone = (id: string) =>
    makeMockupPrompt(catalog, { Color: [id] }, {}, 'photo').split('\n')[5];
  assert.equal(
    tone('blackwhite'),
    'Color: Grayscale, with a different grayscale tone for each image',
  );
  assert.equal(tone('monochrome'), 'Color: Monochrome, with a different hue for each image');
  assert.ok(
    rich.endsWith(
      '\nSubject Detail: intricate subject detail, fine texture rendered across every surface\nAll images explore one shared theme of your choice. Each image takes a different angle on that theme, changing what it focuses on and how it is framed, and all share one consistent style and mood.',
    ),
  );
  assert.ok(!rich.includes('Street') && !rich.includes('Aspect Ratio'));
  assert.ok(
    makeMockupPrompt(catalog, {}, {}, 'illustration').includes(
      '\nSubject Detail: simple subject detail, clean forms, light texture\nAll images explore one shared theme of your choice. Each image takes a different angle on that theme, changing what it focuses on and how it is framed, and all share one consistent style and mood.',
    ),
  );
  assert.ok(
    makeMockupPrompt(
      catalog,
      { 'Design Format': ['poster'], 'Design Style': ['swiss'] },
      {},
      'design',
    ).includes('share one style: Swiss Poster'),
  );
  const technique = makeMockupPrompt(
    catalog,
    { 'Photo Style': ['editorial'], 'Photo Technique': ['film'], Tone: ['soft'] },
    {},
    'photo',
  );
  assert.ok(technique.includes('as text: Editorial · Film · Soft · Simple Detail\n'));
  assert.ok(
    technique.includes(
      '\nTone: Soft\nTechnique: Film — 35mm film look, organic grain, gentle halation, softly lifted blacks\nSubject Detail: simple subject detail',
    ),
  );
  assert.ok(
    makeMockupPrompt(
      catalog,
      { 'Design Format': ['poster'], 'Design Style': ['retro'], 'Design Graphic': ['halftone'] },
      {},
      'design',
    ).includes(
      'share one style: Retro Poster — Nostalgic period-inspired graphic forms, vintage display typography, decorative framing, analog print grain, subtle ink misregistration, aged paper textures, distinctive historical motifs, carefully balanced ornamental details, authentic reproduction imperfections\nMood: editorial and artistic, refined art-magazine feel\nColor: different colors for each image\nGraphic: Halftone\n',
    ),
  );
  assert.ok(makeMockupPrompt(catalog, {}, {}, 'photo').includes('photography portfolio website'));
});

test('subject and background detail take their own lines, notes and header labels', () => {
  const text = makeMockupPrompt(
    catalog,
    { 'Photo Style': ['editorial'], Depiction: ['verycomplex'], Background: ['verysimple'] },
    { Subject: 'kitchen', 'Subject Note': 'copper pot', 'Background Note': 'a plain wall' },
    'photo',
  );
  assert.ok(text.includes('as text: Editorial · Intricate Detail · Minimal Background\n'));
  assert.ok(
    text.includes(
      '\nSubject Detail: copper pot — intricate subject detail, fine texture rendered across every surface\nImage Background: a plain wall — minimal background\nAll images explore the same theme: kitchen.',
    ),
  );
  // Without a level the background note stands alone; without either, no line is added.
  const noteOnly = makeMockupPrompt(catalog, {}, { 'Background Note': 'a rainy street' }, 'photo');
  assert.ok(noteOnly.includes('\nImage Background: a rainy street\n'));
  assert.ok(!noteOnly.includes(' Background\n'));
  assert.ok(!makeMockupPrompt(catalog, {}, {}, 'photo').includes('Background:'));
  // Background is optional, so choosing it again clears it.
  assert.deepEqual(toggleOption({ Background: ['simple'] }, 'Background', 'simple').Background, []);
});

test('gallery image prompts list texture and the image ratio', () => {
  const image = makeImagePrompt(
    catalog,
    { 'Illustration Style': ['risograph'], Color: ['pastel'], Texture: ['papergrain'] },
    { Subject: 'A cat', 'Aspect Ratio': '3:4' },
    'illustration',
  );
  assert.ok(image.startsWith('Create a standalone illustration of "A cat".'));
  assert.ok(image.includes('\nColor: Pastel — '));
  assert.match(image, /\nTexture: Paper Grain — /);
  assert.ok(image.endsWith('Aspect Ratio: 3:4'));
});

test('single-choice and required categories keep their existing selection rules', () => {
  assert.deepEqual(toggleOption({ Color: ['muted'] }, 'Color', 'vivid').Color, ['muted', 'vivid']);
  assert.deepEqual(toggleOption({ Color: ['muted'] }, 'Color', 'muted').Color, []);
  assert.deepEqual(toggleOption({ Depiction: ['rich'] }, 'Depiction', 'rich').Depiction, ['rich']);
  for (const category of ['Illustration Style', 'Photo Style', 'Design Style'])
    assert.deepEqual(toggleOption({ [category]: ['a'] }, category, 'a')[category], ['a']);
  assert.equal(defaultDepiction, 'simple');
  assert.deepEqual(
    compactFields({ Subject: 'A', Text: 'B', 'Typography Enabled': 'true', Extra: 'C' }),
    { Subject: 'A', 'Typography Enabled': 'true', Text: 'B' },
  );
  assert.deepEqual(
    compactFields({ Subject: 'A', 'Subject Note': 'a cup', 'Background Note': 'a table' }),
    { Subject: 'A', 'Subject Note': 'a cup', 'Background Note': 'a table' },
  );
});

test('saved mockups keep only offered categories and migrate removed styles', () => {
  const raw = JSON.stringify([
    {
      id: '1',
      photo: false,
      selection: {
        'Illustration Style': ['celshadedanime'],
        Technique: ['watercolor'],
        Color: ['muted'],
        Outline: ['outlineonly'],
        Depiction: ['complex'],
        Background: ['simple'],
      },
      fields: { Subject: 'A tree', Text: 'TREE', 'Aspect Ratio': '3:4', 'Subject Note': 'an oak' },
    },
    {
      id: '2',
      photo: true,
      selection: { 'Photo Style': ['film'], __notes: { background: 'a quiet street' } },
      fields: {},
    },
    { id: '3', photo: false, selection: { Technique: ['risograph'] }, fields: {} },
    { id: '4', photo: true, selection: { Color: ['highkey'] }, fields: {} },
    { id: '5', photo: false, selection: { 'Illustration Style': ['lowpoly'] }, fields: {} },
    { id: '6', photo: true, selection: { 'Photo Style': ['portrait'] }, fields: {} },
    {
      id: '7',
      photo: false,
      design: true,
      selection: { 'Design Format': ['poster'], 'Design Style': ['gradientglass'] },
      fields: {},
    },
    { id: '8', photo: false, design: true, selection: {}, fields: {} },
  ]);
  const [illustration, photo, riso, highkey, lowpoly, portrait, glass, design] = parsePresets(
    raw,
    catalog,
  );
  assert.deepEqual(illustration.selection, {
    'Illustration Style': ['contemporaryflat'],
    Color: ['muted'],
    Depiction: ['complex'],
    Background: ['simple'],
  });
  assert.deepEqual(illustration.fields, {
    Subject: 'A tree',
    'Subject Note': 'an oak',
    Text: 'TREE',
  });
  // Notes saved in the options come back as fields.
  assert.deepEqual(photo.fields, { Subject: '', 'Background Note': 'a quiet street' });
  // Film moved from photo styles to techniques; the empty style takes the default.
  assert.deepEqual(photo.selection, {
    'Photo Style': ['editorial'],
    'Photo Technique': ['film'],
  });
  assert.deepEqual(riso.selection, { 'Illustration Style': ['risograph'] });
  assert.deepEqual(highkey.selection, {
    Color: [],
    Tone: ['highkey'],
    'Photo Style': ['editorial'],
  });
  assert.deepEqual(lowpoly.selection, { 'Illustration Style': ['geometricillustration'] });
  assert.deepEqual(portrait.selection, { 'Photo Style': ['editorial'] });
  assert.deepEqual(glass.selection, {
    'Design Format': ['poster'],
    'Design Style': ['minimalist'],
    'Design Graphic': ['glassmorphism'],
  });
  assert.deepEqual(design.selection, {
    'Design Format': ['poster'],
    'Design Style': ['minimalist'],
  });
});

test('Flat Lighting is a shared tone and migrates saved technique choices', () => {
  const techniques = [
    ['Illustration', 'illustration', 'watercolor'],
    ['Photo', 'photo', 'flash'],
    ['Design', 'design', 'halftone'],
  ] as const;
  const cue =
    'Even, diffuse lighting with soft, faint shadows and low tonal contrast, keeping colors and shapes clearly defined.';
  for (const [technique, type, other] of techniques) {
    const category = `New ${technique} Technique`;
    const [saved] = parsePresets(
      JSON.stringify([
        {
          id: type,
          photo: type === 'photo',
          design: type === 'design',
          selection: { [category]: ['flatlighting', other], Tone: ['highkey'] },
          fields: {},
        },
      ]),
      catalog,
    );
    assert.deepEqual(saved.selection[category], [other]);
    assert.deepEqual(saved.selection.Tone, ['flatlighting']);
    for (const prompt of [
      makeMockupPrompt(catalog, saved.selection, saved.fields, type),
      makeImagePrompt(catalog, saved.selection, saved.fields, type),
    ]) {
      assert.ok(prompt.split('\n').includes(`Tone: Flat Lighting — ${cue}`));
      assert.doesNotMatch(prompt, /^Technique: Flat Lighting/m);
    }
  }
});

test('the existing Subjects composition selection works with non-person themes', () => {
  const prompt = makeMockupPrompt(
    catalog,
    { 'New Illustration Style': [], Composition: ['figures'] },
    { Subject: 'Ceramic tableware' },
    'illustration',
  );

  assert.match(prompt, /^The header shows .*Subjects$/m);
  assert.match(
    prompt,
    /All images explore the same theme: Ceramic tableware\. Each image highlights a different subject from that theme, and all share one consistent style and mood\./,
  );
});

test('saved single-image output keeps the selected look without masonry instructions', () => {
  const selection = {
    'New Illustration Style': ['editorial'],
    'New Illustration Technique': ['sandart'],
    Composition: ['figures'],
    Background: ['balanced'],
  };
  const [saved] = parsePresets(
    JSON.stringify([
      {
        id: 'single',
        photo: false,
        selection: { ...selection, __notes: { singleImage: 'true' } },
        fields: { Subject: 'Flowers', 'Subject Note': 'fresh stems', 'Background Note': 'linen' },
      },
    ]),
    catalog,
  );
  assert.equal(compactFields(saved.fields)['Image Count'], '1');
  const single = makeMockupPrompt(catalog, saved.selection, saved.fields, 'illustration');
  assert.match(single, /^Create a standalone illustration of "Flowers"\./);
  assert.ok(
    single
      .split('\n')
      .includes(
        'Technique: Glitter — Fine glitter sprinkled over selected areas, with tiny reflective particles that catch the light and create a delicate sparkle.',
      ),
  );
  assert.match(single, /^Subject Detail: fresh stems — /m);
  assert.match(single, /^Image Background: linen — /m);
  assert.doesNotMatch(single, /masonry|website|header|All images|Each image|Aspect Ratio:/i);

  const brief = makeMockupPrompt(
    catalog,
    saved.selection,
    { ...saved.fields, 'Brief Prompt': 'true' },
    'illustration',
  );
  assert.match(brief, /^Options: Editorial · Glitter · Balanced Detail · Balanced Background$/m);
  assert.match(brief, /^Subject Detail: fresh stems$/m);
  assert.doesNotMatch(brief, /masonry|fine grains/i);

  const masonry = makeMockupPrompt(
    catalog,
    saved.selection,
    { ...saved.fields, 'Image Count': '9+' },
    'illustration',
  );
  assert.match(masonry, /masonry gallery of at least 9 illustrations/);
  assert.match(masonry, /^The header shows .*Subjects$/m);
});

test('two-image output places the images side by side and retains the selected options', () => {
  const selection = {
    'New Photo Style': ['documentary'],
    Tone: ['flatlighting'],
  };
  for (const brief of ['', 'true']) {
    const prompt = makeMockupPrompt(
      catalog,
      selection,
      { 'Image Count': '2', 'Brief Prompt': brief, Subject: 'Street vendors' },
      'photo',
    );
    assert.match(prompt, /^Create exactly two photographs .* side by side in two equal panels/);
    assert.match(prompt, /Candid Lifestyle.*Flat Lighting/);
    assert.match(prompt, /Street vendors/);
    assert.doesNotMatch(prompt, /masonry|website|header/i);
  }
});

test('masonry output requests the saved count in both prompt modes', () => {
  for (const count of ['4', '6', '8', '9+']) {
    const [saved] = parsePresets(
      JSON.stringify([
        { id: 'count', photo: true, selection: { __notes: { imageCount: count } }, fields: {} },
      ]),
      catalog,
    );
    for (const brief of ['', 'true']) {
      const prompt = makeMockupPrompt(
        catalog,
        saved.selection,
        { ...saved.fields, 'Brief Prompt': brief },
        'photo',
      );
      assert.ok(
        prompt.includes(
          `masonry gallery of ${count === '9+' ? 'at least 9' : `exactly ${count}`} photographs`,
        ),
      );
    }
  }
});

test('brief mockups keep option names and user text while omitting Cue and default guidance', () => {
  const selection = {
    'New Illustration Style': ['editorial'],
    'New Illustration Technique': ['coloredpencil'],
    'New Palette': ['grayscale'],
    Composition: ['figures'],
  };
  const fields = { Subject: 'Flowers', 'Subject Note': 'fresh stems', 'No Background': 'true' };
  const [saved] = parsePresets(
    JSON.stringify([
      {
        id: 'brief',
        photo: false,
        selection: { ...selection, __notes: { briefPrompt: 'true' } },
        fields,
      },
    ]),
    catalog,
  );
  assert.equal(saved.fields['Brief Prompt'], 'true');
  const prompt = makeMockupPrompt(catalog, saved.selection, saved.fields, 'illustration');

  assert.match(prompt, /header: Editorial · Colored Pencil · Balanced Detail · Subjects/);
  assert.match(prompt, /^Palette: Grayscale$/m);
  assert.match(prompt, /^Subject Detail: fresh stems$/m);
  assert.match(prompt, /^All images explore the same theme: Flowers\.$/m);
  assert.doesNotMatch(
    prompt,
    /burnish|Editorial illustration aesthetic|When people appear|Image Background:|Color Priority:/,
  );
  const image = makeImagePrompt(
    catalog,
    saved.selection,
    { ...saved.fields, 'Aspect Ratio': '3:4' },
    'illustration',
  );
  assert.match(image, /^Options: Editorial · Colored Pencil · Grayscale$/m);
  assert.match(image, /^Subject Detail: fresh stems$/m);
  assert.match(image, /^Aspect Ratio: 3:4$/m);
  assert.doesNotMatch(image, /burnish|Subjects|Image Background:|Color Priority:/);
  assert.match(makeMockupPrompt(catalog, selection, fields, 'illustration'), /burnish/);
});

test('NEW illustration mockups ask for depth and rich color even without a technique', () => {
  const guidance =
    /Create depth through overlapping forms.*In colored areas, build up rich, full color/;
  assert.match(
    makeMockupPrompt(catalog, { 'New Illustration Style': [] }, {}, 'illustration'),
    guidance,
  );
  assert.doesNotMatch(makeMockupPrompt(catalog, {}, {}, 'illustration'), guidance);
  assert.doesNotMatch(makeMockupPrompt(catalog, { 'New Photo Style': [] }, {}, 'photo'), guidance);
  assert.doesNotMatch(
    makeMockupPrompt(catalog, { 'New Design Style': [] }, {}, 'design'),
    guidance,
  );
});

test('NEW illustration and photo mockups ask for distinct people and varied expressions after subject detail', () => {
  const illustration = { 'New Illustration Style': [] };
  const photo = { 'New Photo Style': [] };
  assert.match(
    makeMockupPrompt(catalog, illustration, {}, 'illustration'),
    /^Subject Detail: .*\nWhen people appear, depict different individuals with varied facial expressions, directions of gaze, and head angles\.$/m,
  );
  assert.match(
    makeMockupPrompt(catalog, photo, {}, 'photo'),
    /^Subject Detail: .*\nWhen people appear, depict different individuals with varied facial expressions, directions of gaze, and head angles\.$/m,
  );
  assert.doesNotMatch(
    makeMockupPrompt(catalog, photo, { 'No Subject': 'true' }, 'photo'),
    /When people appear/,
  );
  assert.doesNotMatch(
    makeMockupPrompt(catalog, { 'New Design Style': [] }, {}, 'design'),
    /When people appear/,
  );
  assert.doesNotMatch(makeMockupPrompt(catalog, {}, {}, 'photo'), /When people appear/);
});

test('style, format, technique and color categories keep up to three choices through saving', () => {
  const categories = [
    'New Design Style',
    'New Design Format',
    'New Design Technique',
    'New Color Intensity',
    'New Palette',
    'New Contrast',
  ];
  let selection: Selection = {};
  for (const category of categories) {
    const choices = catalog.filter(
      (option) => option.category === category && option.id !== 'grayscale',
    );
    for (const option of choices.slice(0, 4))
      selection = toggleOption(selection, category, option.id);
    assert.deepEqual(
      selection[category],
      choices.slice(0, 3).map((option) => option.id),
    );
  }
  assert.deepEqual(
    toggleOption({ 'New Color Count': ['one'] }, 'New Color Count', 'two')['New Color Count'],
    ['two'],
  );
  selection['New Color Count'] = ['one', 'two', 'three'];
  const [saved] = parsePresets(
    JSON.stringify([{ id: 'multi', photo: false, design: true, selection, fields: {} }]),
    catalog,
  );
  for (const category of categories)
    assert.deepEqual(saved.selection[category], selection[category]);
  assert.deepEqual(saved.selection['New Color Count'], ['one']);
  const prompt = makeMockupPrompt(catalog, saved.selection, saved.fields, 'design');
  const image = makeMockupPrompt(catalog, saved.selection, { 'Image Count': '1' }, 'design');
  for (const category of categories.slice(0, 3)) {
    for (const id of selection[category]) {
      const option = catalog.find((option) => option.category === category && option.id === id);
      const cue = option?.cue?.replace(/[.]$/, '');
      assert.ok(cue && prompt.includes(cue) && image.includes(cue));
    }
  }
  // Several choices in one category share one line: labels joined by " + ", cues by "; ".
  for (const output of [prompt, image]) {
    assert.match(output, /Color Variations: .*use one of those choices per image/);
    assert.equal(output.match(/^Palette:/gm)?.length, 1);
    assert.equal(output.match(/^Color Count:/gm)?.length, 1);
    assert.equal(output.match(/^Color Intensity:/gm)?.length, 1);
    assert.equal(output.match(/^Contrast:/gm)?.length, 1);
    assert.equal(output.match(/^Format:/gm)?.length, 1);
    assert.equal(output.match(/^Technique:/gm)?.length, 1);
    assert.match(output, /^Contrast: .+ \+ .+ — .+; .+$/m);
    assert.match(output, /^Palette: [^.]+; [^.]+; [^.]+\.$/m);
  }
});

test('NEW color controls keep palette, color count, intensity and value contrast independent', () => {
  const selection = {
    'New Illustration Style': [],
    'New Color Count': ['fourplus'],
    'New Color Intensity': ['vivid'],
    'New Contrast': ['high'],
  };
  const mockup = makeMockupPrompt(catalog, selection, {}, 'illustration');
  assert.match(mockup, /Color Count: Four or More Colors — Use at least four/);
  assert.match(mockup, /Color Intensity: Vivid Colors — Use distinctly saturated hues/);
  assert.match(mockup, /Contrast: High Contrast — Set bright highlights/);
  assert.match(mockup, /Color: different colors for each image/);
  const warm = toggleOption(selection, 'New Palette', 'warm');
  const warmMockup = makeMockupPrompt(catalog, warm, {}, 'illustration');
  assert.match(warmMockup, /^Palette: warm red, orange, golden yellow, brick red, and apricot\.$/m);
  assert.doesNotMatch(warmMockup, /Color: different colors/);
  const curated = toggleOption(selection, 'New Palette', 'cherry-butter-indigo');
  const curatedMockup = makeMockupPrompt(catalog, curated, {}, 'illustration');
  assert.doesNotMatch(curatedMockup, /^The header shows .*Cherry Red/m);
  assert.doesNotMatch(curatedMockup, /Cherry Red · Butter Yellow · Aura Indigo/);
  assert.match(
    curatedMockup,
    /Palette: cherry red, butter yellow, aura indigo, dill green, and alpine oat/,
  );
  assert.match(curatedMockup, /^Color Priority: Follow the selected color settings/m);
  assert.match(
    makeImagePrompt(catalog, curated, {}, 'illustration'),
    /^Color Priority: Follow the selected color settings/m,
  );
  assert.doesNotMatch(
    makeMockupPrompt(catalog, { 'New Illustration Style': [] }, {}, 'illustration'),
    /^Color Priority:/m,
  );
  assert.match(curatedMockup, /dill green, and alpine oat/);
  assert.match(
    curatedMockup,
    /^Palette: cherry red, butter yellow, aura indigo, dill green, and alpine oat\.\nColor Count: Use at least 4 colors per image, randomly selected from the palette, with variations within each\.$/m,
  );
  const monotone = { ...curated, 'New Color Intensity': ['monotone'] };
  const monotoneMockup = makeMockupPrompt(catalog, monotone, {}, 'illustration');
  assert.match(monotoneMockup, /Color Intensity: Monotone Colors — Use one hue family per image/);
  assert.match(
    monotoneMockup,
    /Color Count: Randomly choose one hue from the palette and use at least 4 distinct tones of that hue\./,
  );
  assert.match(
    makeImagePrompt(catalog, monotone, {}, 'illustration'),
    /Color Count: Randomly choose one hue from the palette and use at least 4 distinct tones of that hue\./,
  );

  assert.match(
    makeImagePrompt(catalog, curated, {}, 'illustration'),
    /^Palette: cherry red, butter yellow, aura indigo, dill green, and alpine oat\.\nColor Count: Use at least 4 colors per image, randomly selected from the palette, with variations within each\.$/m,
  );
  const auto = { ...curated, 'New Color Count': [] };
  const autoMockup = makeMockupPrompt(catalog, auto, {}, 'illustration');
  assert.match(
    autoMockup,
    /^Palette: cherry red, butter yellow, aura indigo, dill green, and alpine oat\.$/m,
  );
  assert.doesNotMatch(autoMockup, /^Color Count:/m);
  const mixed = toggleOption(warm, 'New Palette', 'grayscale');
  assert.deepEqual(mixed['New Color Count'], ['fourplus']);
  assert.deepEqual(mixed['New Color Intensity'], ['vivid']);
  const grayscale = toggleOption(mixed, 'New Palette', 'warm');
  assert.equal(grayscale['New Color Count'], undefined);
  assert.equal(grayscale['New Color Intensity'], undefined);
  assert.match(
    makeImagePrompt(catalog, grayscale, {}, 'illustration'),
    /^Palette: black, white, and gray\.$/m,
  );
  const legacy = { 'New Illustration Style': [], Color: ['pastel'], Tone: ['lowcontrast'] };
  assert.match(makeMockupPrompt(catalog, legacy, {}, 'illustration'), /Color: Pastel/);
  assert.equal(toggleOption(legacy, 'New Contrast', 'high').Tone, undefined);
});

test('NEW Absurdist prompts use the Cue for the selected image type', () => {
  const illustration = makeMockupPrompt(
    catalog,
    { 'New Illustration Style': ['absurdist'] },
    {},
    'illustration',
  );
  const photo = makeMockupPrompt(catalog, { 'New Photo Style': ['absurdist'] }, {}, 'photo');

  assert.match(
    illustration,
    /All illustrations share one style: Absurdist — .*deadpan visual jokes/,
  );
  assert.match(photo, /All photographs share one style: Absurdist — .*deadpan staging/);
});

test('illustration and photo start with Editorial and Experimental shares the style ID', () => {
  const illustration = optionOrder['New Illustration Style'];
  const photo = optionOrder['New Photo Style'];
  assert.deepEqual(illustration.slice(0, 2), ['editorial', 'experimental']);
  assert.deepEqual(
    illustration.filter((id) => photo.includes(id)),
    photo.filter((id) => illustration.includes(id)),
  );

  for (const [type, category, cue] of [
    ['illustration', 'New Illustration Style', /mixed mark-making/],
    ['photo', 'New Photo Style', /unconventional framing/],
    ['design', 'New Design Style', /broken grids/],
  ] as const) {
    const prompt = makeMockupPrompt(catalog, { [category]: ['experimental'] }, {}, type);
    assert.match(prompt, /share one style: Experimental/);
    assert.match(prompt, cue);
  }
});

test('NEW Childlike Illustration uses the OLD Childlike Illustration Cue verbatim', () => {
  const old = catalog.find(
    (option) => option.category === 'Illustration Style' && option.id === 'childlikeillustration',
  );
  assert.ok(old?.cue);
  const prompt = makeMockupPrompt(
    catalog,
    { 'New Illustration Style': ['childlikeillustration'] },
    {},
    'illustration',
  );
  assert.ok(prompt.includes(`Childlike Illustration — ${old.cue}`));
});

test('NEW Uncanny uses a different Cue for illustration and photo', () => {
  const illustration = makeMockupPrompt(
    catalog,
    { 'New Illustration Style': ['uncanny'] },
    {},
    'illustration',
  );
  const photo = makeMockupPrompt(catalog, { 'New Photo Style': ['uncanny'] }, {}, 'photo');

  assert.match(illustration, /Uncanny — .*subtly misplaced features/);
  assert.match(photo, /Uncanny — .*rigid poses, subtly mismatched details/);
});

test('every option has a short positive Cue and curated orders list exactly the catalog IDs', () => {
  for (const option of catalog) {
    assert.ok(option.cue, option.path);
    assert.ok(option.cue.split(/\s+/).length <= cueLimit(option), option.path);
    assert.doesNotMatch(option.cue, /\b(no|not|avoid|without|never)\b/i, option.path);
  }
  for (const [category, order] of Object.entries(optionOrder))
    assert.deepEqual(
      [...order].sort(),
      catalog
        .filter((o) => o.category === category)
        .map((o) => o.id)
        .sort(),
      category,
    );
});

test('typography picks a different typeface and weight per image from the catalog pool', () => {
  const faces =
    'Sans-serif, Serif, Display, Monospace, Outline Type, Bubble Lettering, Calligraphy, Hand Lettering, Childlike Handwriting, Experimental Typography';
  const on = { 'Typography Enabled': 'true', Text: 'HELLO' };
  for (const type of ['illustration', 'photo', 'design'] as const)
    assert.ok(
      makeMockupPrompt(catalog, {}, on, type).includes(
        `\nTypography: a different typeface and lettering style for each image, picked at random from ${faces}, in a thin or bold weight\nText: HELLO\nAll images`,
      ),
    );
  const off = makeMockupPrompt(catalog, { Typography: ['serif'] }, { Text: 'HELLO' }, 'photo');
  assert.ok(!off.includes('Typography') && !off.includes('HELLO'));
  assert.ok(
    makeMockupPrompt(catalog, {}, { 'Typography Enabled': 'true' }, 'design').includes(
      '\nText: Not specified. Choose suitable wording freely to complement each image.\n',
    ),
  );
  assert.ok(
    makeImagePrompt(catalog, {}, { 'Typography Enabled': 'true' }, 'photo').includes(
      `\nTypography: one typeface and lettering style, picked at random from ${faces}, in a thin or bold weight\nText: Not specified. Choose suitable wording freely to complement the image.\n`,
    ),
  );
  // Saved typography choices are dropped; the switch and text stay.
  const [preset] = parsePresets(
    JSON.stringify([
      {
        id: '1',
        photo: true,
        selection: { Typography: ['serif'], 'Typography Weight': ['bold'] },
        fields: { 'Typography Enabled': 'true', Text: 'HI' },
      },
    ]),
    catalog,
  );
  assert.deepEqual(preset.selection, { 'Photo Style': ['editorial'] });
  assert.deepEqual(preset.fields, { Subject: '', 'Typography Enabled': 'true', Text: 'HI' });
});

test('custom names and multiline prompts survive saving and prompt generation', () => {
  const custom = {
    id: 'custom-pencil',
    category: 'Illustration Style',
    label: ' Modern 연필',
    prompt: '  Soft lines, 종이 질감\n두 번째 줄  ',
    path: '',
  };
  const lighting = {
    ...custom,
    id: 'custom-backlight',
    category: 'custom-lighting',
    groupLabel: '조명',
    label: '역광',
    description: '툴팁에만 표시되는 설명',
  };
  const [preset] = parsePresets(
    JSON.stringify([
      {
        id: 'custom-test',
        photo: false,
        selection: {
          'Illustration Style': [custom.id],
          [lighting.category]: [lighting.id],
          __customOptions: [custom, lighting],
        },
        fields: {},
      },
    ]),
    [],
  );
  const options = preset.customOptions ?? [];
  assert.deepEqual(options, [custom, lighting]);
  for (const makePrompt of [makeMockupPrompt, makeImagePrompt]) {
    const prompt = makePrompt(options, preset.selection, preset.fields, 'illustration');
    assert.ok(prompt.includes(custom.prompt));
    assert.ok(prompt.includes(`조명: ${lighting.prompt}`));
    assert.ok(!prompt.includes(lighting.description));
  }
});

test('NEW typography reserves image headlines for the Headline option', () => {
  const selection = { 'New Photo Style': ['editorial'] };
  const fields = { 'Typography Enabled': 'true' };
  const supportingOnly =
    /Text Placement: Use small supporting text only .*Omit image headlines and titles\./;

  const mockup = makeMockupPrompt(catalog, selection, fields, 'photo');
  assert.match(mockup, supportingOnly);
  assert.match(mockup, /^The header shows .*Editorial · Balanced Detail$/m);
  assert.match(mockup, /Choose suitable wording for the supporting text/);
  assert.match(
    makeImagePrompt(
      catalog,
      { ...selection, 'Text Hierarchy': ['sub'] },
      { ...fields, Text: 'Caption' },
      'photo',
    ),
    supportingOnly,
  );
  assert.doesNotMatch(
    makeMockupPrompt(catalog, { ...selection, 'Text Hierarchy': ['headline'] }, fields, 'photo'),
    supportingOnly,
  );
  assert.doesNotMatch(makeMockupPrompt(catalog, selection, {}, 'photo'), supportingOnly);
});

test('the NEW Builder splits each type into style, technique and, for designs, format', async () => {
  const { composeNewCatalog, selectionVersion, leadCategory } = await import(
    '../src/utils/promptBuilder.ts'
  );
  const { builderDefaults, newBuilderSettings } = await import('../src/utils/builderOptions.ts');
  const oldCatalog = catalog.filter((o) => !o.path.startsWith(join('reference', 'v2')));
  const newCatalog = composeNewCatalog(
    oldCatalog,
    catalog.filter((o) => o.path.startsWith(join('reference', 'v2'))),
  );
  assert.deepEqual(builderCategories(true, false, 'new'), [
    'New Photo Style',
    'New Photo Technique',
    'Composition',
    'New Color Count',
    'New Color Intensity',
    'New Palette',
    'New Contrast',
    'Color',
    'Tone',
    'Text Hierarchy',
  ]);
  // Only designs pick a format; illustrations and photos leave content to the subject.
  assert.ok(!builderCategories(false, false, 'new').includes('New Illustration Format'));
  assert.ok(builderCategories(false, true, 'new').includes('New Design Format'));
  assert.ok(!newCatalog.some((o) => /^New (Illustration|Photo) Format$/.test(o.category)));
  assert.ok(
    newCatalog.some((o) => o.category === 'New Illustration Style' && o.id === 'editorial'),
  );
  // OLD styles stay out, Tone Faded became a photo technique and Isometric an illustration technique.
  assert.ok(!newCatalog.some((o) => o.category === 'Illustration Style'));
  assert.ok(!newCatalog.some((o) => o.category === 'Tone' && o.id === 'faded'));
  assert.ok(
    newCatalog.some((o) => o.category === 'New Illustration Technique' && o.id === 'isometric'),
  );
  assert.ok(!newCatalog.some((o) => o.category === 'Depth'));
  // Composition replaces Depth and stays optional.
  const defaults = builderDefaults('illustration', newCatalog, 'new');
  // NEW styles are optional: the empty style keeps the draft marked as NEW.
  // The subject and background both start at the middle level.
  assert.deepEqual(defaults, {
    'New Illustration Style': [],
    Depiction: ['balanced'],
    Background: ['balanced'],
  });
  assert.match(
    makeMockupPrompt(newCatalog, { 'New Illustration Style': [] }, {}, 'illustration'),
    /^Subject Detail: balanced subject detail/m,
  );
  const styled = toggleOption(defaults, 'New Illustration Style', 'anime');
  assert.deepEqual(styled['New Illustration Style'], ['anime']);
  const unstyled = toggleOption(styled, 'New Illustration Style', 'anime');
  assert.deepEqual(unstyled['New Illustration Style'], []);
  assert.equal(selectionVersion(unstyled), 'new');
  assert.match(
    makeMockupPrompt(newCatalog, unstyled, {}, 'illustration'),
    /^All illustrations share one consistent style\.$/m,
  );
  // The NEW Builder keeps one background level; the OLD one still clears it.
  assert.deepEqual(toggleOption(defaults, 'Background', 'balanced').Background, ['balanced']);
  assert.deepEqual(
    toggleOption({ Background: ['balanced'] }, 'Background', 'balanced').Background,
    [],
  );
  assert.equal(selectionVersion(defaults), 'new');
  assert.equal(selectionVersion({ 'Illustration Style': ['popart'] }), 'old');
  assert.equal(leadCategory(false, true, 'new'), 'New Design Style');
  const text = makeMockupPrompt(
    newCatalog,
    {
      'New Photo Style': ['cinematic'],
      'New Photo Technique': ['toycamera'],
      Tone: ['moody'],
      Depiction: ['simple'],
      Background: ['verysimple'],
      Composition: ['mix'],
    },
    { Subject: 'rainy city' },
    'photo',
  );
  assert.match(
    text,
    /^The header shows the style and options as text: Cinematic · Toy Camera · Moody · Simple Detail · Minimal Background · Mixed Views$/m,
  );
  // A chosen composition replaces how each image varies across the theme.
  assert.match(
    text,
    /^All images explore the same theme: rainy city\. Each image shows a different part of that theme, from close details to symbolic objects to wider views, and all share one consistent style and mood\.$/m,
  );
  const toggledSelection = {
    'New Photo Style': ['cinematic'],
    Composition: ['mix'],
    Background: ['balanced'],
  };
  const notes = { Subject: 'rainy city', 'Subject Note': 'a cat', 'Background Note': 'a wall' };
  const noSubject = makeMockupPrompt(
    newCatalog,
    toggledSelection,
    { ...notes, 'No Subject': 'true' },
    'photo',
  );
  assert.doesNotMatch(
    noSubject,
    /No Subject|^Subject:|Subject Detail:|When people appear|a cat|Mixed Views|abstract way/m,
  );
  assert.match(noSubject, /^Image Background: a wall/m);
  assert.match(noSubject, /same theme: rainy city\. Each image takes a different angle/);

  const noBackground = makeMockupPrompt(
    newCatalog,
    toggledSelection,
    { ...notes, 'No Background': 'true' },
    'photo',
  );
  assert.doesNotMatch(
    noBackground,
    /Plain Background|Balanced Background|Image Background:|a wall/,
  );
  assert.match(noBackground, /^Subject Detail: a cat/m);
  assert.match(noBackground, /Mixed Views/);

  const standalone = makeImagePrompt(
    newCatalog,
    toggledSelection,
    { ...notes, 'No Subject': 'true', 'No Background': 'true' },
    'photo',
  );
  assert.match(standalone, /^Create a standalone photograph of "rainy city"/);
  assert.doesNotMatch(standalone, /^Subject:|Image Background:/m);
  // Text Hierarchy joins the typography lines only while the switch is on.
  const typed = (on: string) =>
    makeMockupPrompt(
      newCatalog,
      { 'New Photo Style': ['cinematic'], 'Text Hierarchy': ['sub', 'headline'] },
      { 'Typography Enabled': on },
      'photo',
    );
  assert.match(
    typed('true'),
    /^Typography: .+\nText Hierarchy: One large headline; One or two short supporting text lines\nText: /m,
  );
  assert.match(typed('true'), / · Headline · Subtext 1–2$/m);
  // Text Hierarchy takes several choices; choosing one again removes only it.
  const multi = toggleOption(
    toggleOption({}, 'Text Hierarchy', 'headline'),
    'Text Hierarchy',
    'sub',
  );
  assert.deepEqual(multi['Text Hierarchy'], ['headline', 'sub']);
  assert.deepEqual(toggleOption(multi, 'Text Hierarchy', 'headline')['Text Hierarchy'], ['sub']);
  assert.ok(!typed('').includes('Headline'));
  // NEW Builder settings list its own categories, and custom options print their prompt inline.
  const { settingsCategories, readCustomOptions } = await import('../src/utils/builderOptions.ts');
  assert.deepEqual(settingsCategories('photo'), [
    'Depiction',
    'Background',
    'Composition',
    'New Photo Style',
    'New Photo Technique',
    'New Color Count',
    'New Color Intensity',
    'New Palette',
    'New Contrast',
    'Tone',
    'Text Hierarchy',
  ]);
  const customs = [
    ['New Photo Technique', 'Diptych', 'two side-by-side frames'],
    ['Composition', 'Bird View', 'Each image looks down on that theme from high above'],
    ['Text Hierarchy', 'Caption', 'a tiny caption'],
  ].map(([category, label, prompt]) => ({
    id: `custom-${label}`,
    category,
    label,
    prompt,
    description: label,
    path: '',
  }));
  assert.equal(readCustomOptions(customs).length, 3);
  const customText = makeMockupPrompt(
    [...newCatalog, ...customs],
    {
      'New Photo Style': ['cinematic'],
      'New Photo Technique': ['custom-Diptych'],
      Composition: ['custom-Bird View'],
      'Text Hierarchy': ['custom-Caption', 'headline'],
    },
    { 'Typography Enabled': 'true' },
    'photo',
  );
  assert.match(customText, /^Technique: Diptych — two side-by-side frames$/m);
  assert.match(
    customText,
    /Each image looks down on that theme from high above, and all share one consistent style/,
  );
  assert.match(customText, /^Text Hierarchy: One large headline; a tiny caption$/m);
  assert.equal(customText.match(/from high above/g)?.length, 1);
  assert.match(
    text,
    /^All photographs share one style: Cinematic — Cinematic aesthetic, movie still look/m,
  );
  assert.ok(!/^Format:/m.test(text));
  assert.match(text, /^Technique: Toy Camera — Toy camera photo/m);
  assert.match(text, /^Mood: editorial and artistic, refined art-magazine feel$/m);
  assert.match(text, /^Tone: Moody$/m);
  const image = makeImagePrompt(
    newCatalog,
    { 'New Design Style': ['swiss'], 'New Design Technique': ['halftone'] },
    {},
    'design',
  );
  assert.match(image, /^Style: Swiss — Swiss International Style aesthetic/m);
  assert.match(image, /^Technique: Halftone — Halftone dot screens, printed-comic texture/m);
  // OLD settings opened in the NEW Builder keep shared choices and take NEW defaults.
  const opened = newBuilderSettings(
    {
      photo: false,
      selection: {
        'Illustration Style': ['popart'],
        Color: ['pastel'],
        Tone: ['faded'],
        Depiction: ['complex'],
      },
      customOptions: [],
    },
    newCatalog,
  );
  assert.deepEqual(opened.selection, {
    'New Illustration Style': [],
    Depiction: ['complex'],
    Background: ['balanced'],
    Color: ['pastel'],
  });
  assert.equal(opened.customOptions, undefined);
  // NEW saves survive parsing with their own categories.
  const [saved] = parsePresets(
    JSON.stringify([
      {
        id: 'n',
        photo: false,
        design: true,
        selection: { 'New Design Format': ['bookcover'], 'New Design Style': ['bauhaus'] },
        fields: {},
      },
    ]),
    catalog,
  );
  assert.deepEqual(saved.selection, {
    'New Design Format': ['bookcover'],
    'New Design Style': ['bauhaus'],
    Background: ['balanced'],
  });
  // Removed NEW options open as the options that absorbed them.
  const [moved, emptyStyle] = parsePresets(
    JSON.stringify([
      {
        id: 'm',
        photo: false,
        design: true,
        selection: { 'New Design Format': ['infographic'], 'New Design Style': ['futurism'] },
        fields: {},
      },
      {
        id: 'b',
        photo: false,
        selection: {
          'New Illustration Style': ['kawaii'],
          'New Illustration Technique': ['crayon'],
        },
        fields: {},
      },
    ]),
    catalog,
  );
  assert.deepEqual(moved.selection['New Design Format'], ['magazine']);
  assert.deepEqual(moved.selection['New Design Style'], ['y2k']);
  assert.deepEqual(emptyStyle.selection['New Illustration Style'], ['cozy']);
  assert.deepEqual(emptyStyle.selection['New Illustration Technique'], ['oilpastel']);
  // Illustration and photo formats are gone; the editorial format fills an empty style.
  const [editorial, kept, photo] = parsePresets(
    JSON.stringify([
      {
        id: 'e',
        photo: false,
        selection: { 'New Illustration Format': ['editorial'] },
        fields: {},
      },
      {
        id: 'k',
        photo: false,
        selection: {
          'New Illustration Format': ['editorial'],
          'New Illustration Style': ['anime'],
        },
        fields: {},
      },
      {
        id: 'p',
        photo: true,
        selection: { 'New Photo Format': ['food'], 'New Photo Style': ['cinematic'] },
        fields: {},
      },
    ]),
    catalog,
  );
  assert.deepEqual(editorial.selection['New Illustration Style'], ['editorial']);
  assert.ok(!('New Illustration Format' in editorial.selection));
  assert.deepEqual(kept.selection['New Illustration Style'], ['anime']);
  assert.ok(!('New Photo Format' in photo.selection));
  assert.deepEqual(photo.selection['New Photo Style'], ['cinematic']);
  // Distance folds into Composition and Background Depth is dropped.
  const [near, far, middle] = parsePresets(
    JSON.stringify(
      [['extremecloseup'], ['wide'], ['medium']].map((distance, index) => ({
        id: `d${index}`,
        photo: false,
        selection: {
          'New Illustration Style': [],
          Distance: distance,
          'Background Depth': ['deep'],
        },
        fields: {},
      })),
    ),
    catalog,
  );
  assert.deepEqual(near.selection.Composition, ['closeup']);
  assert.deepEqual(far.selection.Composition, ['wide']);
  assert.ok(!middle.selection.Composition?.length);
  for (const preset of [near, far, middle]) {
    assert.ok(!('Distance' in preset.selection));
    assert.ok(!('Background Depth' in preset.selection));
  }
});

test('switching Builder types carries compatible choices and preserves type-specific choices', async () => {
  const { carryBuilderSelection } = await import('../src/utils/builderOptions.ts');
  const source = {
    'New Illustration Style': ['editorial'],
    'New Illustration Technique': ['watercolor'],
    'New Palette': ['cobalt-orange-ivory'],
  };
  const target = {
    'New Photo Style': ['surreal'],
    'New Photo Technique': ['analog'],
    'New Contrast': ['high'],
  };
  const catalog = [...Object.entries(source), ...Object.entries(target)].flatMap(
    ([category, ids]) => ids.map((id) => ({ category, id, label: id, prompt: id })),
  );
  catalog.push({ category: 'New Photo Style', id: 'editorial', label: 'Editorial', prompt: '' });

  const next = carryBuilderSelection(source, target, 'illustration', 'photo', catalog);
  assert.deepEqual(next['New Photo Style'], ['editorial']);
  assert.deepEqual(next['New Photo Technique'], ['analog']);
  assert.deepEqual(next['New Palette'], ['cobalt-orange-ivory']);
  assert.deepEqual(next['New Contrast'], []);
  assert.deepEqual(target['New Photo Style'], ['surreal']);
});
