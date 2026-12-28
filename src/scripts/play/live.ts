// other people's cursors; when you're alone, the last visitor's, then a couple
// of made-up ones (outlines, so they don't pass for people). a
// websocket to the worker (api/src/live.js), one per page while the tab's
// showing. positions are [tile, x, y] in thousandths of the tile, so a phone
// and a desktop agree on where things are. only the pointer's path is sent:
// nothing typed, nothing about who. off for do-not-track, reduced motion, and
// anyone who turns it off in the ? list.
import { live } from '../../data/api';

type Pt = [tile: number, x: number, y: number];
type Step = [at: number, ...Pt]; // at: 50ms ticks since the trail began
const TICK = 50;
const TRAIL_MAX = 400;
const KEY = 'modul0-cursors';

export const isOff = () => {
  try {
    return localStorage.getItem(KEY) === 'off';
  } catch {
    return false;
  }
};
export function setOff(off: boolean) {
  try {
    if (off) localStorage.setItem(KEY, 'off');
    else localStorage.removeItem(KEY);
  } catch {}
  off ? leave() : join();
}

let ws: WebSocket | undefined;
let timers: number[] = [];
let layer: HTMLElement | undefined;
let fails = 0;
let peers = 0;
const marks = new Map<string, { el: HTMLElement; at: Pt; queue: Pt[] }>();

const tiles = () => document.querySelectorAll<HTMLElement>('main .tile, main .post-body');
function where(e: PointerEvent): Pt | null {
  const t = (e.target as HTMLElement).closest?.<HTMLElement>('main .tile, main .post-body');
  if (!t) return null;
  const i = [...tiles()].indexOf(t);
  const r = t.getBoundingClientRect();
  if (i < 0 || !r.width || !r.height) return null;
  const f = (v: number, size: number) => Math.min(1000, Math.max(0, Math.round((v / size) * 1000)));
  return [i, f(e.clientX - r.left, r.width), f(e.clientY - r.top, r.height)];
}

function mark(id: string, cls: string) {
  let m = marks.get(id);
  if (m) return m;
  const el = document.createElement('i');
  el.className = `live ${cls}`;
  el.hidden = true;
  layer!.append(el);
  m = { el, at: [0, 0, 0], queue: [] };
  marks.set(id, m);
  return m;
}
const unmark = (id: string) => {
  marks.get(id)?.el.remove();
  marks.delete(id);
};
function spot(at: Pt): [x: number, y: number] | null {
  const r = tiles()[at[0]]?.getBoundingClientRect();
  return r ? [r.left + (at[1] / 1000) * r.width, r.top + (at[2] / 1000) * r.height] : null;
}
function move(el: HTMLElement, to: [number, number] | null) {
  el.hidden = !to;
  if (to) el.style.transform = `translate(${Math.round(to[0])}px, ${Math.round(to[1])}px)`;
}
const put = (m: { el: HTMLElement; at: Pt }) => move(m.el, spot(m.at));

// the last visitor's path, once, at the speed they moved
function haunt(trail: Step[]) {
  let i = 0;
  const m = mark('ghost', 'ghost');
  const t0 = performance.now();
  const timer = window.setInterval(() => {
    if (peers) return over();
    const now = (performance.now() - t0) / TICK;
    while (i < trail.length && trail[i][0] <= now) m.at = trail[i++].slice(1) as Pt;
    if (i) put(m);
    if (i >= trail.length) over();
  }, TICK);
  const over = () => {
    clearInterval(timer);
    unmark('ghost');
    alone();
  };
  timers.push(timer);
}

// nobody else and nothing to replay: made-up cursors read around the tiles on
// screen, stopping at each. they leave after STOPS, or when someone turns up
const DEMOS = 2;
const STOPS = 8;
let demoed = false;
let waiting: number | undefined;
function alone() {
  if (peers || demoed || waiting) return;
  waiting = window.setTimeout(() => {
    waiting = undefined;
    if (peers || demoed || marks.has('ghost')) return;
    demoed = true;
    for (let i = 0; i < DEMOS; i++) timers.push(window.setTimeout(() => wander(`demo${i}`), i * 2600));
  }, 1500);
  timers.push(waiting);
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);
function somewhere(not?: number): Pt | null {
  const seen = [...tiles()].flatMap((t, i) => {
    const r = t.getBoundingClientRect();
    const top = Math.max(r.top, 0);
    const end = Math.min(r.bottom, innerHeight);
    return r.width && end - top > 40 ? [{ i, a: (top - r.top) / r.height, b: (end - r.top) / r.height }] : [];
  });
  const others = seen.filter((s) => s.i !== not);
  const s = (others.length ? others : seen)[Math.floor(Math.random() * (others.length || seen.length))];
  return s ? [s.i, rand(100, 850), 1000 * rand(s.a + (s.b - s.a) * 0.15, s.b - (s.b - s.a) * 0.15)] : null;
}
function wander(id: string) {
  let from = somewhere();
  if (peers || !from) return;
  const m = mark(id, 'ghost');
  let to = from;
  let stops = 0;
  let i = 0;
  let steps = 0; // ticks to get there
  let rest = 10; // then ticks to stay
  let bow = 0;
  const timer = window.setInterval(() => {
    if (peers) return over();
    if (i >= steps + rest) {
      if (++stops > STOPS) return over();
      from = to;
      to = somewhere(from[0]) ?? from;
      const a = spot(from);
      const b = spot(to);
      steps = Math.round(8 + (a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0) / 40);
      rest = Math.round(rand(12, 50));
      bow = rand(-0.15, 0.15);
      i = 0;
    }
    i++;
    const a = spot(from!);
    const b = spot(to);
    if (!a || !b) return over();
    // off quickly, slow to land, along a slight curve like a hand's
    const k = steps ? 1 - (1 - Math.min(1, i / steps)) ** 3 : 1;
    const side = Math.sin(k * Math.PI) * bow;
    move(m.el, [a[0] + (b[0] - a[0]) * k - (b[1] - a[1]) * side, a[1] + (b[1] - a[1]) * k + (b[0] - a[0]) * side]);
  }, TICK);
  const over = () => {
    clearInterval(timer);
    unmark(id);
  };
  timers.push(timer);
}

function join() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (ws || !live || document.hidden || isOff() || fails > 3) return;
  if (nav.globalPrivacyControl || nav.doNotTrack === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.querySelector('meta[name=robots][content~=noindex]') || !document.querySelector('main > .poster')) return;
  const url = new URL(live, location.href);
  url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
  url.searchParams.set('path', location.pathname);
  const sock = (ws = new WebSocket(url));
  layer = document.createElement('div');
  layer.className = 'live-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  let last: Pt | null = null;
  let out: Pt[] = [];
  let trail: Step[] = [];
  let t0 = 0;
  let sent = 0;
  const unwire = new AbortController();
  const say = (m: object) => sock.readyState === 1 && sock.send(JSON.stringify(m));
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') last = where(e);
  }, { signal: unwire.signal, passive: true });
  // a finger has no pointer to show: a tap is a blip
  addEventListener('pointerup', (e) => {
    const p = e.pointerType !== 'mouse' && peers ? where(e) : null;
    if (p) say({ t: p });
  }, { signal: unwire.signal, passive: true });

  timers.push(
    window.setInterval(() => {
      for (const m of marks.values()) {
        if (m.queue.length) m.at = m.queue.shift()!;
        if (m.el.className === 'live') put(m);
      }
      if (!last) return;
      t0 ||= performance.now();
      if (peers) out.push(last);
      if (trail.length < TRAIL_MAX) trail.push([Math.round((performance.now() - t0) / TICK), ...last]);
      last = null;
    }, TICK),
    window.setInterval(() => {
      if (out.length) say({ p: out });
      out = [];
    }, 200),
    window.setInterval(() => {
      if (trail.length < 20 || trail.length === sent) return;
      sent = trail.length;
      say({ trail });
    }, 5000),
  );

  sock.onmessage = ({ data }) => {
    const m = JSON.parse(data) as { n?: number; id?: string; p?: Pt[]; t?: Pt; gone?: string; ghost?: Step[] };
    fails = 0;
    if (m.n !== undefined) {
      peers = m.n;
      if (peers) demoed = false;
      else if (!m.ghost) alone();
    }
    if (m.gone) unmark(m.gone);
    if (m.id && m.p) {
      const k = mark(m.id, '');
      k.el.className = 'live';
      // behind (a throttled tab): catch up
      k.queue = [...k.queue, ...m.p].slice(-8);
    }
    if (m.t) {
      const b = document.createElement('i');
      b.className = 'live blip';
      layer!.append(b);
      put({ el: b, at: m.t });
      setTimeout(() => b.remove(), 500);
    }
    if (m.ghost && !peers) timers.push(window.setTimeout(() => (peers ? undefined : haunt(m.ghost!)), 1500));
  };
  sock.onclose = () => {
    unwire.abort();
    if (ws !== sock) return;
    leave();
    fails++;
    setTimeout(join, 2000 * 2 ** fails);
  };
  sock.onerror = () => {};
}

function leave() {
  const sock = ws;
  ws = undefined;
  sock?.close();
  timers.forEach((t) => (clearInterval(t), clearTimeout(t)));
  timers = [];
  waiting = undefined;
  demoed = false;
  marks.clear();
  peers = 0;
  layer?.remove();
}

export function initLive() {
  // home waits for its boot animation
  const later = () => {
    if (!document.documentElement.dataset.boot) return join();
    const mo = new MutationObserver(() => {
      if (document.documentElement.dataset.boot) return;
      mo.disconnect();
      join();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-boot'] });
  };
  later();
  document.addEventListener('astro:page-load', join);
  document.addEventListener('astro:before-swap', leave);
  document.addEventListener('visibilitychange', () => (document.hidden ? leave() : join()));
}
