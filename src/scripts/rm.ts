// `rm -rf /`: deletes the page you're looking at. the
// drop-down shrinks out of the way, what's on screen goes a piece at a time
// (each one's a line in the terminal), then the terminal goes, the kernel
// panics, and it's all restored in the order it left, backwards. only
// visibility changes, so there's nothing to rebuild. never for reduced motion
// (terminal.ts skips it).
const html = document.documentElement;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const BITS = ':is(h1, h2, h3, p, li, dt, dd, time, svg, img, button, summary, a, b, span, label, pre, .entry)';

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .split('-')
    .filter(Boolean)
    .slice(0, 3)
    .join('-');

// the smallest whole pieces on screen: a paragraph, a heading, a label
function pieces(root: ParentNode): HTMLElement[] {
  const seen = [...root.querySelectorAll<HTMLElement>(BITS)].filter((el) => {
    if (el.closest('.quake')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility === 'visible';
  });
  const all = new Set(seen);
  // outermost text blocks only, except lists' and links' wrappers, which hold more pieces
  return seen.filter((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (all.has(p)) return false;
    return true;
  });
}
const name = (el: HTMLElement) => {
  const where = el.closest('.rail') ? 'rail' : el.closest('section[id], header[id]')?.id || (el.closest('.terminal') ? 'terminal' : 'page');
  const what = slug(el.getAttribute('aria-label') ?? el.innerText ?? '') || el.tagName.toLowerCase();
  return `/home/zain/${where}/${what}`;
};

export async function wipe(line: (text: string) => void): Promise<number> {
  const t0 = performance.now();
  const page = document.querySelector('.shell');
  const quake = document.querySelector<HTMLElement>('.quake');
  html.dataset.rm = 'going';
  const hidden: HTMLElement[] = [];
  const hide = (el: HTMLElement) => {
    el.style.visibility = 'hidden';
    hidden.push(el);
  };
  try {
    await wait(350); // the terminal gets out of the way

    // from the bottom up on the page, the terminal's own lines on /terminal/.
    // slow enough to see at first, then it gets into it
    const bits = page ? pieces(page).reverse() : [...document.querySelectorAll<HTMLElement>('.terminal .entry')].slice(0, -1);
    const total = bits.length;
    let i = 0;
    let pause = 170;
    while (i < total) {
      const n = pause > 45 ? 1 : Math.ceil(total / 24);
      const gone = bits.slice(i, i + n);
      line(`removed '${name(gone[0])}'`);
      gone.forEach((el) => el.classList.add('rm-hit'));
      await wait(pause);
      gone.forEach((el) => {
        el.classList.remove('rm-hit');
        hide(el);
      });
      i += n;
      pause = Math.max(40, pause * 0.82);
    }
    // then the paper it was on
    const tiles = [...document.querySelectorAll<HTMLElement>('main .tile')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    html.dataset.rm = 'bare';
    for (const el of tiles.reverse()) {
      hide(el);
      await wait(45);
    }
    line("removed '/home/zain'");
    await wait(260);
    line("removed '/bin/rm'");
    await wait(420);

    // the terminal goes too, and nothing's left but a cursor
    html.dataset.rm = 'gone';
    const dark = document.createElement('div');
    dark.className = 'rm-dark';
    dark.setAttribute('aria-hidden', 'true');
    const pre = dark.appendChild(document.createElement('pre'));
    document.body.append(dark);
    try {
      await wait(1000);
      for (const l of ['kernel panic - not syncing: attempted to kill init!', 'cpu: 0 pid: 1 comm: modul0 tainted: g  you', 'call trace:', ' rm+0x72/0x66', ' you_actually_did_it+0x1/0x1', ' why+0x0/0x0', '---[ end kernel panic ]---']) {
        pre.textContent += `${l}\n`;
        await wait(75);
      }
      await wait(900);
      pre.textContent += '\nbackup found. restoring\n';
      const text = pre.textContent!;
      for (let k = 0; k <= 20; k++) {
        pre.textContent = `${text}[${'#'.repeat(k).padEnd(20, '.')}] ${k * 5}%`;
        await wait(k === 19 ? 420 : 32); // it always sticks at 95
      }
      await wait(160);
    } finally {
      dark.remove();
    }
    // back the way it came, quicker
    html.dataset.rm = 'going';
    const each = Math.ceil(hidden.length / 16);
    while (hidden.length) {
      hidden.splice(-each).forEach((el) => (el.style.visibility = ''));
      await wait(35);
    }
  } finally {
    // whatever happens, the page comes back
    hidden.forEach((el) => (el.style.visibility = ''));
    document.querySelectorAll('.rm-hit').forEach((el) => el.classList.remove('rm-hit'));
    delete html.dataset.rm;
    quake?.querySelector('.quake-scroll')?.scrollTo(0, 1e6);
  }
  return performance.now() - t0;
}
