// what the live cursors let through (api/src/live.js): positions, nothing else
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve: (s, c, next) => (s === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject {}', shortCircuit: true } : next(s, c)),
});
const { parse } = await import('../api/src/live.js');
const j = JSON.stringify;

test('positions pass, and only the positions', () => {
  assert.deepEqual(parse(j({ p: [[1, 2, 3]], name: 'x' })), { p: [[1, 2, 3]] });
  assert.deepEqual(parse(j({ t: [0, 1000, 0] })), { t: [0, 1000, 0] });
});
test('anything else is refused', () => {
  for (const m of [null, 1, {}, { p: [] }, { p: [['a', 1, 1]] }, { p: [[1, 1]] }, { p: [[1, 1001, 1]] }, { p: [[1, -1, 1]] }, { p: [[1, 0.5, 1]] }, { p: Array(11).fill([1, 1, 1]) }, { t: '<b>' }])
    assert.equal(parse(j(m)), null, j(m));
  assert.equal(parse('{'), null);
  assert.equal(parse('x'.repeat(13000)), null);
});
test('a trail is capped, in order, and its pauses are cut', () => {
  const t = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => [f(i), 1, 2, 3]);
  assert.equal(parse(j({ trail: t(19) })), null);
  assert.equal(parse(j({ trail: t(401) })), null);
  assert.equal(parse(j({ trail: t(30, (i) => 30 - i) })), null);
  const out = parse(j({ trail: t(30, (i) => 100 + (i < 10 ? i : i + 500)) })).trail;
  assert.equal(out[0][0], 0);
  assert.equal(out[9][0], 9);
  assert.equal(out[10][0], 29);
  assert.equal(out[29][0], 48);
});
