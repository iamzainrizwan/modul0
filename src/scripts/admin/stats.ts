// visits: page loads over 7, 30 or 90 days from the worker's hits table
import { call, explain } from './api';
import { say, el, button, fmt, plural } from './ui';
import { journeys, find, lasted, type Hit, type Visitor, type Visit } from './journeys';
import { ago } from './time';

export type Stats = {
  days: number; views: number; hits: number; visitors: number;
  daily: { day: string; hits: number; visitors: number }[];
  pages: { path: string; hits: number; visitors: number }[];
  refs: { ref: string; hits: number }[];
  countries: { country: string; visitors: number }[];
  recent: Hit[]; // newest first
};
export let stats: Stats | null = null;
let days = 30;
const box = () => document.querySelector<HTMLElement>('[data-panel=visits]')!;
const $ = <T extends Element>(sel: string) => box().querySelector<T>(sel)!;

// a table's rows; the second column gets a bar, as a share of the biggest
function fill(sel: string, rows: (string | number)[][], empty: string) {
  const body = $<HTMLTableElement>(sel).tBodies[0];
  const max = Math.max(1, ...rows.map((r) => Number(r[1])));
  body.replaceChildren(
    ...rows.map((r) => {
      const tr = el('tr');
      r.forEach((v, i) => {
        const td = el('td', { text: typeof v === 'number' ? fmt(v) : v });
        if (i === 1 && typeof v === 'number') td.style.setProperty('--bar', `${Math.round((v / max) * 100)}%`);
        tr.append(td);
      });
      return tr;
    }),
  );
  if (!rows.length) body.append(el('tr', {}, el('td', { colspan: '3', text: empty })));
}

// ---- journeys: each visitor's pages, in the order they opened them ----
const PAGE = 20;
let people: Visitor[] = [];
let shown = PAGE;
const base = document.querySelector<HTMLElement>('[data-login]')!.dataset.base ?? '/';
const search = $<HTMLInputElement>('[data-jr-q]');
const movedOnly = $<HTMLInputElement>('[data-jr-moved]');
const clock = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function trail(v: Visit) {
  const total = (Date.parse(v.end) - Date.parse(v.start)) / 1000;
  return el('div', { class: 'jr-visit' },
    el('p', { class: 'jr-when' }, el('time', { datetime: v.start, text: clock.format(new Date(v.start)) }), ...(total ? [el('span', { text: lasted(total) })] : [])),
    el('ol', { class: 'jr-steps' },
      ...(v.ref ? [el('li', { class: 'jr-ref', text: `from ${v.ref}` })] : []),
      ...v.steps.map((s) => el('li', {},
        el('a', { href: base + s.path.replace(/^\/+/, ''), target: '_blank', rel: 'noopener', text: s.path }),
        ...(s.times > 1 ? [el('span', { text: `×${s.times}` })] : []),
        ...(s.stay !== null ? [el('span', { text: lasted(s.stay) })] : []),
      )),
    ),
  );
}
// the newest few; a regular's older ones wait behind a button
const RECENT = 4;
function visits(v: Visitor) {
  const box = el('div', {}, ...v.visits.slice(0, RECENT).map(trail));
  const older = v.visits.slice(RECENT);
  if (older.length) {
    const more = button(`${plural(older.length, 'older visit', 'older visits')}`, () => more.replaceWith(...older.map(trail)), 'text-btn jr-older');
    box.append(more);
  }
  return box;
}
function drawJourneys() {
  const found = find(people, search.value, movedOnly.checked);
  $('[data-jr-count]').textContent = found.length === people.length ? plural(people.length, 'visitor', 'visitors') : `${fmt(found.length)} of ${plural(people.length, 'visitor', 'visitors')}`;
  const list = $('[data-jr]');
  list.replaceChildren(...found.slice(0, shown).map((v) => el('li', {},
    el('div', { class: 'jr-who' },
      button(v.id, () => { search.value = search.value === v.id ? '' : v.id; shown = PAGE; drawJourneys(); }),
      el('p', { text: [v.country, ago(v.last)].filter(Boolean).join(' · ') }),
      el('p', { text: `${plural(v.visits.length, 'visit', 'visits')}, ${plural(v.loads, 'page load', 'page loads')}` }),
    ),
    visits(v),
  )));
  if (!found.length) list.append(el('li', { class: 'ov-empty', text: people.length ? 'None match.' : 'No page loads yet.' }));
  if (found.length > shown) list.append(el('li', { class: 'jr-more' }, button(`show ${Math.min(PAGE, found.length - shown)} more`, () => { shown += PAGE; drawJourneys(); })));
}
for (const n of [search, movedOnly]) n.addEventListener('input', () => { shown = PAGE; drawJourneys(); });

export async function loadStats() {
  const s = (stats = await call<Stats>(`/admin/stats?days=${days}`));
  $('[data-stats-sum]').textContent =
    `${plural(s.hits, 'page load', 'page loads')} from ${plural(s.visitors, 'visitor', 'visitors')} in ${s.days} days · ${plural(s.views, 'visit', 'visits')} counted all time`;

  // every day in the range, quiet ones too, oldest first
  const byDay = new Map(s.daily.map((d) => [d.day, d]));
  const all = Array.from({ length: s.days }, (_, i) => {
    const day = new Date(Date.now() - (s.days - 1 - i) * 86400 * 1000).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, hits: 0, visitors: 0 };
  });
  const top = Math.max(1, ...all.map((d) => d.hits));
  const chart = $<HTMLElement>('[data-stats-chart]');
  chart.replaceChildren(
    ...all.map((d) => {
      const label = `${d.day}: ${fmt(d.hits)} loads, ${fmt(d.visitors)} visitors`;
      const bar = el('span', { class: 'stats-bar', title: label });
      bar.style.setProperty('--h', `${(d.hits / top) * 100}%`);
      return bar;
    }),
  );
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', `Page loads a day over ${s.days} days, peak ${fmt(top)}. The table below has each day.`);
  fill('[data-stats-daily]', [...all].reverse().map((d) => [d.day, d.hits, d.visitors]), '');
  fill('[data-stats-pages]', s.pages.map((p) => [p.path, p.hits, p.visitors]), 'No page loads yet.');
  fill('[data-stats-refs]', s.refs.map((r) => [r.ref, r.hits]), 'No referrers yet.');
  fill('[data-stats-countries]', s.countries.map((c) => [c.country, c.visitors]), 'Nothing yet.');
people = journeys(s.recent);
  shown = PAGE;
  drawJourneys();
}

document.querySelectorAll<HTMLButtonElement>('[data-panel=visits] [data-days]').forEach((b) =>
  b.addEventListener('click', () => {
    days = Number(b.dataset.days);
    box().querySelectorAll('[data-days]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    loadStats().catch((e) => say(explain(e), true));
  }),
);
