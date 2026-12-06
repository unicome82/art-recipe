import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { styleCategories } from '../src/utils/filters.ts';

const sql = readFileSync(
  new URL('../supabase/migrations/202612010002_public_gallery_paging.sql', import.meta.url),
  'utf8',
);

const currentFiltersSql = readFileSync(
  new URL('../supabase/migrations/202612060004_current_gallery_filters.sql', import.meta.url),
  'utf8',
);

test('server filter matching uses the same style categories per image type', () => {
  const block = currentFiltersSql.slice(
    currentFiltersSql.indexOf('styles(type, category) as ('),
    currentFiltersSql.indexOf('), checked as'),
  );
  const pairs = [...block.matchAll(/\('(\w+)', '([^']+)'\)/g)].map(([, type, category]) => [
    type,
    category,
  ]);
  const expected = Object.entries(styleCategories).flatMap(([type, categories]) =>
    categories.map((category) => [type, category]),
  );
  assert.deepEqual(
    pairs.filter(([, category]) => category.startsWith('New ')).sort(),
    expected.sort(),
  );
});

test('server paging accepts only the gallery sort orders', () => {
  assert.match(sql, /sort not in \('random', 'newest', 'oldest'\)/);
});
