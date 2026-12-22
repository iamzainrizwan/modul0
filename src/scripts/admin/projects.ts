// projects.json as a list you can search, then one project a screen with the
// site's own card beside it (components/ProjectPreview.tsx). the model is the
// one content.ts saves; this only edits it.
import type { Project } from '../../data/profile';
import { buildItem } from './form';
import { HINTS, files } from './content';
import { say, el, button } from './ui';

type Which = 'featured' | 'archive';
type Model = Record<Which, Project[]>;
const LISTS: Which[] = ['featured', 'archive'];
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
let query = '';
// a sibling of the form, never moved: it holds a react island
const preview = document.querySelector<HTMLElement>('[data-project-preview]')!;

export function checkProjects(m: Model): string {
  const seen = new Set<string>();
  for (const p of [...m.featured, ...m.archive]) {
    if (!SLUG.test(p.slug ?? '')) return `${p.name || 'A project'} needs a slug: lowercase letters, numbers and dashes.`;
    if (seen.has(p.slug)) return `Two projects have the slug ${p.slug}.`;
    if (!p.name?.trim()) return `${p.slug} needs a name.`;
    seen.add(p.slug);
  }
  return '';
}

export function drawProjects(box: HTMLElement, model: Model, slug: string, changed: () => void) {
  const all = LISTS.flatMap((which) => model[which].map((p) => ({ which, p })));
  const at = all.find((x) => x.p.slug === slug);
  if (slug && !at) {
    // a link to one that's gone, or a new one just reverted
    history.replaceState(null, '', '#content/projects');
    say(`There's no project called ${slug} now.`);
  }
  if (at) one(box, model, at.which, at.p, changed);
  else list(box, model, changed);
}

function list(box: HTMLElement, model: Model, changed: () => void) {
  const redraw = () => { changed(); draw(); };
  const rows = el('div', { class: 'pr-lists' });
  const search = el('input', { type: 'search', class: 'pr-q', placeholder: 'filter by name, stack or area', 'aria-label': 'Filter projects', autocomplete: 'off' });
  search.value = query;
  search.addEventListener('input', () => { query = search.value; draw(); });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') rows.querySelector<HTMLAnchorElement>('.pr-row a')?.click();
  });

  function draw() {
    const q = query.toLowerCase().trim();
    const fits = (p: Project) => !q || [p.name, p.slug, p.tagline, p.year, ...(p.stack ?? []), ...(p.areas ?? [])].join(' ').toLowerCase().includes(q);
    rows.replaceChildren(...LISTS.map((which) => {
      const items = model[which];
      const shown = items.filter(fits);
      const swap = (i: number, k: number) => {
        [items[i], items[k]] = [items[k], items[i]];
        redraw();
      };
      return el('section', { class: 'pr-list' },
        el('h2', { class: 'ad-sub', text: `${which} ` }, el('span', { text: q ? `${shown.length} of ${items.length}` : String(items.length) })),
        ...shown.map((p) => {
          const i = items.indexOf(p);
          const up = button('↑', () => swap(i, i - 1));
          const down = button('↓', () => swap(i, i + 1));
          up.setAttribute('aria-label', `Move ${p.name} up`);
          down.setAttribute('aria-label', `Move ${p.name} down`);
          up.disabled = i === 0 || !!q; // order means nothing in a filtered list
          down.disabled = i === items.length - 1 || !!q;
          return el('div', { class: 'pr-row' },
            el('a', { href: `#content/projects/${p.slug}` }, el('b', { text: p.name || p.slug }), el('span', { text: p.tagline ?? '' })),
            el('span', { class: `status status-${p.status}` }, el('span', { class: 'status-dot', 'aria-hidden': 'true' }), p.status),
            el('span', { class: 'pr-year', text: p.year }),
            el('span', { class: 'pr-tools' }, up, down),
          );
        }),
        ...(shown.length ? [] : [el('p', { class: 'ov-empty', text: 'None match.' })]),
      );
    }));
  }
  draw();

  const add = button('New project', () => {
    let slug = 'new-project';
    for (let n = 2; [...model.featured, ...model.archive].some((p) => p.slug === slug); n++) slug = `new-project-${n}`;
    const p = { slug, name: '', year: String(new Date().getFullYear()), tagline: '', summary: '', status: 'building', statusText: '', stack: [], areas: [], details: [] } as unknown as Project;
    model.archive.unshift(p);
    changed();
    location.hash = `content/projects/${slug}`;
  }, 'btn');
  box.replaceChildren(el('div', { class: 'pr-bar' }, search, add), rows);
}

function one(box: HTMLElement, model: Model, which: Which, p: Project, changed: () => void) {
  const items = model[which];
  const other: Which = which === 'featured' ? 'archive' : 'featured';
  const show = () => {
    window.modul0Project = { project: p, featured: which === 'featured' };
    window.dispatchEvent(new Event('modul0:project'));
  };
  const at = p.slug;
  let hash = `#content/projects/${at}`;
  const edited = () => {
    // keep the address on this project while its slug is being typed
    if (location.hash === hash && p.slug && `#content/projects/${p.slug}` !== hash) {
      hash = `#content/projects/${p.slug}`;
      history.replaceState(null, '', hash);
    }
    changed();
    show();
  };
  const i = items.indexOf(p);
  const step = (to: Project | undefined, text: string) => (to ? el('a', { class: 'text-btn', href: `#content/projects/${to.slug}`, text }) : '');
  const inTerminal = (() => { try { return p.slug in JSON.parse(files.get('terminal')!.text).projects; } catch { return false; } })();
  preview.hidden = false;
  box.replaceChildren(
    el('div', { class: 'pr-bar' },
      el('a', { class: 'text-btn', href: '#content/projects', text: '← all projects' }),
      step(items[i - 1], '↑ previous'), step(items[i + 1], '↓ next'),
      el('span', { class: 'pr-end' },
        button(which === 'featured' ? 'move to archive' : 'feature it', () => {
          items.splice(items.indexOf(p), 1);
          if (other === 'featured') model.featured.push(p);
          else model.archive.unshift(p);
          changed();
          one(box, model, other, p, changed);
        }),
        button('remove', () => {
          if (!confirm(`Remove ${p.name || p.slug}? It goes when you save.`)) return;
          items.splice(items.indexOf(p), 1);
          changed();
          location.hash = 'content/projects';
        }),
      ),
    ),
    ...(inTerminal ? [el('p', { class: 'adm-note' }, 'The terminal has its own lowercase copy of this one: ', el('a', { href: '#content/terminal/projects', text: 'edit it too' }), ' if the facts change.')] : []),
    buildItem(items as never, items.indexOf(p), which, HINTS, edited),
  );
  show();
}
