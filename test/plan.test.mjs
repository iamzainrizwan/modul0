// the post schedule: dates and state come from the real posts, and importing
// the old markdown table never drops anything
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, toWrite, dueIn, toDate, today, fromMarkdown } from '../src/scripts/admin/plan.ts';

const row = (slug, due = '', date = '2026-01-01') => ({ slug, title: slug, date, due });

test('a real post wins over what the row says', () => {
  const [a, b, c] = resolve([row('a'), row('b'), row('c')], [
    { slug: 'a', title: 'A!', date: '2025-05-05', live: true },
    { slug: 'b', title: '', date: '2025-06-06', live: false },
  ]);
  assert.deepEqual([a.title, a.date, a.state], ['A!', '2025-05-05', 'live']);
  assert.deepEqual([b.title, b.date, b.state], ['b', '2025-06-06', 'draft']);
  assert.deepEqual([c.date, c.state, c.real], ['2026-01-01', 'not started', false]);
});

test('to write: live posts drop out, soonest first, undated last', () => {
  const rows = resolve([row('later', '2026-03-01'), row('none'), row('done', '2026-01-01'), row('soon', '2026-02-01')], [
    { slug: 'done', title: '', date: '', live: true },
  ]);
  assert.deepEqual(toWrite(rows).map((r) => r.slug), ['soon', 'later', 'none']);
});

test('due dates read as days', () => {
  assert.equal(dueIn('2026-03-01', '2026-03-01'), 'today');
  assert.equal(dueIn('2026-03-02', '2026-03-01'), 'tomorrow');
  assert.equal(dueIn('2026-02-27', '2026-03-01'), '2d late');
  assert.equal(dueIn('2026-04-01', '2026-03-01'), 'in 31d');
  assert.equal(dueIn('', '2026-03-01'), '');
  assert.equal(today(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});

test('dates in the ways people write them', () => {
  for (const s of ['2026-01-05', '5 Jan 2026', '5th january, 2026', 'January 5, 2026', '05/01/2026', 'mon 5 jan 2026']) assert.equal(toDate(s), '2026-01-05', s);
  assert.equal(toDate('5 Jan'), '');
  assert.equal(toDate('sometime'), '');
});

test('the markdown table comes across, and the rest is kept as notes', () => {
  const s = fromMarkdown(`Intro line.

| post | slug | post date | write by | status | where |
|---|:--|---|---|---|---|
| **Hello** | \`/blog/hello/\` | 2026-01-05 | 3 Jan 2026 | draft | linkedin |
| [No slug](x) |  | mid feb | 2026-02-01 |  |  |

## Publishing notes

keep this`);
  assert.deepEqual(s.rows, [
    { slug: 'hello', title: 'Hello', date: '2026-01-05', due: '2026-01-03' },
    { slug: 'no-slug', title: 'No slug', date: '', due: '2026-02-01' },
  ]);
  for (const kept of ['Intro line.', 'keep this', 'hello: status: draft · where: linkedin', 'no-slug: post date: mid feb']) assert.ok(s.notes.includes(kept), kept);
});

test('no table: all of it is notes', () => {
  assert.deepEqual(fromMarkdown('just text'), { rows: [], notes: 'just text' });
});
