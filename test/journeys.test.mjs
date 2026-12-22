// page loads grouped into each visitor's visits
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journeys, find, lasted } from '../src/scripts/admin/journeys.ts';

const hit = (visitor, time, path, ref = null) => ({ visitor, at: `2026-12-22T${time}Z`, path, ref, country: 'GB' });
// newest first, like the worker
const hits = [
  hit('bbb', '12:00:00', '/blog/'),
  hit('aaa', '11:00:00', '/cv/'),
  hit('aaa', '10:05:00', '/projects/'),
  hit('bbb', '10:01:00', '/'),
  hit('aaa', '10:00:40', '/'),
  hit('aaa', '10:00:00', '/', 'google.com'),
];

test('loads become visits, in order, with time on each page', () => {
  const [b, a] = journeys(hits);
  assert.deepEqual([b.id, a.id], ['bbb', 'aaa']);
  assert.equal(a.visits.length, 2, 'an hour quiet starts a new visit');
  assert.deepEqual(a.visits[0].steps.map((s) => s.path), ['/cv/']);
  const first = a.visits[1];
  assert.equal(first.ref, 'google.com');
  assert.deepEqual(first.steps.map((s) => [s.path, s.times, s.stay]), [['/', 2, 300], ['/projects/', 1, null]]);
  assert.equal(a.loads, 4);
});

test('exactly half an hour is still the same visit', () => {
  assert.equal(journeys([hit('a', '10:30:00', '/b/'), hit('a', '10:00:00', '/')])[0].visits.length, 1);
  assert.equal(journeys([hit('a', '10:30:01', '/b/'), hit('a', '10:00:00', '/')])[0].visits.length, 2);
});

test('find by hash, page, referrer, or only those who moved', () => {
  const all = journeys(hits);
  const ids = (q, m = false) => find(all, q, m).map((v) => v.id);
  assert.deepEqual(ids('bb'), ['bbb']);
  assert.deepEqual(ids('google'), ['aaa']);
  assert.deepEqual(ids('/blog'), ['bbb']);
  assert.deepEqual(ids('', true), ['aaa']);
  assert.deepEqual(journeys([]), []);
});

test('times read short', () => {
  assert.deepEqual([5, 60, 95, 1500, 3700].map(lasted), ['5s', '1m', '1m 35s', '25m', '1h 1m']);
});
