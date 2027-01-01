// the rail's tree (SectionNav). top level is pages only; each folder lists
// its page's sections (the ids on that page, so a page that gains a section
// adds it here) and unfolds while you're on it. projects/ and writing/ also
// carry leaves: the page you're reading shows under them (a project, or a
// post older than the three listed), never all of them.
import { featured, archive, productions } from './profile';
import { getPosts } from './buildFs';

export type NavLink = { label: string; href: string };
export type NavFolder = {
  id: string;
  label: string;
  href: string;
  // sections of the folder's own page, or (writing/) pages under it
  children: NavLink[];
  // pages under the folder that show only while you're on them
  leaves?: NavLink[];
};
export type NavItem = NavLink | NavFolder;

// '@' and the curly apostrophe don't belong in an id
const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const orgId = (org: string) => slug(org);

export async function navTree(base: string): Promise<NavItem[]> {
  const posts = await getPosts();
  const post = (p: (typeof posts)[number]) => ({ label: p.data.title.toLowerCase(), href: `${base}blog/${p.id}/` });
  const orgs = [...new Set(productions.map((p) => p.org))];
  const on = (page: string, ids: [string, string][]) => ids.map(([id, label]) => ({ label, href: `${base}${page}#${id}` }));
  return [
    { label: 'about', href: `${base}#about` },
    {
      id: 'projects',
      label: 'projects/',
      href: `${base}projects/`,
      children: on('projects/', [['featured', 'featured'], ['everything-else', 'everything else']]),
      leaves: [...featured, ...archive].map((p) => ({ label: p.name.toLowerCase(), href: `${base}projects/${p.slug}/` })),
    },
    {
      id: 'homelab',
      label: 'homelab/',
      href: `${base}homelab/`,
      children: on('homelab/', [['pipeline', 'pipeline'], ['failure-drill', 'failure drill'], ['machines', 'machines']]),
    },
    {
      id: 'cv',
      label: 'cv/',
      href: `${base}cv/`,
      children: on('cv/', ['experience', 'education', 'leadership', 'awards', 'skills'].map((id) => [id, id])),
    },
    {
      id: 'productions',
      label: 'productions/',
      href: `${base}productions/`,
      children: on('productions/', orgs.map((o) => [orgId(o), o.toLowerCase().replace(/ school$/, '')])),
    },
    {
      id: 'writing',
      label: 'writing/',
      href: `${base}blog/`,
      children: posts.slice(0, 3).map(post),
      leaves: posts.slice(3).map(post),
    },
    {
      id: 'guestbook',
      label: 'guestbook/',
      href: `${base}guestbook/`,
      children: on('guestbook/', [['sign', 'sign'], ['wall', 'the wall'], ['messages', 'messages']]),
    },
    // no sections: nothing to unfold
    { id: 'stuff-i-saw', label: 'stuff-i-saw/', href: `${base}stuff-i-saw/`, children: [] },
  ];
}
