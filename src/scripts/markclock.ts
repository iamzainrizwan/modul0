import { uptimeParts } from './uptime';

// home's big % is also a clock. a second after the boot (or the load, when
// there's no boot) its two squares break into sixty cells each and drain to the
// uptime's minutes (top left) and seconds (bottom right), the same numbers as
// the rail; then a cell fills every second. hovering fills it back to the
// solid %. all in hard steps. without js, or with reduced motion, it stays
// the solid %.
const COLS = 10; // so each row is ten
const ROWS = 6;
const FULL = COLS * ROWS;
const GAP = 0.2; // svg units: about 2px at full size
const STEP = 30; // ms a step
const CHUNK = 4; // cells a step: about half a second for the lot

// returns its own cleanup
export function markClock(mark: HTMLElement): () => void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement;
  const birth = mark.dataset.birth!;
  const squares = [...mark.querySelectorAll('rect')].map((base) => {
    const [x, y, size] = ['x', 'y', 'width'].map((a) => Number(base.getAttribute(a)));
    const w = (size - GAP * (COLS - 1)) / COLS;
    const h = (size - GAP * (ROWS - 1)) / ROWS;
    const cells = Array.from({ length: FULL }, (_, i) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const at = { x: x + (i % COLS) * (w + GAP), y: y + Math.floor(i / COLS) * (h + GAP), width: w, height: h };
      Object.entries(at).forEach(([k, v]) => c.setAttribute(k, v.toFixed(3)));
      c.setAttribute('class', 'cell');
      return c;
    });
    base.after(...cells);
    return { cells, lit: FULL };
  });

  let clock = false; // what it's heading for: the clock, or the solid %
  let ready = false; // past the first second
  let hover = false;
  let settled = false; // showing the time, not on its way there
  let timer: number | undefined;

  const run = () => {
    clearTimeout(timer);
    const u = uptimeParts(birth);
    const want = clock ? [u.m, u.s] : [FULL, FULL];
    let moving = false;
    squares.forEach((q, i) => {
      const gap = want[i] - q.lit;
      // the minute's up: the square empties in one go, like any remainder
      const wrap = settled && want[i] === 0;
      q.lit += wrap ? gap : Math.sign(gap) * Math.min(CHUNK, Math.abs(gap));
      q.cells.forEach((c, n) => c.classList.toggle('on', n < q.lit));
      if (q.lit !== want[i]) moving = true;
    });
    if (moving) {
      settled = false;
      timer = window.setTimeout(run, STEP);
      return;
    }
    settled = clock;
    if (clock) timer = window.setTimeout(run, 1000 - (Date.now() % 1000) + 5); // the next whole second
    else mark.classList.remove('is-clock');
  };

  const update = () => {
    const next = ready && !hover && !reduced.matches;
    if (next === clock) return;
    clock = next;
    settled = false;
    if (clock) mark.classList.add('is-clock');
    run();
  };
  const enter = () => ((hover = true), update());
  const leave = () => ((hover = false), update());
  mark.addEventListener('pointerenter', enter);
  mark.addEventListener('pointerleave', leave);
  reduced.addEventListener('change', update);

  let start: number | undefined;
  const begin = () => (start = window.setTimeout(() => ((ready = true), update()), 1000));
  const booted = new MutationObserver(() => {
    if (html.dataset.boot) return;
    booted.disconnect();
    begin();
  });
  if (html.dataset.boot) booted.observe(html, { attributes: true, attributeFilter: ['data-boot'] });
  else begin();

  return () => {
    clearTimeout(timer);
    clearTimeout(start);
    booted.disconnect();
    reduced.removeEventListener('change', update);
  };
}
