import test from 'node:test';
import assert from 'node:assert/strict';
import { readViewState, writeViewState } from '../src/utils/urlState.ts';

test('View state round-trips through the address and keeps foreign parameters', () => {
  const state = {
    view: 'prompts' as const,
    image: 'abc',
    zoom: true,
    builder: true,
    panel: false,
    filters: { Type: ['photo', 'design'], 'Illustration Style': ['childlike'] },
    query: 'red cat',
    sort: 'newest' as const,
    favoriteSort: 'oldest' as const,
    large: true,
  };
  const search = writeViewState(state, '?code=xyz&view=favorites');
  assert.ok(search.includes('code=xyz'));
  assert.deepEqual(readViewState(search), state);
});

test('Default view state leaves the address empty and unknown values fall back', () => {
  const defaults = readViewState('');
  assert.equal(writeViewState(defaults, ''), '');
  assert.deepEqual(readViewState('?view=other&sort=name&zoom=1&panel=maybe&f.Color='), defaults);
});
