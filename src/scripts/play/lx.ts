// `lx` in the terminal: a small lighting desk for the site. faders for the
// rail, the page, the purple and everything at once, a cue list on GO, and a
// blackout. the desk itself always stays lit, so there's always a way back.
// closing it brings the house up.
type Ch = 'rail' | 'page' | 'purple' | 'grand';
type Look = Record<Ch, number>;
const CH: [Ch, string][] = [['rail', 'rail'], ['page', 'page'], ['purple', 'purple'], ['grand', 'master']];
const FULL: Look = { rail: 100, page: 100, purple: 100, grand: 100 };
const CUES: [string, Look][] = [
  ['house to half', { rail: 50, page: 50, purple: 100, grand: 100 }],
  ['house out', { rail: 0, page: 0, purple: 100, grand: 100 }],
  ['rail only', { rail: 100, page: 0, purple: 100, grand: 100 }],
  ['page up, cold', { rail: 15, page: 90, purple: 0, grand: 100 }],
  ['purple in', { rail: 60, page: 100, purple: 100, grand: 100 }],
  ['full up', FULL],
];
const root = document.documentElement;
let close: (() => void) | undefined;
export const shut = () => close?.();

export function open() {
  if (close) return;
  const now: Look = { ...FULL };
  let black = false;
  let at = 0;
  let timer: number | undefined;

  const desk = document.createElement('div');
  desk.className = 'lx';
  desk.setAttribute('role', 'dialog');
  desk.setAttribute('aria-label', 'Lighting desk');
  desk.innerHTML = `<div class="lx-bar"><b>lx</b><span data-cue role="status"></span><button type="button" data-x aria-label="Close the desk">×</button></div>
    <div class="lx-body"><div class="lx-faders">${CH.map(([id, name]) => `<label><span>${name}</span><input type="range" min="0" max="100" step="5" value="100" data-ch="${id}"><output>FF</output></label>`).join('')}</div>
    <div class="lx-keys"><button type="button" data-dbo aria-pressed="false">blackout</button><button type="button" data-go>GO</button></div></div>`;
  document.body.append(desk);
  const $ = <T extends HTMLElement>(s: string) => desk.querySelector<T>(s)!;

  const draw = () => {
    const g = black ? 0 : now.grand / 100;
    root.style.setProperty('--lx-rail', String((now.rail / 100) * g));
    root.style.setProperty('--lx-page', String((now.page / 100) * g));
    root.style.setProperty('--lx-purple', `${now.purple}%`);
    for (const [id] of CH) {
      const i = $<HTMLInputElement>(`[data-ch=${id}]`);
      i.value = String(now[id]);
      // desks say FF for full
      i.nextElementSibling!.textContent = now[id] === 100 ? 'FF' : String(now[id]).padStart(2, '0');
    }
  };
  const label = () => ($('[data-cue]').textContent = black ? 'blackout' : `next: LX ${at + 1}, ${CUES[at][0]}`);

  // a cue runs in ten steps
  const go = () => {
    clearInterval(timer);
    black = false;
    $('[data-dbo]').setAttribute('aria-pressed', 'false');
    const from = { ...now };
    const to = CUES[at][1];
    at = (at + 1) % CUES.length;
    label();
    const steps = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 10;
    let i = 0;
    const tick = () => {
      i++;
      for (const [id] of CH) now[id] = Math.round(from[id] + ((to[id] - from[id]) * i) / steps);
      draw();
      if (i >= steps) clearInterval(timer);
    };
    timer = window.setInterval(tick, 90);
    tick();
  };

  desk.addEventListener('input', (e) => {
    const i = e.target as HTMLInputElement;
    clearInterval(timer);
    now[i.dataset.ch as Ch] = Number(i.value);
    draw();
  });
  $('[data-go]').addEventListener('click', go);
  $('[data-dbo]').addEventListener('click', () => {
    black = !black;
    $('[data-dbo]').setAttribute('aria-pressed', String(black));
    label();
    draw();
  });
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || document.querySelector('.quake.is-open, .peel-ed, dialog[open]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close?.();
  };
  addEventListener('keydown', key, true);
  close = () => {
    clearInterval(timer);
    removeEventListener('keydown', key, true);
    desk.remove();
    delete root.dataset.lx;
    for (const p of ['--lx-rail', '--lx-page', '--lx-purple']) root.style.removeProperty(p);
    close = undefined;
  };
  $('[data-x]').addEventListener('click', () => close?.());
  root.dataset.lx = '';
  draw();
  label();
  $('[data-go]').focus({ preventScroll: true });
}
