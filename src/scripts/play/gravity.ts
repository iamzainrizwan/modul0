// `drop` in the terminal: the page's tiles fall into a pile you can grab and
// throw, and off the side into another window if there is one (windows.ts).
// the tiles never leave the grid, they're only moved with transforms, so esc
// puts everything back by taking the transforms off. tiles that arrive from
// another window are copies, in a layer over the page. loaded on first use.
import Matter from 'matter-js';
import { clean } from './clean';
import * as win from './windows';
import type { Side, Throw } from './windows';

const { Bodies, Body, Composite, Constraint, Engine } = Matter;
const html = document.documentElement;
const STEP = 1000 / 60;
const FAST = 45; // the hardest throw, px a step

type Thing = {
  el: HTMLElement; // what moves
  tile: HTMLElement; // the tile itself (inside el, for a copy)
  body: Matter.Body;
  w: number;
  h: number;
  s: number;
  loose: number; // until when the side walls let it through (0: they don't)
  thrown: boolean; // by hand, so it may leave for another window
  born: number; // for the shrink at the start
  cx: number; // where its middle sits untransformed: on the page, or in the layer for a copy
  cy: number;
  pw: number;
  copy: boolean;
  home: { win: string; key: number };
};

let engine: Matter.Engine | undefined;
let things: Thing[] = [];
let away = new Map<number, Thing>(); // ours, in another window
let walls: Record<Side | 'floor', Matter.Body>;
let layer: HTMLElement;
let bar: HTMLElement;
let raf = 0;
let last = 0;
let calm = 0;
let timers: number[] = [];
let held: { t: Thing; grip: Matter.Constraint } | undefined;
let press: { t: Thing; x: number; y: number; id: number } | undefined;
let swallow = false; // the click that ends a drag
let unwire: AbortController;
const added: HTMLElement[] = []; // other pages' stylesheets, for copies

export const active = () => !!engine;

// ---------- the world ----------
function start() {
  if (engine) return;
  engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
  const wall = () => Bodies.rectangle(0, 0, 10, 10, { isStatic: true, friction: 0.6 });
  walls = { left: wall(), right: wall(), floor: wall() };
  Composite.add(engine.world, Object.values(walls));
  layer = document.createElement('div');
  layer.className = 'phys-layer';
  bar = document.createElement('div');
  bar.className = 'phys-bar';
  bar.innerHTML = '<span role="status"></span><button type="button">put it back <kbd>esc</kbd></button>';
  bar.querySelector('button')!.addEventListener('click', reset);
  document.body.append(layer, bar);
  html.classList.add('phys');
  size();
  hint();
  wire();
  wake();
}

// static bodies can't be resized in place without drifting, so they're rebuilt
function size() {
  if (!engine) return;
  Composite.remove(engine.world, Object.values(walls));
  const W = innerWidth;
  const H = innerHeight;
  // on phones the site's own bar sits over the bottom
  const mbar = document.querySelector<HTMLElement>('.mbar');
  const floor = H - (mbar && getComputedStyle(mbar).position === 'fixed' ? mbar.offsetHeight : 0);
  const o = { isStatic: true, friction: 0.6 };
  walls = {
    floor: Bodies.rectangle(W / 2, floor + 200, W * 6, 400, o),
    left: Bodies.rectangle(-200, 0, 400, H * 12, { ...o, collisionFilter: { category: WALL.left } }),
    right: Bodies.rectangle(W + 200, 0, 400, H * 12, { ...o, collisionFilter: { category: WALL.right } }),
  };
  Composite.add(engine.world, Object.values(walls));
  wake();
}
// a side with a window beyond it lets through what's thrown, and only that:
// the rest of the pile still leans on the wall
const WALL: Record<Side, number> = { left: 2, right: 4 };
function loosen(t: Thing, ms: number, sides: Side[]) {
  t.loose = performance.now() + ms;
  t.body.collisionFilter.mask = sides.reduce((m, side) => m & ~WALL[side], -1);
}
const open = () => (['left', 'right'] as const).filter((side) => win.beyond(side));
const hint = () => {
  if (!bar) return;
  bar.querySelector('span')!.textContent = win.count()
    ? 'another window found. throw one off the side'
    : matchMedia('(hover: hover)').matches
      ? 'grab one. open a second window and throw it across'
      : 'grab one and throw it';
};
export function peersChanged() {
  hint();
  wake();
}

function wake() {
  calm = 0;
  if (raf || !engine) return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}
function frame(now: number) {
  raf = 0;
  if (!engine) return;
  let left = Math.min(now - last, STEP * 3);
  last = now;
  // never more than one physics step per 1/60s, however fast the screen
  carry += left;
  while (carry >= STEP) {
    Engine.update(engine, STEP);
    carry -= STEP;
  }
  edges();
  draw(now);
  const moving = held || things.some((t) => t.loose || t.body.speed > 0.15 || t.body.angularSpeed > 0.003 || now - t.born < 400);
  calm = moving ? 0 : calm + 1;
  if (calm < 60) raf = requestAnimationFrame(frame);
}
let carry = 0;

function draw(now = performance.now()) {
  for (const t of things) {
    const { x, y } = t.body.position;
    const k = Math.min(1, Math.max(0, (now - t.born) / 300));
    const s = t.copy ? t.s : 1 + (t.s - 1) * k;
    const dy = t.copy ? 0 : scrollY;
    t.el.style.transform = `translate(${(x - t.cx).toFixed(1)}px, ${(y + dy - t.cy).toFixed(1)}px) rotate(${t.body.angle.toFixed(4)}rad) scale(${s.toFixed(4)})`;
  }
}

function edges() {
  const W = innerWidth;
  for (const t of [...things]) {
    if (held?.t === t) continue;
    const { x, y } = t.body.position;
    if (t.loose && performance.now() > t.loose && x >= 0 && x <= W) {
      t.loose = 0;
      t.thrown = false;
      t.body.collisionFilter.mask = -1;
    }
    if (x < 0 || x > W) {
      const side: Side = x < 0 ? 'left' : 'right';
      const to = t.thrown ? win.beyond(side) : undefined;
      if (to) hurl(t, side, to);
      else Body.setPosition(t.body, { x: Math.min(W - 20, Math.max(20, x)), y });
    }
    if (y > innerHeight + 300) Body.setPosition(t.body, { x: Math.min(W - 20, Math.max(20, x)), y: -t.h * t.s });
  }
}

// ---------- tiles ----------
// the page's tiles: anything with its own paper. see-through wrappers
// (sections, lists on the grid) are opened up
function tilesOf(root: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of root.children) {
    if (!(el instanceof HTMLElement)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') continue;
    const clear = cs.display === 'contents' || (!el.matches('.tile') && /^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor) && cs.display === 'grid');
    if (clear) out.push(...tilesOf(el));
    else if (el.offsetWidth && el.offsetHeight) out.push(el);
  }
  return out;
}

function make(o: Omit<Thing, 'body' | 'born' | 'loose' | 'thrown'>, x: number, y: number): Thing {
  const body = Bodies.rectangle(x, y, o.w * o.s, o.h * o.s, { restitution: 0.25, friction: 0.5, frictionAir: 0.008, density: 0.001 });
  return { ...o, body, loose: 0, thrown: false, born: performance.now() };
}

export function drop() {
  const poster = document.querySelector<HTMLElement>('main > .poster');
  if (!poster || html.classList.contains('phys-down')) return;
  // home's tiles still waiting to be scrolled to: all in, now (hero.ts)
  poster.dispatchEvent(new Event('modul0:showall'));
  start();
  html.classList.add('phys-down');
  const W = innerWidth;
  const H = innerHeight;
  const pw = poster.clientWidth;
  const els = tilesOf(poster).slice(0, 40);
  // measure everything before anything moves
  const rects = els.map((el) => el.getBoundingClientRect());
  let above = 0;
  els.forEach((el, key) => {
    const r = rects[key];
    const s = Math.min(1, Math.min(300, W * 0.4) / r.width, (H * 0.26) / r.height);
    const cx = r.left + r.width / 2;
    const seen = r.bottom > 0 && r.top < H;
    // the ones off screen rain in from the top
    const y = seen ? Math.min(r.top + r.height / 2, H - (r.height * s) / 2 - 4) : -140 - 130 * above++;
    const x = seen ? cx : W * (0.15 + 0.7 * Math.random());
    const t = make({ el, tile: el, w: r.width, h: r.height, s, cx, cy: r.top + scrollY + r.height / 2, pw, copy: false, home: { win: win.me, key } }, x, y);
    el.classList.add('phys-tile');
    things.push(t);
    // they let go one at a time
    timers.push(window.setTimeout(() => {
      if (!engine || !things.includes(t)) return;
      Body.setAngularVelocity(t.body, (Math.random() - 0.5) * 0.06);
      Composite.add(engine.world, t.body);
      wake();
    }, 60 + 35 * key));
  });
  draw();
  wake();
}

// ---------- between windows ----------
const sheets = () =>
  [...document.styleSheets].flatMap((s) => {
    const n = s.ownerNode as HTMLElement | null;
    if (n instanceof HTMLLinkElement) return n.href.startsWith(location.origin) ? [{ href: n.href }] : [];
    return n?.textContent ? [{ text: n.textContent }] : [];
  });

async function hurl(t: Thing, side: Side, to: string) {
  if (!engine) return;
  const { body } = t;
  const v = { ...body.velocity };
  const y = body.position.y / innerHeight;
  things = things.filter((x) => x !== t);
  Composite.remove(engine.world, body);
  t.el.style.visibility = 'hidden';
  if (!t.copy) away.set(t.home.key, t);
  const copy = t.tile.cloneNode(true) as HTMLElement;
  copy.removeAttribute('style');
  copy.classList.remove('phys-tile');
  const caught = await win.toss(to, {
    side: side === 'left' ? 'right' : 'left',
    y,
    v: { x: side === 'left' ? Math.min(v.x, -6) : Math.max(v.x, 6), y: v.y },
    a: body.angle,
    av: body.angularVelocity,
    tile: { html: copy.outerHTML, w: t.w, h: t.h, s: t.s, pw: t.pw, css: sheets(), home: t.home },
  });
  if (caught) {
    if (t.copy) t.el.remove();
    import('../eggs').then((e) => e.markEgg('windows'));
    return;
  }
  // nobody there after all: it bounces back
  if (!engine) return;
  if (!t.copy && !away.delete(t.home.key)) return;
  back(t, { x: side === 'left' ? 30 : innerWidth - 30, y: body.position.y }, { x: -v.x / 2, y: v.y });
}

function back(t: Thing, at: { x: number; y: number }, v: { x: number; y: number }) {
  if (!engine) return;
  t.el.style.visibility = '';
  t.thrown = false;
  loosen(t, 600, ['left', 'right']);
  Body.setPosition(t.body, at);
  Body.setVelocity(t.body, v);
  Composite.add(engine.world, t.body);
  things.push(t);
  wake();
}

export function receive(m: Throw) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    win.sendHome(m.tile.home.win, m.tile.home.key);
    return;
  }
  start();
  const { tile } = m;
  const at = { x: m.side === 'left' ? 4 : innerWidth - 4, y: Math.min(innerHeight - 40, Math.max(-200, m.y * innerHeight)) };
  const own = tile.home.win === win.me ? away.get(tile.home.key) : undefined;
  if (own) {
    // one of ours, thrown back
    away.delete(tile.home.key);
    back(own, at, m.v);
    Body.setAngle(own.body, m.a);
    Body.setAngularVelocity(own.body, m.av);
    return;
  }
  // a tile from another page needs that page's css
  const have = new Set(sheets().map((s) => s.href ?? s.text));
  for (const s of tile.css) {
    if (have.has(s.href ?? s.text)) continue;
    const n = document.createElement(s.href ? 'link' : 'style');
    if (n instanceof HTMLLinkElement) {
      if (!s.href!.startsWith(`${location.origin}/`)) continue;
      n.rel = 'stylesheet';
      n.href = s.href!;
    } else n.textContent = s.text!;
    document.head.prepend(n);
    added.push(n);
  }
  const wrap = document.createElement('div');
  wrap.className = 'phys-copy phys-tile';
  wrap.style.width = `${tile.w}px`;
  wrap.style.height = `${tile.h}px`;
  const sheet = document.createElement('div');
  sheet.className = 'poster';
  sheet.style.width = `${tile.pw}px`;
  sheet.append(clean(tile.html));
  const el = sheet.firstElementChild as HTMLElement | null;
  if (!el) return;
  for (const n of [el, ...el.querySelectorAll('[id]')]) n.removeAttribute('id');
  el.style.height = `${tile.h}px`;
  wrap.append(sheet);
  layer.append(wrap);
  // its column on the sheet, taken back off so the copy starts at 0
  const shift = () => (sheet.style.left = `${-el.offsetLeft}px`);
  shift();
  document.fonts?.ready.then(shift);
  const t = make({ el: wrap, tile: el, w: tile.w, h: tile.h, s: tile.s, cx: tile.w / 2, cy: tile.h / 2, pw: tile.pw, copy: true, home: tile.home }, at.x, at.y);
  Body.setAngle(t.body, m.a);
  Body.setVelocity(t.body, m.v);
  Body.setAngularVelocity(t.body, m.av);
  loosen(t, 600, ['left', 'right']);
  Composite.add(engine!.world, t.body);
  things.push(t);
  wake();
}
export function cameHome(key: number) {
  const t = away.get(key);
  if (!t) return;
  away.delete(key);
  back(t, { x: innerWidth * (0.2 + 0.6 * Math.random()), y: -t.h * t.s }, { x: 0, y: 0 });
}
export function recalled(from: string) {
  if (!engine) return;
  for (const t of things.filter((x) => x.copy && x.home.win === from)) {
    Composite.remove(engine.world, t.body);
    t.el.remove();
    things = things.filter((x) => x !== t);
  }
  wake();
  if (!things.length && !away.size) stop();
}

// ---------- hands ----------
function wire() {
  unwire = new AbortController();
  const o = { signal: unwire.signal, capture: true };
  const at = (e: Event) => things.find((t) => t.el.contains(e.target as Node));
  addEventListener('pointerdown', (e) => {
    swallow = false;
    if (e.button || (e.target as HTMLElement).closest('input, textarea')) return;
    const t = at(e);
    if (t) press = { t, x: e.clientX, y: e.clientY, id: e.pointerId };
  }, o);
  addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    // let go somewhere we didn't hear about
    if (!e.buttons) return release(e);
    const p = { x: e.clientX, y: e.clientY };
    if (!held) {
      if (Math.hypot(p.x - press.x, p.y - press.y) < 5) return;
      const { body } = press.t;
      press.t.thrown = true;
      loosen(press.t, Infinity, open());
      // so the drag carries on past the window's edge
      try {
        press.t.el.setPointerCapture(e.pointerId);
      } catch {}
      const grip = Constraint.create({ pointA: p, bodyB: body, pointB: { x: press.x - body.position.x, y: press.y - body.position.y }, length: 0.01, stiffness: 0.12, damping: 0.1 });
      held = { t: press.t, grip };
      Composite.add(engine!.world, grip);
      html.classList.add('phys-held');
    }
    held.grip.pointA = p;
    wake();
  }, o);
  const release = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    press = undefined;
    if (!held) return;
    const { t, grip } = held;
    held = undefined;
    swallow = true;
    html.classList.remove('phys-held');
    Composite.remove(engine!.world, grip);
    loosen(t, 1500, open());
    const { x, y } = t.body.velocity;
    const k = Math.min(1, FAST / (Math.hypot(x, y) || 1));
    Body.setVelocity(t.body, { x: x * k, y: y * k });
    wake();
  };
  addEventListener('pointerup', release, o);
  addEventListener('pointercancel', release, o);
  addEventListener('dragstart', (e) => at(e) && e.preventDefault(), o);
  addEventListener('click', (e) => {
    // the end of a drag, or a tile that's all link: a double click peels that
    const t = at(e);
    if (!swallow && !(t && (t.tile.matches('a') || t.tile.querySelector(':scope > a:only-child')))) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  }, o);
  addEventListener('dblclick', (e) => {
    const t = at(e);
    if (t) import('./peel').then((p) => p.edit(t.tile));
  }, o);
  addEventListener('scroll', () => draw(), { signal: unwire.signal, passive: true });
  addEventListener('resize', size, { signal: unwire.signal });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('.quake.is-open, .peel-ed, .lx, dialog[open]')) return;
    e.preventDefault();
    reset();
  }, { signal: unwire.signal });
}

// ---------- back to normal ----------
function stop() {
  timers.forEach(clearTimeout);
  timers = [];
  cancelAnimationFrame(raf);
  raf = 0;
  unwire?.abort();
  held = press = undefined;
  engine = undefined;
  things = [];
  away = new Map();
  layer?.remove();
  bar?.remove();
  added.splice(0).forEach((n) => n.remove());
  html.classList.remove('phys', 'phys-down', 'phys-held');
}
// now: no snapping back (the page is being swapped out)
export function reset(now: unknown = false) {
  if (!engine) return;
  win.recall();
  things.filter((t) => t.copy).forEach((t) => win.sendHome(t.home.win, t.home.key));
  const ours = [...things.filter((t) => !t.copy), ...away.values()].map((t) => t.el);
  stop();
  const done = () =>
    ours.forEach((el) => {
      el.classList.remove('phys-tile');
      el.style.transition = '';
      el.style.transform = '';
      el.style.visibility = '';
    });
  if (now === true) return done();
  html.classList.add('phys', 'phys-down');
  for (const el of ours) {
    el.style.visibility = '';
    el.style.transition = 'transform 240ms steps(6, end)';
    el.style.transform = 'none';
  }
  setTimeout(() => {
    done();
    html.classList.remove('phys', 'phys-down');
  }, 260);
}
