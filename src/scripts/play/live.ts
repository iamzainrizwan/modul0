// other people's cursors, and the last visitor's when you're alone. a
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
function put(m: { el: HTMLElement; at: Pt }) {
  const r = tiles()[m.at[0]]?.getBoundingClientRect();
  m.el.hidden = !r;
  if (r) m.el.style.transform = `translate(${Math.round(r.left + (m.at[1] / 1000) * r.width)}px, ${Math.round(r.top + (m.at[2] / 1000) * r.height)}px)`;
}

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
    if (m.n !== undefined) peers = m.n;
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
    if (m.ghost && !peers) timers.push(window.setTimeout(() => peers || haunt(m.ghost!), 1500));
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
