import { useEffect, useState } from 'react';
import type { Project } from '../data/profile';
import { ArchiveCard, Featured } from './ProjectExplorer';

// the admin's project form, seen on the site's own card: the same components
// projects/ uses, so it can't drift. the form (src/scripts/admin/projects.ts)
// leaves the project on window.modul0Project and says so with an event.
export type Previewed = { project: Project; featured: boolean };
declare global {
  interface Window { modul0Project?: Previewed }
}

export default function ProjectPreview() {
  const [now, set] = useState<Previewed | undefined>(undefined);
  useEffect(() => {
    // a copy: the form edits the project in place
    const read = () => set(window.modul0Project && structuredClone(window.modul0Project));
    read();
    window.addEventListener('modul0:project', read);
    return () => window.removeEventListener('modul0:project', read);
  }, []);
  // something to see, or client:visible has nothing to wait for
  if (!now) return <p className="tile full">…</p>;
  const { project: p, featured } = now;
  return featured ? <Featured key={p.slug} p={p} /> : <ul className="cards"><ArchiveCard key={p.slug} p={p} i={0} wipe={false} /></ul>;
}
