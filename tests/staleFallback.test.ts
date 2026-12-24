import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadWithFallback } from '../src/libs/staleFallback.ts';

function memoryCache() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: <T>(key: string) => (store.get(key) as T) ?? null,
    set: (key: string, value: unknown) => void store.set(key, value),
  };
}

const fail = async (): Promise<string[]> => {
  throw new Error('down');
};

test('returns and remembers a successful load', async () => {
  const cache = memoryCache();

  assert.deepEqual(await loadWithFallback(cache, 'k', async () => ['a']), ['a']);
  assert.deepEqual(await loadWithFallback(cache, 'k', fail), ['a']);
});

test('serves the last good copy after the fresh entry expires', async (t) => {
  t.mock.method(console, 'error', () => {});
  const cache = memoryCache();
  await loadWithFallback(cache, 'k', async () => ['a']);
  cache.store.delete('k');

  assert.deepEqual(await loadWithFallback(cache, 'k', fail), ['a']);
});

test('backs off after a failure instead of loading again', async (t) => {
  t.mock.method(console, 'error', () => {});
  const cache = memoryCache();

  assert.deepEqual(await loadWithFallback(cache, 'k', fail), []);
  assert.deepEqual(await loadWithFallback(cache, 'k', async () => ['a']), []);
});
