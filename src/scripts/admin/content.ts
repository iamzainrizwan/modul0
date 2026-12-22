// the site's content: src/data/content/*.json (profile.ts and fs.ts read
// them), edited as a form or as raw json, saved as one commit per file
import { call, saveFile, explain, type RepoFile } from './api';
import { say, el, watchDirty } from './ui';
import { buildForm, type Hints } from './form';
import { expectDeploy } from './deploy';
import { drawProjects, checkProjects } from './projects';

export const files = new Map<string, RepoFile>();
const AREAS = ['Infrastructure', 'Backend', 'AI & ML', 'Data', 'Embedded', 'Apps'];
export const HINTS: Hints = {
  choose: { 'featured.*.status': ['live', 'building', 'done'], 'archive.*.status': ['live', 'building', 'done'] },
  many: { 'featured.*.areas': AREAS, 'archive.*.areas': AREAS },
  records: ['files', 'projects'],
};
// the bigger files open a part at a time: one tab a list, small fields together
const TABS = ['homelab', 'cv', 'terminal'];
const BASICS = 'basics';
const NAMES: Record<string, string> = { profile: 'Profile & links', projects: 'Projects', homelab: 'Homelab', cv: 'CV', productions: 'Productions', terminal: 'Terminal files' };

const panel = document.querySelector<HTMLElement>('[data-panel=content]')!;
const formBox = panel.querySelector<HTMLElement>('[data-content-form]')!;
const json = panel.querySelector<HTMLTextAreaElement>('[data-content-json]')!;
const saveBtn = panel.querySelector<HTMLButtonElement>('[data-content-save]')!;
const revertBtn = panel.querySelector<HTMLButtonElement>('[data-content-revert]')!;

const preview = panel.querySelector<HTMLElement>('[data-project-preview]')!;
const tabBar = panel.querySelector<HTMLElement>('[data-content-tabs]')!;

let name = '';
let part = ''; // the tab, or the project's slug
let model: any = null; // the file being edited, changed in place by the form
let view: 'form' | 'json' = 'form';
const out = () => JSON.stringify(model, null, 2) + '\n';
const dirty = () => !!model && (view === 'json' ? json.value : out()) !== files.get(name)?.text;
watchDirty(dirty);

export async function loadContent() {
  const list = (await call<{ files: RepoFile[] }>('/admin/content')).files;
  list.forEach((f) => files.set(f.name, f));
}

export function changed() {
  saveBtn.disabled = revertBtn.disabled = !dirty();
}

function show() {
  const f = files.get(name);
  panel.querySelector('[data-content-title]')!.textContent = NAMES[name] ?? name;
  if (!f) {
    formBox.replaceChildren();
    model = null;
    return say(`Couldn’t load ${name}.json.`, true);
  }
  model = JSON.parse(f.text);
  json.value = f.text;
  drawForm();
  changed();
}

// the form for where the hash points: a project or their list, a tab, or it all
function drawForm() {
  tabBar.hidden = true;
  preview.hidden = true; // a project's own screen shows it again
  panel.classList.toggle('is-projects', name === 'projects' && view === 'form');
  if (name === 'projects') return drawProjects(formBox, model, part, changed);
  if (!TABS.includes(name)) return formBox.replaceChildren(buildForm(model, HINTS, changed));
  const big = Object.keys(model).filter((k) => model[k] && typeof model[k] === 'object');
  const small = Object.keys(model).filter((k) => !big.includes(k));
  const tabs = [...(small.length ? [BASICS] : []), ...big];
  const at = tabs.includes(part) ? part : tabs[0];
  tabBar.hidden = view === 'json';
  tabBar.replaceChildren(...tabs.map((t) => el('a', { href: `#content/${name}/${t}`, 'aria-current': t === at ? 'true' : undefined, text: t.replace(/([A-Z])/g, ' $1').toLowerCase() })));
  formBox.replaceChildren(buildForm(model, HINTS, changed, at === BASICS ? small : [at]));
}

export function routeContent(sub: string) {
  const [next, to = ''] = sub.split('/');
  if (next === name && model) {
    if (to === part && formBox.childElementCount) return;
    part = to;
    if (view === 'form') drawForm();
    else setView('form');
    scrollTo(0, 0);
    return;
  }
  if (dirty() && !confirm(`Throw away the unsaved changes to ${NAMES[name] ?? name}?`)) {
    history.replaceState(null, '', `#content/${name}${part ? `/${part}` : ''}`);
    return;
  }
  name = next;
  part = to;
  formView();
  show();
}

// back to the form, without reading the json box (show() refills both)
function formView() {
  view = 'form';
  formBox.hidden = false;
  json.closest('label')!.hidden = true;
  panel.querySelectorAll('[data-content-view]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.contentView === 'form')));
}

function setView(next: 'form' | 'json') {
  if (next === view) return;
  if (next === 'form') {
    // the json may have been edited: the form follows it, if it parses
    try { model = JSON.parse(json.value); } catch { return say('That isn’t valid JSON yet, so the form can’t show it.', true); }
    view = 'form';
    drawForm();
  } else {
    json.value = out();
  }
  view = next;
  if (view === 'json') tabBar.hidden = preview.hidden = true;
  panel.classList.toggle('is-projects', name === 'projects' && view === 'form');
  formBox.hidden = view === 'json';
  json.closest('label')!.hidden = view === 'form';
  panel.querySelectorAll('[data-content-view]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.contentView === view)));
  changed();
}
panel.querySelectorAll<HTMLButtonElement>('[data-content-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.contentView as 'form' | 'json')));
json.addEventListener('input', changed);

revertBtn.addEventListener('click', () => {
  if (!confirm('Throw away your changes?')) return;
  formView();
  show();
});

// ctrl+s, like the post editor
panel.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (!saveBtn.disabled) saveBtn.click();
  }
});
let saving = false;
saveBtn.addEventListener('click', async () => {
  if (saving) return;
  const f = files.get(name)!;
  let text = view === 'json' ? json.value : out();
  try {
    text = JSON.stringify(JSON.parse(text), null, 2) + '\n';
  } catch {
    return say('That isn’t valid JSON.', true);
  }
  if (name === 'projects') {
    const wrong = checkProjects(JSON.parse(text));
    if (wrong) return say(wrong, true);
  }
  const saved = name;
  saving = true;
  try {
    const sha = await saveFile(f.path, { text }, f.sha);
    files.set(saved, { ...f, sha, text });
    // what's typed while it saved stays, as a change of its own
    changed();
    expectDeploy();
    say(`Saved ${NAMES[saved]}. The top bar says when it's live.`);
  } catch (e) {
    say(explain(e), true);
  } finally {
    saving = false;
  }
});
