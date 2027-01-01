import { useEffect, useRef, useState } from 'react';
import type { NavFolder, NavItem, NavLink } from '../data/nav';

// the rail's file tree (items from src/data/nav.ts). top level is pages
// only; the page you're on unfolds its sections, and scroll-spy only moves
// between those, never between pages. any folder opens by hand (the ▸/▾).
// numbers are the page's own section numerals (the outlined 01, 02... over
// each .section-head), which the digit keys jump to. on home only ~/ is lit.
//
// on narrow screens the tree is a menu that opens upwards from a bar fixed at
// the bottom (where you are, the terminal, menu); without js it sits in the
// page under the name instead.
//
// it lives in the rail, which the router keeps across page changes, so after
// each swap (astro:page-load) it works out the new page from the url.

const isFolder = (i: NavItem): i is NavFolder => 'children' in i;
const pathOf = (href: string) => href.split('#')[0];
const hashOf = (href: string) => href.split('#')[1];

export default function SectionNav({ items, base, path: initial }: { items: NavItem[]; base: string; path: string }) {
  const [path, setPath] = useState(initial);
  // the folder the current page belongs to: its href's path is the longest prefix of ours
  const folderOf = (p: string) =>
    items.filter(isFolder).reduce<NavFolder | undefined>((best, f) => (p.startsWith(f.href) && f.href.length > (best?.href.length ?? 0) ? f : best), undefined);
  const here = folderOf(path);
  const [open, setOpen] = useState<Set<string>>(() => new Set(here ? [here.id] : []));
  // the section in view (its id), and each section's numeral on this page
  const [current, setCurrent] = useState<string>();
  const [nums, setNums] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // the children of this page's folder that are sections on this very page
  const spied = here ? here.children.filter((c) => pathOf(c.href) === path && hashOf(c.href)) : [];
  const leaf = here?.leaves?.find((l) => l.href === path);

  useEffect(() => {
    const onLoad = () => {
      const p = location.pathname;
      setPath(p);
      const f = folderOf(p);
      setOpen(new Set(f ? [f.id] : []));
      setCurrent(undefined);
      setMenu(false);
    };
    document.addEventListener('astro:page-load', onLoad);
    return () => document.removeEventListener('astro:page-load', onLoad);
  }, [items]);

  // numerals and scroll-spy, for each page the router lands on
  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLElement>('main .section-head')];
    const sections = spied.map((c) => document.getElementById(hashOf(c.href))).filter(Boolean) as HTMLElement[];
    const n: Record<string, number> = {};
    for (const s of sections) {
      const i = heads.findIndex((h) => s === h || s.contains(h));
      if (i >= 0) n[s.id] = i + 1;
    }
    setNums(n);
    if (!sections.length) return;
    const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const io = new IntersectionObserver(
      (entries) => {
        if (atBottom()) return setCurrent(sections[sections.length - 1].id);
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-20% 0px -65% 0px' },
    );
    sections.forEach((s) => io.observe(s));
    // the last section is too short to reach the trigger line, so claim it at the bottom
    const onScroll = () => {
      if (atBottom()) setCurrent(sections[sections.length - 1].id);
      else if (sections[0].getBoundingClientRect().top > innerHeight * 0.2) setCurrent(undefined);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      removeEventListener('scroll', onScroll);
    };
  }, [path]);

  // the menu closes on esc, on a tap outside it, and when a link in it is followed.
  // opening it moves focus in (it comes before the bar in the tab order)
  useEffect(() => {
    if (!menu) return;
    nav.current?.querySelector<HTMLElement>('a[aria-current]:not(.tree-root), a[aria-current], a')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenu(false);
      bar.current?.querySelector<HTMLElement>('.mbar-menu')?.focus();
    };
    const tap = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!nav.current?.contains(t) && !bar.current?.contains(t)) setMenu(false);
    };
    addEventListener('keydown', key);
    addEventListener('pointerdown', tap);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('pointerdown', tap);
    };
  }, [menu]);

  const toggle = (id: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const label = (l: string) => (
    <>
      {l.replace(/\/$/, '')}
      {l.endsWith('/') && <span className="tree-slash">/</span>}
    </>
  );
  const num = (n?: number) => n !== undefined && <span className="tree-n" aria-hidden="true">{String(n).padStart(2, '0')}</span>;

  const child = (c: NavLink, page: boolean) => {
    const id = hashOf(c.href);
    const spy = id && pathOf(c.href) === path;
    const cur = page ? (c.href === path ? 'page' : undefined) : spy && current === id ? 'location' : undefined;
    return (
      <li key={c.href}>
        <a href={c.href} aria-current={cur} className={page && c.href === path ? 'tree-leaf' : undefined}>
          {c.label}
          {spy && num(nums[id])}
        </a>
      </li>
    );
  };

  // where you are, for the bar: ~/cv/education, ~/projects/wiremux
  const where = (() => {
    if (!here) return '~/';
    const sec = spied.find((c) => hashOf(c.href) === current);
    const leafHere = leaf ?? (here.id === 'writing' ? here.children.find((c) => c.href === path) : undefined);
    return `~/${here.label}${leafHere?.label ?? sec?.label ?? ''}`;
  })();

  return (
    <>
      <nav className={`tree${menu ? ' is-menu-open' : ''}`} id="site-tree" aria-label="Site" ref={nav} onClick={(e) => (e.target as HTMLElement).closest('a') && setMenu(false)}>
        <a className="tree-root" href={base} aria-current={path === base ? 'page' : undefined}>
          ~/
        </a>
        <ul>
          {items.map((i) => {
            if (!isFolder(i)) {
              return (
                <li key={i.href}>
                  <a href={i.href}>{label(i.label)}</a>
                </li>
              );
            }
            const isOpen = open.has(i.id);
            const pages = i.id === 'writing';
            const extra = i === here && leaf ? [leaf] : [];
            return (
              <li key={i.id} className={`tree-group${isOpen ? ' is-open' : ''}${i === here ? ' is-here' : ''}`}>
                <a className="tree-dir" href={i.href} aria-current={path === i.href ? 'page' : undefined}>
                  <span className="tree-tw" aria-hidden="true">{!i.children.length ? '·' : isOpen ? '▾' : '▸'}</span>
                  {label(i.label)}
                </a>
                {i.children.length > 0 && <button
                  type="button"
                  className="tree-toggle js-only"
                  aria-expanded={isOpen}
                  aria-controls={`tree-${i.id}`}
                  aria-label={`${i.label.replace(/\/$/, '')} ${pages ? 'posts' : 'sections'}`}
                  onClick={() => toggle(i.id)}
                />}
                {i.children.length > 0 && <ul id={`tree-${i.id}`}>
                  {i.children.map((c) => child(c, pages))}
                  {extra.map((c) => child(c, true))}
                </ul>}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mbar js-only" ref={bar}>
        <button type="button" className="mbar-where" onClick={() => scrollTo(0, 0)} aria-label={`${where}: back to the top`}>
          {where}
        </button>
        <a className="mbar-term" href={`${base}terminal/`} data-open-terminal data-astro-reload aria-label="Open the terminal">
          &gt;_
        </a>
        <button type="button" className="mbar-menu" aria-expanded={menu} aria-controls="site-tree" onClick={() => setMenu((m) => !m)}>
          menu <span aria-hidden="true">{menu ? '▾' : '▴'}</span>
        </button>
      </div>
    </>
  );
}
