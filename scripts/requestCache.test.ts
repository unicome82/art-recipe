import assert from 'node:assert/strict';
import test from 'node:test';
import { requestCache } from '../src/utils/requestCache.ts';

test('reuses a request by key until it is too old', async () => {
  let time = 0;
  let calls = 0;
  const cache = requestCache(100, 10, () => time);
  const load = async () => ++calls;
  assert.equal(await cache.get('a', load), 1);
  assert.equal(await cache.get('a', load), 1);
  assert.equal(await cache.get('b', load), 2);
  time = 100;
  assert.equal(await cache.get('a', load), 3);
  cache.clear();
  assert.equal(await cache.get('a', load), 4);
});

test('shares a request in flight and forgets failures', async () => {
  let calls = 0;
  const cache = requestCache(1000, 10);
  const failing = () => {
    calls++;
    return Promise.reject(new Error('offline'));
  };
  const first = cache.get('a', failing);
  const second = cache.get('a', failing);
  assert.equal(first, second);
  await assert.rejects(first);
  await assert.rejects(cache.get('a', failing));
  assert.equal(calls, 2);
});

test('drops the oldest keys beyond the limit', async () => {
  let calls = 0;
  const cache = requestCache(1000, 2);
  const load = async () => ++calls;
  await cache.get('a', load);
  await cache.get('b', load);
  await cache.get('c', load);
  assert.equal(await cache.get('b', load), 2);
  assert.equal(await cache.get('a', load), 4);
});
