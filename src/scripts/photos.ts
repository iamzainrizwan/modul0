// stuff-i-saw: every photo once, shuffled on each load into rows that drift
// sideways (alternating), with the page scrolling down through them and pushing
// them along as it goes. drag a row to throw it, hover holds it, the pause
// button stops them all, and reduced motion starts paused. only the rows near
// the screen move, and only the photos in view are in the page.
import { photos, thumb, full, month, type Photo } from '../data/photos';

const PER = 12; // photos in a row
const SPEED = [26, -18, 22, -30]; // px a second
const PAD = 300; // px drawn past each end

type Slot = { p: Photo; x: number; w: number };
type Tile = HTMLButtonElement & { at?: number };
type Row = {
  el: HTMLElement;
  track: HTMLElement;
  v: number;
  off: number;
  was?: number;
  kick: number; // left over from a throw
  list: Photo[];
  slots: Slot[];
  total: number;
  live: Map<Slot, Tile>;
  near: boolean;
  hold: boolean;
  focus: boolean;
  drag?: { x: number; last: number; t: number; id: number; moved: boolean };
};

function shuffled(): Photo[] {
  const a = [...photos];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function mount(root: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const belts = q('.belts'), big = q<HTMLDialogElement>('dialog'), img = q<HTMLImageElement>('dialog img'), pause = q('[data-pause]');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  const on = { signal: stop.signal };
  let deck: Photo[] = [];
  let rows: Row[] = [];
  let paused = still;
  let at = 0;
  let raf = 0;
  let then = performance.now();
  let sy = scrollY;
  let push = 0;
  let timer = 0;

  // ---------- rows ----------
  const near = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const r = rows.find((x) => x.el === e.target);
      if (!r) continue;
      r.near = e.isIntersecting;
      if (r.near) draw(r);
      else clear(r);
    }
  }, { rootMargin: '600px 0px' });

  function clear(r: Row) {
    r.live.forEach((b) => b.remove());
    r.live.clear();
  }

  function tile(p: Photo): Tile {
    const b = document.createElement('button');
    const im = new Image();
    b.type = 'button';
    b.className = 'ph';
    b.dataset.m = month(p);
    b.setAttribute('aria-label', `photo, ${month(p)}`);
    im.alt = '';
    im.draggable = false;
    im.decoding = 'async';
    im.src = thumb(p);
    b.append(im);
    b.onclick = () => show(deck.indexOf(p));
    return b;
  }

  function build() {
    near.disconnect();
    belts.replaceChildren();
    deck = shuffled();
    const n = Math.max(1, Math.round(deck.length / PER));
    rows = Array.from({ length: n }, (_, i) => row(SPEED[i % SPEED.length], deck.filter((_, j) => j % n === i)));
    belts.append(...rows.map((r) => r.el));
    measure();
    rows.forEach((r) => near.observe(r.el));
  }

  function row(v: number, list: Photo[]): Row {
    const el = document.createElement('div');
    const track = document.createElement('div');
    el.className = 'belt';
    track.className = 'track';
    el.append(track);
    const r: Row = { el, track, v, off: 0, kick: 0, list, slots: [], total: 1, live: new Map(), near: false, hold: false, focus: false };
    el.onpointerenter = (e) => { if (e.pointerType === 'mouse') r.hold = true; };
    el.onpointerleave = () => { r.hold = false; };
    el.addEventListener('focusin', (e) => {
      const b = e.target as Tile;
      if (!b.matches(':focus-visible') || b.at === undefined) return;
      r.focus = true;
      if (b.at < r.off) r.off = b.at;
      else if (b.at + b.offsetWidth > r.off + el.clientWidth) r.off = b.at + b.offsetWidth - el.clientWidth;
    });
    el.addEventListener('focusout', () => { r.focus = false; });
    el.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      r.off += e.deltaX;
    }, { passive: false });
    el.onpointerdown = (e) => {
      if (e.button) return;
      r.kick = 0;
      r.drag = { x: e.clientX, last: e.clientX, t: e.timeStamp, id: e.pointerId, moved: false };
    };
    el.onpointermove = (e) => {
      const d = r.drag;
      if (!d) return;
      // captured only once it's a drag, so a plain click still reaches the photo
      if (!d.moved && Math.abs(e.clientX - d.x) > 6) {
        d.moved = true;
        el.setPointerCapture(d.id);
        el.classList.add('is-drag');
      }
      if (!d.moved) return;
      const dx = d.last - e.clientX;
      r.off += dx;
      r.kick = (dx / Math.max(1, e.timeStamp - d.t)) * 1000;
      d.last = e.clientX;
      d.t = e.timeStamp;
    };
    el.onpointerup = el.onpointercancel = (e) => {
      if (r.drag && (e.timeStamp - r.drag.t > 80 || still)) r.kick = 0;
      r.drag = undefined;
      el.classList.remove('is-drag');
    };
    return r;
  }

  function measure() {
    for (const r of rows) {
      const h = r.el.clientHeight;
      let x = 0;
      r.slots = r.list.map((p) => {
        const w = Math.round(h * Math.min(1.9, Math.max(0.56, p.w / p.h)));
        const s = { p, x, w };
        x += w + 2;
        return s;
      });
      r.total = x;
      clear(r);
      if (r.near) draw(r);
    }
  }

  function draw(r: Row) {
    const end = r.off + r.el.clientWidth + PAD;
    const seen = new Set<Slot>();
    for (const s of r.slots) {
      const left = s.x + Math.ceil((r.off - PAD - s.x - s.w) / r.total) * r.total;
      if (left > end) continue;
      seen.add(s);
      let b = r.live.get(s);
      if (!b) {
        b = tile(s.p);
        b.style.width = `${s.w}px`;
        r.live.set(s, b);
        r.track.append(b);
      }
      if (b.at !== left) {
        b.at = left;
        b.style.left = `${left}px`;
      }
    }
    for (const [s, b] of r.live) {
      if (seen.has(s) || b === document.activeElement) continue;
      b.remove();
      r.live.delete(s);
    }
    r.track.style.transform = `translate3d(${-r.off}px,0,0)`;
  }

  function tick(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - then) / 1000);
    then = now;
    const dy = scrollY - sy;
    sy = scrollY;
    push = still ? 0 : push * Math.exp(-6 * dt) + Math.max(-120, Math.min(120, dy)) * 0.25;
    if (!big.open) {
      for (const r of rows) {
        if (!r.near) continue;
        if (!r.drag) {
          const thrown = Math.abs(r.kick) > 8;
          if (thrown) {
            r.off += r.kick * dt;
            r.kick *= Math.exp(-3 * dt);
          }
          if (!paused && !r.focus) {
            r.off += push * dt * 8 * Math.sign(r.v);
            if (!thrown && !r.hold) r.off += r.v * dt;
          }
        }
        if (r.off !== r.was) {
          r.was = r.off;
          draw(r);
        }
      }
    }
    raf = requestAnimationFrame(tick);
  }

  // ---------- one photo, large ----------
  function show(i: number) {
    at = (i + deck.length) % deck.length;
    const p = deck[at];
    img.src = full(p);
    img.alt = `photo, ${month(p)}`;
    q('.big-m').textContent = month(p);
    new Image().src = full(deck[(at + 1) % deck.length]);
    if (!big.open) big.showModal();
  }
  q('[data-prev]').onclick = () => show(at - 1);
  q('[data-next]').onclick = () => show(at + 1);
  q('[data-close]').onclick = img.onclick = () => big.close();
  big.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
    e.stopPropagation(); // the page's own keys (j, 1-9, the terminal) wait until it's closed
  };

  // ---------- controls ----------
  const label = () => { pause.textContent = paused ? 'play' : 'pause'; };
  pause.onclick = () => { paused = !paused; label(); };
  q('[data-shuffle]').onclick = build;
  label();
  addEventListener('resize', () => { clearTimeout(timer); timer = window.setTimeout(measure, 150); }, on);
  document.addEventListener('astro:before-swap', () => {
    stop.abort();
    near.disconnect();
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  }, { ...on, once: true });

  build();
  raf = requestAnimationFrame(tick);
}
