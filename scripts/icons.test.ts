import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Icon font request lists exactly the sorted IconName union', () => {
  const icon = readFileSync('src/components/Icon.tsx', 'utf8');
  const union = icon.match(/export type IconName =([^;]+);/)?.[1] ?? '';
  const names = [...union.matchAll(/'([a-z0-9_]+)'/g)].map((match) => match[1]).sort();
  const html = readFileSync('index.html', 'utf8');
  const requested = html.match(/icon_names=([a-z0-9_,]+)/)?.[1].split(',') ?? [];
  assert.ok(names.length > 0);
  assert.deepEqual(requested, names);
});

test('Icon font axes cover the weight classes used by Icon', () => {
  const html = readFileSync('index.html', 'utf8');
  const axes = html.match(/Material\+Symbols\+Outlined:opsz,wght,FILL@([^&]+)/)?.[1] ?? '';
  const [, weight] = axes.split(',');
  const [min, max] = weight.split('..').map(Number);
  for (const used of [200, 300, 400]) assert.ok(used >= min && used <= max, `wght ${used}`);
});
