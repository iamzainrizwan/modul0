// peel a tile: hover shows a folded corner, dragging it folds the tile back
// over its own source, and letting go past a third opens an editor. what you
// type changes the tile as you type, in this tab only; undo puts the real
// nodes back (not a copy), so whatever was wired to them still works.
import { clean } from './clean';

const STEP = 8; // the fold moves in hard steps
const CORNER = 28;
type P = [number, number];

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// react's tiles and live widgets keep their dom
const ok = (el: HTMLElement) =>
  el.offsetWidth >= 160 && el.offsetHeight >= 56 && !el.closest('astro-island') && !el.matches('form, .pane-off') && !el.querySelector('astro-island, canvas, form, input');

// ---------- the source ----------
const SECRET = "<!-- you peeled the logo off. this is what's left: the remainder. -->\n";
const source = (el: HTMLElement) => {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('[data-dup]').forEach((n) => n.remove());
  const s = c.innerHTML
    .replace(/ data-astro-[\w-]+(="[^"]*")?/g, '')
    .replace(/></g, '>\n<')
    .replace(/^[ \t]+/gm, '')
    .trim();
  return (el.matches('.mark') ? SECRET : '') + s;
};
const PROPS = ['background-color', 'color', 'padding', 'font-size', 'text-align'];
const styles = (el: HTMLElement) => {
  const cs = getComputedStyle(el);
  return PROPS.map((p) => `${p}: ${cs.getPropertyValue(p)};`).join('\n');
};

// ---------- the fold ----------
// folding the bottom right corner c to p creases the tile along the line
// halfway between them: what's past it lifts off, and shows mirrored
function fold(w: number, h: number, p: P) {
  const c: P = [w, h];
  const n: P = [c[0] - p[0], c[1] - p[1]];
  const m: P = [(c[0] + p[0]) / 2, (c[1] + p[1]) / 2];
  const d = (q: P) => (q[0] - m[0]) * n[0] + (q[1] - m[1]) * n[1];
  const box: P[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const off: P[] = [];
  box.forEach((a, i) => {
    const b = box[(i + 1) % 4];
    const da = d(a), db = d(b);
    if (da >= 0) off.push(a);
    if (da * db < 0) off.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
  });
  const nn = n[0] ** 2 + n[1] ** 2 || 1;
  const flap = off.map((q): P => [q[0] - (2 * d(q) * n[0]) / nn, q[1] - (2 * d(q) * n[1]) / nn]);
  return { off, flap };
}

class Fold {
  under = document.createElement('pre');
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  w: number;
  h: number;
  p: P;
  constructor(public el: HTMLElement) {
    const r = el.getBoundingClientRect();
    this.w = r.width;
    this.h = r.height;
    this.p = [this.w, this.h];
    this.under.className = 'peel-under';
    this.under.textContent = source(el);
    this.svg.setAttribute('class', 'peel-flap');
    this.svg.append(this.poly);
    for (const n of [this.under, this.svg]) {
      n.setAttribute('aria-hidden', 'true');
      Object.assign(n.style, { left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
    }
    document.body.append(this.under, this.svg);
  }
  to(x: number, y: number) {
    const snap = (v: number, max: number) => Math.min(max - 1, Math.max(0, Math.round(v / STEP) * STEP));
    this.p = [snap(x, this.w), snap(y, this.h)];
    const { off, flap } = fold(this.w, this.h, this.p);
    this.under.style.clipPath = `polygon(${off.map(([a, b]) => `${a}px ${b}px`).join(',')})`;
    this.poly.setAttribute('points', flap.map((q) => q.join(',')).join(' '));
  }
  get far() {
    return Math.hypot(this.w - this.p[0], this.h - this.p[1]);
  }
  remove() {
    this.under.remove();
    this.svg.remove();
  }
  async shut() {
    const [x, y] = this.p;
    if (!reduced())
      for (let i = 1; i < 5; i++) {
        this.to(x + ((this.w - x) * i) / 5, y + ((this.h - y) * i) / 5);
        await new Promise((r) => setTimeout(r, 28));
      }
    this.remove();
  }
}

// ---------- the corner ----------
let corner: HTMLElement | undefined;
let over: HTMLElement | undefined;
let folding: Fold | undefined;
let cancel: (() => void) | undefined; // drops the fold in hand

const place = () => {
  if (!corner || !over) return;
  const r = over.getBoundingClientRect();
  corner.style.left = `${r.right + scrollX - CORNER}px`;
  corner.style.top = `${r.bottom + scrollY - CORNER}px`;
};
const hide = () => {
  over = undefined;
  corner?.remove();
};

export function initPeel() {
  if (corner || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  // for the mouse only: it follows whatever's hovered, so there's nothing to tab to
  corner = document.createElement('div');
  corner.className = 'peel-corner';
  corner.setAttribute('aria-hidden', 'true');
  corner.title = 'peel';
  document.addEventListener('pointerover', (e) => {
    const t = e.target as HTMLElement;
    if (folding || t === corner) return;
    // in a pile a double click does it (gravity.ts)
    const tile = document.documentElement.classList.contains('phys') || document.querySelector('.peel-ed') ? null : t.closest?.<HTMLElement>('main > .poster .tile');
    if (tile === over) return;
    if (!tile || !ok(tile)) return hide();
    over = tile;
    place();
    document.body.append(corner!);
  });
  // the fold's measured in the old size
  addEventListener('resize', () => (cancel ? cancel() : hide()));
  document.addEventListener('astro:before-swap', () => {
    hide();
    cancel?.();
    shutEditor?.();
  });

  // or the browser starts selecting text, or dragging what's selected
  corner.addEventListener('mousedown', (e) => e.preventDefault());
  corner.addEventListener('pointerdown', (e) => {
    if (e.button || !over || folding) return;
    e.preventDefault();
    const el = over;
    const f = (folding = new Fold(el));
    const move = (m: PointerEvent) => {
      const r = el.getBoundingClientRect();
      f.to(m.clientX - r.left, m.clientY - r.top);
    };
    move(e);
    try {
      corner!.setPointerCapture(e.pointerId);
    } catch {}
    corner!.classList.add('held');
    const from = [e.clientX, e.clientY];
    const end = (u: PointerEvent) => {
      off();
      corner!.classList.remove('held');
      const click = Math.hypot(u.clientX - from[0], u.clientY - from[1]) < 4;
      const open = u.type === 'pointerup' && (click || f.far > Math.hypot(f.w, f.h) / 3);
      folding = undefined;
      hide();
      if (open) {
        f.remove();
        edit(el);
      } else f.shut();
    };
    // on the window, so the drag can't be lost with the corner
    const on = new AbortController();
    const off = () => {
      on.abort();
      cancel = undefined;
    };
    cancel = () => {
      off();
      f.remove();
      folding = undefined;
      hide();
    };
    addEventListener('pointermove', move, { signal: on.signal });
    addEventListener('pointerup', end, { signal: on.signal });
    addEventListener('pointercancel', end, { signal: on.signal });
  });
}

// ---------- the editor ----------
const originals = new WeakMap<HTMLElement, { nodes: ChildNode[]; html: string; css: string }>();
let shutEditor: (() => void) | undefined;

export function edit(el: HTMLElement) {
  if (!ok(el)) return;
  shutEditor?.();
  if (!originals.has(el)) originals.set(el, { nodes: [...el.childNodes], html: source(el), css: styles(el) });
  const o = originals.get(el)!;
  // astro scopes css with an attribute on every element: what you type gets it too
  const scope = el.getAttributeNames().filter((a) => a.startsWith('data-astro-cid'));

  const ed = document.createElement('div');
  ed.className = 'peel-ed';
  ed.setAttribute('role', 'dialog');
  ed.setAttribute('aria-label', "This tile's source");
  ed.innerHTML = `<div class="peel-bar"><b>source</b><span>only you see this</span><button type="button" data-undo>undo</button><button type="button" data-shut aria-label="Close">×</button></div>
    <label>html<textarea spellcheck="false" autocapitalize="off" data-html></textarea></label>
    <label>css<textarea spellcheck="false" autocapitalize="off" data-css></textarea></label>`;
  const h = ed.querySelector<HTMLTextAreaElement>('[data-html]')!;
  const c = ed.querySelector<HTMLTextAreaElement>('[data-css]')!;
  h.value = el.dataset.peeled ?? o.html;
  c.value = el.dataset.peeledCss ?? o.css;
  document.body.append(ed);

  // under the tile, else over it, else wherever's left; always on screen
  const r = el.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: t } = ed;
  const y = r.bottom + 8 + t < innerHeight ? r.bottom + 8 : r.top - 8 - t > 0 ? r.top - 8 - t : innerHeight - t - 16;
  ed.style.left = `${Math.max(8, Math.min(innerWidth - w - 16, r.left))}px`;
  ed.style.top = `${Math.max(8, y)}px`;
  el.classList.add('peeled');

  h.addEventListener('input', () => {
    const frag = clean(h.value);
    for (const n of frag.querySelectorAll('*')) scope.forEach((a) => n.setAttribute(a, ''));
    el.replaceChildren(frag);
    el.dataset.peeled = h.value;
  });
  let set: string[] = [];
  const unset = () => set.splice(0).forEach((p) => el.style.removeProperty(p));
  c.addEventListener('input', () => {
    unset();
    const probe = document.createElement('i').style;
    probe.cssText = c.value;
    for (const p of probe) {
      // these are how a dropped tile moves
      if (/^(transform|translate|rotate|scale|transition|position|visibility)/.test(p)) continue;
      el.style.setProperty(p, probe.getPropertyValue(p), 'important');
      set.push(p);
    }
    el.dataset.peeledCss = c.value;
  });
  const undo = () => {
    if (el.dataset.peeled !== undefined) el.replaceChildren(...o.nodes);
    if (el.dataset.peeledCss !== undefined) {
      const probe = document.createElement('i').style;
      probe.cssText = el.dataset.peeledCss;
      for (const p of probe) if (!/^(transform|transition|visibility)/.test(p)) el.style.removeProperty(p);
    }
    unset();
    delete el.dataset.peeled;
    delete el.dataset.peeledCss;
    h.value = o.html;
    c.value = o.css;
  };
  const back = document.activeElement;
  const shut = () => {
    ed.remove();
    el.classList.remove('peeled');
    removeEventListener('keydown', key, true);
    shutEditor = undefined;
    if (back instanceof HTMLElement) back.focus({ preventScroll: true });
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    shut();
  };
  addEventListener('keydown', key, true);
  ed.querySelector('[data-undo]')!.addEventListener('click', undo);
  ed.querySelector('[data-shut]')!.addEventListener('click', shut);
  shutEditor = shut;
  h.focus({ preventScroll: true });
  h.setSelectionRange(0, 0);
  import('../eggs').then((e) => e.markEgg('peel'));
}
