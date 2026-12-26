// the page as physical stuff: gravity, throwing tiles between windows,
// peeling them, the lighting desk, and other people's cursors. this part is on
// every page and stays small; the heavy halves load when they're first used.
import * as win from './windows';
import { initPeel } from './peel';
import { initLive, isOff, setOff } from './live';

let started = false;
export function initPlay() {
  if (started) return;
  started = true;
  let gravity: typeof import('./gravity') | undefined;
  const load = async () => (gravity ??= await import('./gravity'));
  win.watch({
    thrown: (t) => void load().then((g) => g.receive(t)),
    home: (key) => gravity?.cameHome(key),
    recall: (from) => gravity?.recalled(from),
    peers: () => gravity?.peersChanged(),
  });
  addEventListener('modul0:drop', () => void load().then((g) => g.drop()));
  addEventListener('modul0:lx', () => void import('./lx').then((l) => l.open()));
  document.addEventListener('astro:before-swap', () => gravity?.reset(true));
  addEventListener('pagehide', () => gravity?.reset(true));
  initPeel();
  initLive();

  const b = document.querySelector<HTMLButtonElement>('[data-cursors-toggle]');
  const label = () => b && (b.textContent = `turn other people's cursors ${isOff() ? 'on' : 'off'}`);
  label();
  b?.addEventListener('click', () => {
    setOff(!isOff());
    label();
  });
}
