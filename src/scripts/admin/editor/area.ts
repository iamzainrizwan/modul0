// the box the markdown is typed in: the plain textarea, or codemirror with vim
// keys (editor/vim.ts, fetched the first time it's wanted, so a phone never
// loads it). the rest of the editor talks to this, a textarea's own names
// where it has them, and doesn't know which one is up.
import * as mirror from './mirror';

export type Box = { left: number; top: number; height: number };
export type Mode = 'normal' | 'insert' | 'visual' | 'replace';
// what either one can do
export type Impl = {
  dom: HTMLElement; // the outer box
  input: HTMLElement; // what holds focus
  scroller: HTMLElement;
  value: string;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  setSelectionRange(start: number, end: number): void;
  replace(text: string, start: number, end: number): void; // undoable; the caret ends after it
  tops(spots: number[]): number[];
  caretBox(pos: number): Box;
};
export type Commands = { save: () => Promise<boolean>; quit: (force: boolean) => void };
export type Area = ReturnType<typeof makeArea>;

function plain(ta: HTMLTextAreaElement): Impl {
  return {
    dom: ta, input: ta, scroller: ta,
    get value() { return ta.value; },
    set value(v) { ta.value = v; },
    get selectionStart() { return ta.selectionStart; },
    get selectionEnd() { return ta.selectionEnd; },
    setSelectionRange: (s, e) => ta.setSelectionRange(s, e),
    replace(text, start, end) {
      ta.setSelectionRange(start, end);
      // insertText keeps ctrl+z working; setRangeText is the fallback. an empty
      // insert leaves chrome's caret a character early: delete instead
      const done = text ? document.execCommand('insertText', false, text) : start === end || document.execCommand('delete');
      if (!done) ta.setRangeText(text, start, end, 'end');
    },
    tops: (spots) => mirror.tops(ta, spots),
    caretBox: (pos) => mirror.caretBox(ta, pos),
  };
}

export function makeArea(host: HTMLElement, ta: HTMLTextAreaElement, commands: Commands) {
  const text = plain(ta);
  let vim: Impl | null = null;
  let now: Impl = text;
  let mode: Mode = 'insert';
  let wanted = false;
  let onMode = () => {};
  let onLayout = () => {};
  const listeners: [string, (e: any) => void][] = [];

  // on codemirror these run first (capture), and a key one of them takes never
  // reaches vim. only events from the text itself: vim's own : and / box is in there too
  function attach(to: Impl) {
    for (const [type, fn] of listeners) {
      if (type === 'scroll') to.scroller.addEventListener('scroll', fn);
      else if (type === 'input') to.dom.addEventListener('input', (e) => e.target === to.dom && fn(e));
      else to.dom.addEventListener(type, (e) => {
        if (!to.input.contains(e.target as Node)) return;
        fn(e);
        if (e.defaultPrevented && type !== 'focus' && type !== 'blur') e.stopPropagation();
      }, true);
    }
  }

  async function setVim(on: boolean) {
    wanted = on;
    if (on && !vim) {
      const { vimBox } = await import('./vim');
      if (!vim) {
        vim = vimBox(host, ta, commands, (m) => { mode = m; onMode(); }, () => now === vim && onLayout());
        attach(vim);
      }
    }
    const next = wanted ? vim! : text;
    if (next === now) return;
    const { value, selectionStart: s, selectionEnd: e } = now;
    const focused = now.input === document.activeElement;
    const top = now.scroller.scrollTop;
    next.value = value;
    now.dom.hidden = true;
    next.dom.hidden = false;
    now = next;
    now.setSelectionRange(s, e);
    if (focused) now.input.focus({ preventScroll: true });
    now.scroller.scrollTop = top;
    mode = now === text ? 'insert' : 'normal';
    onMode();
    onLayout();
  }

  return {
    get value() { return now.value; },
    set value(v: string) { now.value = v; },
    get selectionStart() { return now.selectionStart; },
    get selectionEnd() { return now.selectionEnd; },
    setSelectionRange: (s: number, e: number) => now.setSelectionRange(s, e),
    replace: (t: string, s: number, e: number) => now.replace(t, s, e),
    tops: (spots: number[]) => now.tops(spots),
    caretBox: (pos: number) => now.caretBox(pos),
    get scrollTop() { return now.scroller.scrollTop; },
    set scrollTop(y: number) { now.scroller.scrollTop = y; },
    get scrollHeight() { return now.scroller.scrollHeight; },
    get clientHeight() { return now.scroller.clientHeight; },
    get focused() { return document.activeElement === now.input; },
    get visible() { return now.dom.offsetParent !== null && now.scroller.clientHeight > 0; },
    focus: (o?: FocusOptions) => now.input.focus(o),
    getBoundingClientRect: () => now.dom.getBoundingClientRect(),
    setAttribute: (k: string, v: string) => now.input.setAttribute(k, v),
    removeAttribute: (k: string) => now.input.removeAttribute(k),
    addEventListener<K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) {
      listeners.push([type, fn as (e: any) => void]);
      ta.addEventListener(type, fn);
    },
    host,
    setVim,
    get vim() { return now !== text; },
    get mode() { return mode; },
    // keys type text: always in the textarea, only in insert mode with vim
    get typing() { return mode === 'insert' || mode === 'replace'; },
    onMode(fn: () => void) { onMode = fn; },
    onLayout(fn: () => void) { onLayout = fn; },
  };
}
