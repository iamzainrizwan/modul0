// `drop` in the terminal: the page's tiles fall into a pile you can grab and
// throw. the tiles never leave the grid, they're only moved with transforms, so
// esc puts everything back by taking the transforms off. loaded on first use.
import Matter from 'matter-js';

const { Bodies, Body, Composite, Constraint, Engine } = Matter;
const html = document.documentElement;
const STEP = 1000 / 60;
const FAST = 45; // the hardest throw, px a step

type Thing = {
  el: HTMLElement;
  body: Matter.Body;
  w: number;
  h: number;
  s: number;
  born: number; // for the shrink at the start
  cx: number; // where its middle sits on the page, untransformed
  cy: number;
};

let engine: Matter.Engine | undefined;
let things: Thing[] = [];
let walls: Record<'left' | 'right' | 'floor', Matter.Body>;
let bar: HTMLElement;
let raf = 0;
let last = 0;
let calm = 0;
let timers: number[] = [];
let held: { t: Thing; grip: Matter.Constraint } | undefined;
let press: { t: Thing; x: number; y: number; id: number } | undefined;
let swallow = false; // the click that ends a drag
let unwire: AbortController;

export const active = () => !!engine;

// ---------- the world ----------
function start() {
  if (engine) return;
  engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
  const wall = () => Bodies.rectangle(0, 0, 10, 10, { isStatic: true, friction: 0.6 });
  walls = { left: wall(), right: wall(), floor: wall() };
  Composite.add(engine.world, Object.values(walls));
  bar = document.createElement('div');
  bar.className = 'phys-bar';
  bar.innerHTML = '<span role="status">grab one and throw it</span><button type="button">put it back <kbd>esc</kbd></button>';
  bar.querySelector('button')!.addEventListener('click', reset);
  document.body.append(bar);
  html.classList.add('phys');
  size();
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
    left: Bodies.rectangle(-200, 0, 400, H * 12, o),
    right: Bodies.rectangle(W + 200, 0, 400, H * 12, o),
  };
  Composite.add(engine.world, Object.values(walls));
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
  const moving = held || things.some((t) => t.body.speed > 0.15 || t.body.angularSpeed > 0.003 || now - t.born < 400);
  calm = moving ? 0 : calm + 1;
  if (calm < 60) raf = requestAnimationFrame(frame);
}
let carry = 0;

function draw(now = performance.now()) {
  for (const t of things) {
    const { x, y } = t.body.position;
    const k = Math.min(1, Math.max(0, (now - t.born) / 300));
    const s = 1 + (t.s - 1) * k;
    t.el.style.transform = `translate(${(x - t.cx).toFixed(1)}px, ${(y + scrollY - t.cy).toFixed(1)}px) rotate(${t.body.angle.toFixed(4)}rad) scale(${s.toFixed(4)})`;
  }
}

function edges() {
  const W = innerWidth;
  for (const t of things) {
    if (held?.t === t) continue;
    const { x, y } = t.body.position;
    // squeezed through a wall
    if (x < 0 || x > W) Body.setPosition(t.body, { x: Math.min(W - 20, Math.max(20, x)), y });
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

function make(o: Omit<Thing, 'body' | 'born'>, x: number, y: number): Thing {
  const body = Bodies.rectangle(x, y, o.w * o.s, o.h * o.s, { restitution: 0.25, friction: 0.5, frictionAir: 0.008, density: 0.001 });
  return { ...o, body, born: performance.now() };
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
    const t = make({ el, w: r.width, h: r.height, s, cx, cy: r.top + scrollY + r.height / 2 }, x, y);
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
    if (!swallow && !(t && (t.el.matches('a') || t.el.querySelector(':scope > a:only-child')))) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  }, o);
  addEventListener('dblclick', (e) => {
    const t = at(e);
    if (t) import('./peel').then((p) => p.edit(t.el));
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
  bar?.remove();
  html.classList.remove('phys', 'phys-down', 'phys-held');
}
// now: no snapping back (the page is being swapped out)
export function reset(now: unknown = false) {
  if (!engine) return;
  const ours = things.map((t) => t.el);
  stop();
  const done = () =>
    ours.forEach((el) => {
      el.classList.remove('phys-tile');
      el.style.transition = '';
      el.style.transform = '';
    });
  if (now === true) return done();
  html.classList.add('phys', 'phys-down');
  for (const el of ours) {
    el.style.transition = 'transform 240ms steps(6, end)';
    el.style.transform = 'none';
  }
  setTimeout(() => {
    done();
    html.classList.remove('phys', 'phys-down');
  }, 260);
}
