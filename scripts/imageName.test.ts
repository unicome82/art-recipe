import test from 'node:test';
import assert from 'node:assert/strict';
import { automaticFilenamePrefix, filenamePrefix, imageName } from '../src/utils/imageName.ts';
test('Image names preserve exact filenames instead of translating labels or adding sequence numbers', () => {
  assert.equal(
    imageName({ fileName: 'Summer.Flowers-01.PNG', label: 'Botanical Illustration', index: 3 }),
    'Summer.Flowers-01.PNG',
  );
  assert.equal(imageName({ label: 'Naive Folk Art', index: 0 }), 'Naive Folk Art 01');
  assert.equal(imageName({ label: 'Untitled' }), 'Untitled');
});

test('Automatic filename prefixes are stable per account and contain only letters', () => {
  const first = automaticFilenamePrefix('account-one');
  assert.match(first, /^[a-z]{7}$/);
  assert.equal(automaticFilenamePrefix('account-one'), first);
  assert.notEqual(automaticFilenamePrefix('account-two'), first);
});

test('Custom filename prefixes accept 3 to 8 valid characters', () => {
  assert.equal(filenamePrefix('ab'), '');
  assert.equal(filenamePrefix('abc'), 'abc');
  assert.equal(filenamePrefix('ab-c_d12'), 'ab-c_d12');
  assert.equal(filenamePrefix('abcdefghi'), '');
  assert.equal(filenamePrefix(''), '');
  assert.equal(filenamePrefix('_ab'), '');
});
