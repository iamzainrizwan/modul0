// page loads as journeys, no dom (tested in test/journeys.test.mjs): each
// visitor's loads in order, split into visits wherever they went quiet for
// GAP. a visitor is a salted ip hash, so people sharing a network share one.
export type Hit = { at: string; path: string; ref: string | null; country: string | null; visitor: string };
export type Step = { path: string; at: string; times: number; stay: number | null }; // seconds until the next page; null: nobody knows
export type Visit = { start: string; end: string; ref: string | null; steps: Step[]; loads: number };
export type Visitor = { id: string; country: string | null; visits: Visit[]; loads: number; last: string };

const GAP = 30 * 60; // seconds
const secs = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 1000;

// hits newest first, as the worker sends them; visitors and visits come back
// newest first, the steps in a visit in the order they happened
export function journeys(hits: Hit[]): Visitor[] {
  const by = new Map<string, Visitor>();
  for (const h of [...hits].reverse()) {
    let v = by.get(h.visitor);
    if (!v) by.set(h.visitor, (v = { id: h.visitor, country: null, visits: [], loads: 0, last: h.at }));
    v.country = h.country ?? v.country;
    v.loads++;
    v.last = h.at;
    const visit = v.visits[0];
    if (!visit || secs(visit.end, h.at) > GAP) {
      v.visits.unshift({ start: h.at, end: h.at, ref: h.ref, steps: [{ path: h.path, at: h.at, times: 1, stay: null }], loads: 1 });
      continue;
    }
    visit.end = h.at;
    visit.loads++;
    visit.ref ??= h.ref;
    const step = visit.steps.at(-1)!;
    if (step.path === h.path) step.times++; // a reload isn't a move
    else {
      step.stay = secs(step.at, h.at);
      visit.steps.push({ path: h.path, at: h.at, times: 1, stay: null });
    }
  }
  return [...by.values()].sort((a, b) => b.last.localeCompare(a.last));
}

export const moved = (v: Visitor) => v.visits.some((x) => x.steps.length > 1);
export function find(all: Visitor[], query: string, movedOnly: boolean): Visitor[] {
  const q = query.toLowerCase().trim();
  return all.filter((v) => (!movedOnly || moved(v)) &&
    (!q || v.id.includes(q) || v.country?.toLowerCase() === q || v.visits.some((x) => x.ref?.includes(q) || x.steps.some((s) => s.path.toLowerCase().includes(q)))));
}
export const lasted = (s: number) =>
  s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.floor(s / 60)}m${s < 600 && s % 60 ? ` ${Math.round(s % 60)}s` : ''}` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
