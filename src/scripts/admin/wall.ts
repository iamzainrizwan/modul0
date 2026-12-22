// the pixel wall as it stands: click a pixel (or use the arrow keys) to see
// everything its poster still holds, and undo the lot
import { call, explain } from './api';
import { say, el, button, plural, when } from './ui';

type Cell = { x: number; y: number; color: number; created: string; poster: string };
type Pixel = Cell & { id: number };
const COLOUR = ['erased', 'purple', 'ink'];
let size = 32;
let cells: Cell[] = [];
let pixels: Pixel[] = [];
let sel: { x: number; y: number } | null = null;
let loaded = false;

const panel = document.querySelector<HTMLElement>('[data-panel=wall]')!;
const canvas = panel.querySelector<HTMLCanvasElement>('canvas')!;
const info = panel.querySelector<HTMLElement>('[data-wall-info]')!;
const recent = panel.querySelector<HTMLOListElement>('[data-wall-list]')!;
const cellAt = (x: number, y: number) => cells.find((c) => c.x === x && c.y === y);

// read when the panel opens, not at login: it's a scan of every pixel
export async function openWall() {
  if (loaded) return draw();
  await load().catch((e) => say(`Couldn't load the wall. ${explain(e)}`, true));
}
async function load() {
  const [now, last] = await Promise.all([
    call<{ size: number; cells: Cell[] }>('/admin/wall/cells'),
    call<{ pixels: Pixel[] }>('/admin/wall'),
  ]);
  ({ size, cells } = now);
  pixels = last.pixels;
  loaded = true;
  draw();
  list();
}

function draw() {
  const room = canvas.parentElement!.clientWidth;
  if (!room) return;
  // a whole number of device pixels a cell, or the grid aliases into stripes
  const px = Math.max(4, Math.floor((Math.min(room - 4, 760) * devicePixelRatio) / size));
  canvas.width = canvas.height = px * size;
  canvas.style.width = `${canvas.width / devicePixelRatio}px`;
  const ctx = canvas.getContext('2d')!;
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const fill = [v('--void'), v('--purple'), v('--white')];
  const poster = sel && cellAt(sel.x, sel.y)?.poster;
  ctx.fillStyle = v('--void');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const c of cells) {
    ctx.globalAlpha = poster && c.poster !== poster ? 0.25 : 1; // the rest step back
    ctx.fillStyle = fill[c.color];
    ctx.fillRect(c.x * px, c.y * px, px, px);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = v('--line');
  for (let k = 1; k < size; k++) {
    ctx.fillRect(k * px, 0, 1, canvas.height);
    ctx.fillRect(0, k * px, canvas.width, 1);
  }
  if (sel) {
    const t = Math.max(2, Math.round(px / 6));
    const [x, y] = [sel.x * px, sel.y * px];
    ctx.fillStyle = v('--amber');
    for (const [a, b, w, h] of [[x, y, px, t], [x, y + px - t, px, t], [x, y, t, px], [x + px - t, y, t, px]]) ctx.fillRect(a, b, w, h);
  }
  describe();
}

function describe() {
  if (!sel) return info.replaceChildren(el('p', { class: 'ov-empty', text: cells.length ? 'Pick a pixel to see who placed it.' : 'Nothing on the wall yet.' }));
  const c = cellAt(sel.x, sel.y);
  const where = el('p', { class: 'ov-big', text: `${sel.x}, ${sel.y}` });
  if (!c) return info.replaceChildren(where, el('p', { class: 'ov-meta', text: 'Nobody has placed here.' }));
  const n = cells.filter((k) => k.poster === c.poster).length;
  info.replaceChildren(where,
    el('p', { class: 'ov-meta', text: `${COLOUR[c.color]} · ${when(c.created)}` }),
    el('p', { class: 'ov-meta', text: `poster ${c.poster} holds ${plural(n, 'cell', 'cells')}` }),
    button(`Undo everything from ${c.poster}`, () => undoPoster(c.poster), 'btn'),
  );
}
const undoPoster = (p: string) => undo(`poster=${p}`, `Undo every pixel from poster ${p}? What was under them comes back.`, `Undid ${p}`);

function list() {
  recent.replaceChildren(...pixels.slice(0, 40).map((p) =>
    el('li', {}, button(`${p.x}, ${p.y}`, () => { sel = { x: p.x, y: p.y }; draw(); }), el('span', { class: 'gb-poster', text: `${COLOUR[p.color]} · ${when(p.created)} · ${p.poster}` })),
  ));
}

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  sel = { x: Math.min(size - 1, Math.floor(((e.clientX - r.left) / r.width) * size)), y: Math.min(size - 1, Math.floor(((e.clientY - r.top) / r.height) * size)) };
  draw();
});
canvas.addEventListener('keydown', (e) => {
  const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
  if (!d) return;
  e.preventDefault();
  const keep = (n: number) => Math.max(0, Math.min(size - 1, n));
  sel = sel ? { x: keep(sel.x + d[0]), y: keep(sel.y + d[1]) } : { x: size / 2, y: size / 2 };
  draw();
});
new ResizeObserver(() => loaded && draw()).observe(canvas.parentElement!);

async function undo(query: string, ask: string, done: string) {
  if (!confirm(ask)) return;
  try {
    const { deleted } = await call(`/wall?${query}`, { method: 'DELETE' });
    say(`${done} (${plural(deleted, 'pixel', 'pixels')}).`);
    sel = null;
    await load();
  } catch (e) { say(explain(e), true); }
}
panel.querySelector('[data-wall-clear]')!.addEventListener('click', () =>
  undo('all=1', 'Clear the whole wall? This can’t be undone.', 'Cleared the wall'),
);
