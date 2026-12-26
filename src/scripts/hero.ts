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
// the boot screen breaks up over the rail and the big %, then the other tiles
// on screen appear one at a time; the rest do the same as you scroll to them.
// without a boot the first screen is just there. the sheet goes dark under the
// tiles until the last one's in (it's the ink the rules are made of), so each
// tile draws its own. hidden with opacity, so they can still be read out,
// found and tabbed to (focus shows them at once).
const PANE = 90; // ms between tiles

export function buildIn(poster: HTMLElement): () => void {
  if (reduced()) return () => {};
  const booting = !!html.dataset.boot;
  const top = (el: Element) => el.getBoundingClientRect().top;
  const all = [...poster.querySelectorAll<HTMLElement>(':scope > .tile:not(.mark), :scope > .strip > div')];
  const off = new Set(booting ? all : all.filter((el) => top(el) >= innerHeight));
  if (!off.size) return () => {};
  poster.classList.add('building');
  off.forEach((p) => p.classList.add('pane-off'));

  let queue: HTMLElement[] = [];
  let timer: number | undefined;
  const show = (p: HTMLElement) => {
    p.classList.remove('pane-off');
    off.delete(p);
    io.unobserve(p);
    if (!off.size) stop();
  };
  const next = () => {
    timer = undefined;
    const p = queue.shift();
    if (!p) return;
    if (off.has(p)) show(p);
    // a long queue (a fast scroll) goes quicker, so it never lags behind
    if (queue.length) timer = window.setTimeout(next, Math.min(PANE, 500 / queue.length));
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        const p = target as HTMLElement;
        if (isIntersecting) queue.push(p);
        else if (boundingClientRect.bottom < 0) show(p); // jumped past it
      }
      queue = all.filter((p) => queue.includes(p) && off.has(p)); // page order
      if (queue.length && timer === undefined) timer = window.setTimeout(next, PANE);
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  const focus = (e: FocusEvent) => {
    for (const p of [...off]) if (p.contains(e.target as Node)) show(p);
  };
  poster.addEventListener('focusin', focus);
  poster.addEventListener('modul0:showall', stop);
  const cancel = afterBoot(() => off.forEach((p) => io.observe(p)));
  function stop() {
    clearTimeout(timer);
    cancel?.();
    io.disconnect();
    poster.removeEventListener('focusin', focus);
    poster.removeEventListener('modul0:showall', stop);
    off.forEach((p) => p.classList.remove('pane-off'));
    poster.classList.remove('building');
  }
  return stop;
}
