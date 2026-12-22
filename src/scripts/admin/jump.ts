// the page's keys: / (or the top bar's button) jumps to any panel, post,
// draft, project or bit of content, and 1 to 8 go to the numbered panels.
// off while typing, and with the site's own "turn page keys off" setting
import { rank, type SiteLink } from './editor/picker';
import { posts, drafts } from './posts';
import { files } from './content';
import { logout } from './api';
import { parse } from '../frontmatter';
import { el } from './ui';

const dlg = document.querySelector<HTMLDialogElement>('[data-jump-dlg]')!;
const q = dlg.querySelector<HTMLInputElement>('input')!;
const list = dlg.querySelector<HTMLUListElement>('ul')!;
let items: SiteLink[] = [];
let active = 0;

function places(): SiteLink[] {
  const nav = [...document.querySelectorAll<HTMLAnchorElement>('.adm-nav a[href^="#"]')].map((a) => ({ path: a.getAttribute('href')!, title: a.dataset.name!, kind: 'page' }));
  const post = (live: boolean) => (p: { name: string; text: string }) => ({ path: `#posts/${p.name}`, title: parse(p.text).title || p.name, kind: 'post', hint: live ? 'live post' : 'draft' });
  const json = (name: string) => { try { return JSON.parse(files.get(name)!.text); } catch { return {}; } };
  const { featured = [], archive = [] } = json('projects');
  const parts = (name: string) => Object.entries(json(name)).filter(([, v]) => v && typeof v === 'object').map(([k]) => ({ path: `#content/${name}/${k}`, title: `${name}: ${k.replace(/([A-Z])/g, ' $1').toLowerCase()}`, kind: 'section' }));
  return [
    { path: '#posts/new', title: 'new post', kind: 'page' },
    ...nav,
    ...drafts.map(post(false)),
    ...posts.map(post(true)),
    ...[...featured, ...archive].map((p: { slug: string; name: string; tagline: string }) => ({ path: `#content/projects/${p.slug}`, title: p.name, kind: 'project', hint: p.tagline })),
    ...['cv', 'homelab', 'terminal'].flatMap(parts),
    { path: 'logout', title: 'log out', kind: 'section' },
  ];
}

function draw() {
  items = rank(places(), q.value);
  active = 0;
  list.replaceChildren(...items.map((l, i) => {
    const li = el('li', { id: `jump-${i}`, role: 'option', 'aria-selected': String(i === 0) },
      el('span', { class: 'md-pick-kind', text: l.hint === 'draft' ? 'draft' : l.path === 'logout' ? '' : l.kind === 'page' ? 'go' : l.kind }), el('span', { class: 'md-pick-title', text: l.title }));
    li.addEventListener('click', () => go(l));
    return li;
  }));
  if (!items.length) list.append(el('li', { class: 'ov-empty', text: 'Nothing matches.' }));
  move(0);
}
function move(by: number) {
  if (!items.length) return q.removeAttribute('aria-activedescendant');
  active = (active + by + items.length) % items.length;
  [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  list.children[active].scrollIntoView({ block: 'nearest' });
  q.setAttribute('aria-activedescendant', `jump-${active}`);
}
function go(l: SiteLink | undefined) {
  if (!l) return;
  dlg.close();
  if (l.path === 'logout') return leave();
  location.hash = l.path.slice(1);
}
export function leave() {
  logout();
  location.hash = '';
  location.reload();
}

export function openJump() {
  if (dlg.open || !document.body.classList.contains('adm-in')) return;
  q.value = '';
  draw();
  dlg.showModal();
  q.focus();
}
q.addEventListener('input', draw);
q.addEventListener('keydown', (e) => {
  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key] ?? (e.ctrlKey ? { n: 1, p: -1, j: 1, k: -1 }[e.key] : undefined);
  if (by) { e.preventDefault(); move(by); }
  if (e.key === 'Enter') { e.preventDefault(); go(items[active]); }
});
dlg.addEventListener('click', (e) => e.target === dlg && dlg.close()); // the backdrop

export function setupKeys() {
  document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', openJump));
  let off = false;
  try { off = localStorage.getItem('modul0-keys') === 'off'; } catch {}
  if (off) return;
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !document.body.classList.contains('adm-in')) return;
    if ((e.target as Element).closest?.('input, textarea, select, [contenteditable=true], [role=application]') || document.querySelector('dialog[open]')) return;
    if (e.key === '/') {
      e.preventDefault();
      return openJump();
    }
    const a = document.querySelector<HTMLAnchorElement>(`.adm-nav a[data-key="${CSS.escape(e.key)}"]`);
    if (a) {
      e.preventDefault();
      a.click();
    }
  });
}
