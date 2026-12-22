// the post schedule's logic, no dom (tested in test/plan.test.mjs). a row is
// one post: when it's due to be written, and the date it carries (posts can be
// backdated, so the two are separate). once a post or draft with the slug
// exists, its title, date and state come from there and the row's are ignored.
export type Row = { slug: string; title: string; date: string; due: string };
export type Schedule = { rows: Row[]; notes: string };
export type Known = { slug: string; title: string; date: string; live: boolean };
export type State = 'live' | 'draft' | 'not started';
export type Shown = Row & { state: State; real: boolean };

export const EMPTY: Schedule = { rows: [], notes: '' };
export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function resolve(rows: Row[], known: Known[]): Shown[] {
  const by = new Map(known.map((k) => [k.slug, k]));
  return rows.map((r) => {
    const k = by.get(r.slug);
    return k
      ? { ...r, title: k.title || r.title, date: k.date, state: k.live ? 'live' : 'draft', real: true }
      : { ...r, state: 'not started', real: false };
  });
}

// what still has to be written, soonest first; undated rows go last
export const toWrite = (rows: Shown[]) =>
  rows.filter((r) => r.state !== 'live').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));

// local, not utc: at half past midnight in summer it's already today
export const today = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export function dueIn(due: string, now = today()): string {
  if (!due) return '';
  const n = Math.round((Date.parse(due) - Date.parse(now)) / 86400000);
  if (Number.isNaN(n)) return '';
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${-n}d late` : `in ${n}d`;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// "2026-01-05", "5 jan 2026", "Jan 5, 2026", "5/1/2026"; '' if it isn't a whole date
export function toDate(s: string): string {
  const t = s.toLowerCase().trim();
  const iso = /\d{4}-\d{2}-\d{2}/.exec(t);
  if (iso) return iso[0];
  const out = (y: string, m: number, d: string) => (m >= 1 && m <= 12 && +d >= 1 && +d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}` : '');
  const a = /(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*,?\s+(\d{4})/.exec(t);
  if (a) return out(a[3], MONTHS.indexOf(a[2]) + 1, a[1]);
  const b = /([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(t);
  if (b) return out(b[3], MONTHS.indexOf(b[1]) + 1, b[2]);
  const c = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(t);
  return c ? out(c[3], +c[2], c[1]) : '';
}

// the schedule written as a markdown post: its first table with a slug or a
// title column becomes rows, and everything else (other columns too) is kept
// as notes, so nothing is dropped
export function fromMarkdown(md: string): Schedule {
  const lines = md.split('\n');
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const plain = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim();
  const rule = (l = '') => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l) && l.includes('|');
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].includes('|') || !rule(lines[i + 1])) continue;
    const head = cells(lines[i]).map((h) => plain(h).toLowerCase());
    const col = (re: RegExp, not: number[] = []) => head.findIndex((h, k) => re.test(h) && !not.includes(k));
    const slug = col(/slug|url|path/);
    const title = head.findIndex((h, k) => /title|name|post|topic/.test(h) && !/date|due|writ/.test(h) && k !== slug);
    if (slug < 0 && title < 0) continue;
    const due = col(/writ|due|by\b|deadline/, [slug, title]);
    const date = col(/date|publish|goes up|live/, [slug, title, due]);
    let end = i + 2;
    const rows: Row[] = [];
    const extra: string[] = [];
    for (; end < lines.length && lines[end].includes('|'); end++) {
      const c = cells(lines[end]);
      const at = (k: number) => (k < 0 ? '' : plain(c[k] ?? ''));
      const s = slugify(at(slug).replace(/^.*\/(?=[^/]+\/?$)/, '')) || slugify(at(title));
      if (!s) continue;
      const row = { slug: s, title: at(title), date: toDate(at(date)), due: toDate(at(due)) };
      rows.push(row);
      const left = c.flatMap((v, k) => {
        const used = k === slug || k === title || (k === date && row.date) || (k === due && row.due);
        return used || !plain(v) ? [] : [`${head[k] || 'note'}: ${v}`];
      });
      if (left.length) extra.push(`- ${s}: ${left.join(' · ')}`);
    }
    const rest = [...lines.slice(0, i), ...lines.slice(end)].join('\n').trim();
    return { rows, notes: [rest, extra.join('\n')].filter(Boolean).join('\n\n').replace(/\n{3,}/g, '\n\n') };
  }
  return { rows: [], notes: md.trim() };
}
