import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import cueKo from '../src/locales/cueKo.ts';

// Options the NEW Builder shows: its own folder plus the shared detail, background and tone levels.
function keysAt(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return keysAt(path);
    if (entry.name !== 'prompt.md') return [];
    const text = readFileSync(path, 'utf8');
    const id = text.match(/\*\*Style ID:\*\* `([^`]+)`/)![1];
    const category = text.match(/\*\*Category:\*\* (.+)/)![1].trim();
    return [`${category}:${id}`];
  });
}

test('every NEW Builder Cue has exactly one Korean reading in the Cue guide', () => {
  const keys = [
    ...keysAt('reference/v2'),
    ...['depiction', 'background', 'tone'].flatMap((folder) =>
      keysAt(`reference/options/${folder}`),
    ),
  ].filter((key) => key !== 'Tone:faded');
  assert.deepEqual(Object.keys(cueKo).sort(), keys.sort());
  for (const key of keys) assert.ok(cueKo[key].trim(), key);
});
