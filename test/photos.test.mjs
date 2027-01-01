import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { photo, photoKey } from '../api/src/photos.js';

const list = JSON.parse(readFileSync(new URL('../src/data/photos.json', import.meta.url)));

test('only the two folders and hashed names are served', () => {
  assert.equal(photoKey('/photos/web/0af1765b2d4a.webp'), 'web/0af1765b2d4a.webp');
  for (const p of ['/photos/names.private.json', '/photos/web/../photos.json', '/photos/web/IMG_20260110.webp', '/photos/other/0af1765b2d4a.webp', '/photos/']) assert.equal(photoKey(p), null);
});

test('missing photos 404 and writes are refused', async () => {
  const env = { PHOTOS: { get: async () => null } };
  const u = 'https://x.dev/photos/web/0af1765b2d4a.webp';
  assert.equal((await photo(new Request(u), env, {})).status, 404);
  assert.equal((await photo(new Request(u, { method: 'PUT', body: 'x' }), env, {})).status, 405);
});

test('the public list gives away no file names or exact dates', () => {
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  for (const p of list) {
    assert.deepEqual(Object.keys(p).sort(), ['h', 'id', 'month', 'w']);
    assert.match(p.id, /^[0-9a-f]{12}$/);
    assert.match(p.month, /^20\d\d-\d\d$/);
  }
});
