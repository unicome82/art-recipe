import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterMetadata,
  filterCategories,
  matchesFilters,
  normalizeRatio,
  toggleFilter,
  retainFilters,
  activeFilters,
  pendingBuilderFilters,
} from '../src/utils/filters.ts';

test('selecting all options removes only that category constraint, including missing metadata', () => {
  const catalog = [
    { category: 'New Color Intensity', id: 'muted' },
    { category: 'New Color Intensity', id: 'vivid' },
    { category: 'New Illustration Style', id: 'naivefolk' },
    { category: 'New Illustration Style', id: 'bauhaus' },
  ];
  const effective = activeFilters(
    { 'New Color Intensity': ['muted', 'vivid'], 'New Illustration Style': ['naivefolk'] },
    catalog,
  );
  assert.deepEqual(effective, { 'New Illustration Style': ['naivefolk'] });
  assert.equal(matchesFilters({ 'New Illustration Style': ['naivefolk'] }, effective), true);
  assert.equal(matchesFilters({ 'New Illustration Style': ['bauhaus'] }, effective), false);
  assert.deepEqual(activeFilters({ 'New Color Intensity': [] }, catalog), {});
});

test('filters have no selection limit and builder handoff retains every unresolved candidate', () => {
  let filters = {};
  for (const id of ['a', 'b', 'c', 'd', 'e'])
    filters = toggleFilter(filters, 'New Color Intensity', id);
  assert.deepEqual(pendingBuilderFilters(filters, false, false, 'new'), {
    'New Color Intensity': ['a', 'b', 'c', 'd', 'e'],
  });
  assert.deepEqual(
    pendingBuilderFilters({ 'New Color Intensity': ['a', 'b', 'c'] }, false, false, 'new'),
    {},
  );
  // Texture and ratio are gallery-only filters and never reach the mockup Builder.
  assert.deepEqual(
    pendingBuilderFilters({ Texture: ['a', 'b'], 'Aspect Ratio': ['1:1', '4:5'] }, false),
    {},
  );
  const singles = { Tone: ['calm', 'soft'] };
  assert.deepEqual(pendingBuilderFilters(singles, false), singles);
  assert.deepEqual(pendingBuilderFilters({ Outline: ['coloronly', 'outlineonly'] }, false), {});
});

test('no type shows every style; chosen types show only their own styles', () => {
  const all = filterCategories({});
  for (const category of [
    'New Illustration Style',
    'New Photo Style',
    'New Design Format',
    'New Design Style',
  ])
    assert.ok(all.includes(category), category);
  const photoDesign = filterCategories({ Type: ['photo', 'design'] });
  assert.ok(photoDesign.includes('New Photo Style') && photoDesign.includes('New Design Style'));
  assert.ok(
    !photoDesign.includes('New Illustration Style') &&
      !photoDesign.includes('Outline Illustration'),
  );
  assert.deepEqual(filterCategories({ Type: ['photo'] }), [
    'Type',
    'New Photo Style',
    'New Photo Technique',
    'New Color Count',
    'New Color Intensity',
    'New Palette',
    'New Contrast',
    'Tone',
    'Texture',
  ]);
});

test('changing type preserves shared selections and drops incompatible filters without mutation', () => {
  const filters = {
    'New Illustration Style': ['naivefolk'],
    'New Color Intensity': ['muted'],
  };
  const expected = { Type: ['photo'], 'New Color Intensity': ['muted'] };
  // Aspect ratio is no longer a filter, so a stored ratio filter is dropped.
  assert.deepEqual(retainFilters({ 'New Color Intensity': ['muted'], 'Aspect Ratio': ['4:5'] }), {
    'New Color Intensity': ['muted'],
  });
  assert.deepEqual(retainFilters({ ...filters, Type: ['photo'] }), expected);
  assert.deepEqual(retainFilters(filters), filters);
  assert.deepEqual(filters['New Illustration Style'], ['naivefolk']);
});

test('styles of different types are alternatives; a style choice shows only that style', () => {
  const pop = filterMetadata({ 'New Illustration Style': ['popart'] }, false);
  const portrait = filterMetadata({ 'New Photo Style': ['editorial'] }, true);
  const onlyPop = { 'New Illustration Style': ['popart'] };
  assert.equal(matchesFilters(pop, onlyPop), true);
  assert.equal(matchesFilters(portrait, onlyPop), false);
  const either = { 'New Illustration Style': ['popart'], 'New Photo Style': ['editorial'] };
  assert.equal(matchesFilters(pop, either), true);
  assert.equal(matchesFilters(portrait, either), true);
  const poster = filterMetadata(
    { 'New Design Format': ['poster'], 'New Design Style': ['swiss'] },
    false,
    true,
  );
  assert.equal(
    matchesFilters(poster, { 'New Design Format': ['poster'], 'New Design Style': ['swiss'] }),
    true,
  );
  assert.equal(
    matchesFilters(poster, { 'New Design Format': ['poster'], 'New Design Style': ['retro'] }),
    false,
  );
});

test('empty filters include records even when they have no option metadata', () => {
  assert.equal(matchesFilters({}, {}), true);
  assert.equal(matchesFilters({}, { 'New Color Intensity': [] }), true);
});

test('filters combine alternatives within categories and require every selected category', () => {
  const filters = {
    'New Illustration Style': ['bauhaus', 'naivefolk'],
    'New Color Intensity': ['muted'],
  };
  assert.equal(
    matchesFilters(
      { 'New Illustration Style': ['naivefolk'], 'New Color Intensity': ['muted'] },
      filters,
    ),
    true,
  );
  assert.equal(
    matchesFilters(
      { 'New Illustration Style': ['bauhaus'], 'New Color Intensity': ['vivid'] },
      filters,
    ),
    false,
  );
  assert.equal(matchesFilters({ 'New Illustration Style': ['bauhaus'] }, filters), false);
  assert.equal(
    matchesFilters(
      { 'New Illustration Style': ['midcentury'], 'New Color Intensity': ['muted'] },
      filters,
    ),
    false,
  );
});

test('removing the last filter restores all records without mutating prior state', () => {
  const filters = { Technique: ['risograph'] };
  const cleared = toggleFilter(filters, 'Technique', 'risograph');
  assert.equal(matchesFilters({}, cleared), true);
  assert.deepEqual(filters, { Technique: ['risograph'] });
});

test('image sizes show as the closest Builder aspect ratio', () => {
  assert.equal(normalizeRatio('1200:1500'), '4:5');
  assert.equal(normalizeRatio('1:1'), '1:1');
  assert.equal(normalizeRatio('1200:709'), '16:9');
  assert.equal(normalizeRatio('1122:1402'), '4:5');
  assert.equal(normalizeRatio('1200:914'), '4:3');
  assert.equal(normalizeRatio('invalid'), 'invalid');
});

test('image types are multi-select filter buttons; one type unlocks its own options', async () => {
  const { filterTypeOf } = await import('../src/utils/filters.ts');
  assert.equal(filterTypeOf({}), 'all');
  assert.equal(filterTypeOf({ Type: ['photo'] }), 'photo');
  assert.equal(filterTypeOf({ Type: ['photo', 'design'] }), 'all');
  assert.equal(filterCategories({})[0], 'Type');
  const both = { Type: ['illustration', 'photo'] };
  assert.equal(matchesFilters(filterMetadata({}, true), both), true);
  assert.equal(matchesFilters(filterMetadata({}, false, true), both), false);
});

test('restored filters discard legacy styles and detail categories while retaining current options', () => {
  assert.deepEqual(
    retainFilters({
      Type: ['photo'],
      Depiction: ['simple'],
      Background: ['balanced'],
      'Photo Style': ['fashion'],
      'New Photo Style': ['fashion'],
      'New Color Intensity': ['vivid'],
    }),
    { Type: ['photo'], 'New Color Intensity': ['vivid'], 'New Photo Style': ['fashion'] },
  );
});
