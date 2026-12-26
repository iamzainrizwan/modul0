// home's two bits of movement up top (HomeBody.astro). neither runs for
// reduced motion, and without js the page is simply all there.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;

// runs once the boot animation is over (straight away if there isn't one);
// returns a cancel
function afterBoot(fn: () => void): () => void {
  if (!html.dataset.boot) {
    fn();
    return () => {};
  }
  const mo = new MutationObserver(() => {
    if (html.dataset.boot) return;
    mo.disconnect();
    fn();
  });
  mo.observe(html, { attributes: true, attributeFilter: ['data-boot'] });
  return () => mo.disconnect();
}

// ---------- the headline: "I like [breaking] things (CTFs)" retypes itself ----------
// the word and what's in the brackets change together, a keystroke at a time.
// it starts and ends each round on the server's own words. hovering holds it,
// and it waits while the tab's hidden. screen readers get the plain sentence
// (a .sr-only copy); this half is aria-hidden. the longest phrase's height is
// reserved, so nothing below moves.
type Phrase = [word: string, what: string];
const FIRST = 2500; // ms after the boot before the first change
const HOLD = 2600; // ms a phrase stays
const TYPE = [62, 48, 81, 55, 70, 44, 90, 58];
const BACK = 34;
// one slip a round, like the boot's 'rizwna': [the word, what gets typed first]
const SLIPS: Record<string, string> = { lighting: 'lihg' };

export function headline(el: HTMLElement): () => void {
  if (reduced()) return () => {};
  const word = el.querySelector<HTMLElement>('[data-word]')!;
  const what = el.querySelector<HTMLElement>('[data-what]')!;
  const phrases: Phrase[] = JSON.parse(el.dataset.phrases!);

  // measured on a hidden copy, so the visible one never flashes
  const reserve = () => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${el.clientWidth}px`;
    el.after(copy);
    let h = 0;
    for (const [w, b] of phrases) {
      copy.querySelector('[data-word]')!.textContent = w;
      copy.querySelector('[data-what]')!.textContent = b;
      h = Math.max(h, copy.offsetHeight);
    }
    copy.remove();
    el.style.minHeight = `${h}px`;
  };

  let over = false;
  let hover = false;
  let timer: number | undefined;
  const wait = (ms: number) => new Promise<void>((r) => (timer = window.setTimeout(r, ms)));
  const caret = (on: HTMLElement | null) => [word, what].forEach((x) => x.classList.toggle('typing', x === on));
  const erase = async (x: HTMLElement, to = 0) => {
    caret(x);
    while (x.textContent!.length > to) {
      x.textContent = x.textContent!.slice(0, -1);
      await wait(BACK);
    }
  };
  const type = async (x: HTMLElement, s: string) => {
    caret(x);
    for (const c of s.slice(x.textContent!.length)) {
      x.textContent += c;
      await wait(TYPE[x.textContent!.length % TYPE.length]);
    }
  };
  // a cancelled round's timer is cleared, so its promise never settles and
  // the loop just stops there
  const go = async () => {
    await wait(FIRST);
    for (let i = 1; !over; i = (i + 1) % phrases.length) {
      while (hover || document.hidden) await wait(300);
      const [w, b] = phrases[i];
      await erase(what);
      await erase(word);
      const slip = SLIPS[w];
      if (slip) {
        await type(word, slip);
        await wait(320); // notices
        await erase(word, 2);
      }
      await type(word, w);
      await type(what, b);
      caret(null);
      await wait(HOLD);
    }
  };

  const enter = () => (hover = true);
  const leave = () => (hover = false);
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointerleave', leave);
  const ro = new ResizeObserver(() => el.clientWidth !== width && ((width = el.clientWidth), reserve()));
  let width = 0;
  ro.observe(el);
  document.fonts?.ready.then(() => !over && reserve());
  const cancel = afterBoot(go);
  return () => {
    over = true;
    clearTimeout(timer);
    cancel();
    ro.disconnect();
  };
}

// ---------- the page builds itself: tiles snap in like tmux panes ----------
// only when the boot plays. the boot screen breaks up over the rail and the
// big %, then the other tiles on screen appear one at a time. the sheet goes
// dark under them meanwhile (it's the ink the rules are made of), so each tile
// draws its own. any key, tap or scroll finishes it.
const PANE = 90;

export function buildIn(poster: HTMLElement): () => void {
  if (!html.dataset.boot || reduced()) return () => {};
  const panes = [...poster.querySelectorAll<HTMLElement>(':scope > .tile:not(.mark), :scope > .strip > div')].filter(
    (el) => el.getBoundingClientRect().top < innerHeight,
  );
  poster.classList.add('building');
  panes.forEach((p) => p.classList.add('pane-off'));
  let timer: number | undefined;
  const quick = ['keydown', 'pointerdown', 'wheel', 'touchmove'];
  const finish = () => {
    clearTimeout(timer);
    cancel();
    panes.forEach((p) => p.classList.remove('pane-off'));
    poster.classList.remove('building');
    quick.forEach((e) => window.removeEventListener(e, finish));
  };
  const next = () => {
    const p = panes.shift();
    if (!p) return finish();
    p.classList.remove('pane-off');
    timer = window.setTimeout(next, PANE);
  };
  const cancel = afterBoot(() => {
    quick.forEach((e) => window.addEventListener(e, finish, { passive: true }));
    timer = window.setTimeout(next, PANE * 2);
  });
  return finish;
}
