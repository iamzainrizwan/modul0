// codemirror with vim keys (@replit/codemirror-vim: the real thing, with
// counts, text objects, registers, macros, visual block and dot repeat), as
// the same Impl the textarea gives. :w saves, :q goes back to the posts, :wq
// and :x do both, :q! drops the changes. `+y` and `+p` are the system clipboard.
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, drawSelection, placeholder } from '@codemirror/view';
import { history, defaultKeymap, historyKeymap } from '@codemirror/commands';
import { vim, Vim, getCM } from '@replit/codemirror-vim';
import type { Commands, Impl, Mode } from './area';

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--void)', color: 'var(--text)', fontSize: '0.875rem' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.65', overflowY: 'auto' },
  '.cm-content': { padding: '1rem 0', caretColor: 'var(--purple)' },
  '.cm-line': { padding: '0 1rem' },
  '.cm-cursor': { borderLeft: '2px solid var(--purple)' },
  '.cm-placeholder': { color: 'var(--muted)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { background: 'color-mix(in srgb, var(--purple) 45%, var(--void))' },
  '.cm-fat-cursor': { background: 'var(--purple) !important', color: 'var(--void) !important' },
  '&:not(.cm-focused) .cm-fat-cursor': { background: 'none !important', outline: '1px solid var(--purple) !important', color: 'transparent !important' },
  '.cm-searchMatch': { backgroundColor: 'transparent', outline: '1px solid var(--purple)' },
  '.cm-panels': { backgroundColor: 'var(--void)', color: 'var(--text)' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--line-strong)' },
  '.cm-vim-panel': { padding: '0.25rem 1rem', fontFamily: 'var(--mono)', fontSize: '0.75rem', minHeight: '1.75rem' },
  '.cm-vim-panel input': { fontFamily: 'var(--mono)', fontSize: '0.75rem', color: 'var(--text)', backgroundColor: 'transparent' },
});

export function vimBox(host: HTMLElement, ta: HTMLTextAreaElement, commands: Commands, onMode: (m: Mode) => void, onLayout: () => void): Impl {
  Vim.defineEx('write', 'w', () => void commands.save());
  Vim.defineEx('quit', 'q', (_: unknown, p: { argString?: string }) => commands.quit((p?.argString ?? '').trim() === '!'));
  const both = () => void commands.save().then((ok) => ok && commands.quit(false));
  Vim.defineEx('wq', 'wq', both);
  Vim.defineEx('xit', 'x', both);

  const extensions = [
    vim(), // before every other keymap
    history(),
    drawSelection(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorView.editorAttributes.of({ class: 'md-cm' }), // codemirror owns the class attribute
    EditorView.contentAttributes.of({ 'aria-label': 'markdown', spellcheck: 'true', autocapitalize: 'sentences' }),
    placeholder(ta.placeholder),
    theme,
    EditorView.updateListener.of((u) => {
      if (u.docChanged) queueMicrotask(() => view.dom.dispatchEvent(new Event('input', { bubbles: true })));
      if (u.geometryChanged) onLayout();
    }),
  ];
  const fresh = (doc: string) => EditorState.create({ doc, extensions });
  const view = new EditorView({ state: fresh('') });
  view.dom.hidden = true;
  host.append(view.dom);

  // the vim state is made again with each new document
  function watch() {
    getCM(view)?.on('vim-mode-change', (e: { mode: string }) => onMode(e.mode as Mode));
    onMode('normal');
  }
  watch();

  const clamp = (n: number) => Math.max(0, Math.min(n, view.state.doc.length));
  return {
    dom: view.dom, input: view.contentDOM, scroller: view.scrollDOM,
    get value() { return view.state.doc.toString(); },
    // another post: undo mustn't reach back into the last one
    set value(v) { view.setState(fresh(v)); watch(); },
    get selectionStart() { return view.state.selection.main.from; },
    get selectionEnd() { return view.state.selection.main.to; },
    setSelectionRange(s, e) { view.dispatch({ selection: { anchor: clamp(s), head: clamp(e) }, scrollIntoView: true }); },
    replace(text, start, end) {
      const from = clamp(start);
      view.dispatch({ changes: { from, to: clamp(end), insert: text }, selection: { anchor: from + text.length }, userEvent: 'input', scrollIntoView: true });
    },
    tops: (spots) => spots.map((p) => view.lineBlockAt(clamp(p)).top + view.documentPadding.top),
    caretBox(pos) {
      const c = view.coordsAtPos(clamp(pos));
      const r = view.dom.getBoundingClientRect();
      if (c) return { left: c.left - r.left, top: c.top - r.top, height: c.bottom - c.top };
      const b = view.lineBlockAt(clamp(pos)); // scrolled out of sight
      return { left: 16, top: b.top + view.documentPadding.top - view.scrollDOM.scrollTop, height: view.defaultLineHeight };
    },
  };
}
