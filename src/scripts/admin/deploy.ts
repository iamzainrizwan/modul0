// the site's deploys, from github's public api (the repo is public, so no
// token): the last one in the top bar and the overview, and after a save, how
// that save's own deploy is going. 60 reads an hour without a token, so it
// only polls while one is running, and only while the tab is on screen.
import { el } from './ui';
import { ago } from './time';

const REPO = 'iamzainrizwan/modul0';
const EVERY = 15_000;
const GIVE_UP = 3 * 60_000; // a save whose run never shows up
type Run = { id: number; status: string; conclusion: string | null; html_url: string; run_started_at: string; updated_at: string; head_sha: string; display_title: string };
export type Deploy = { state: 'live' | 'building' | 'waiting' | 'failed' | 'unknown'; text: string; title: string; url: string };

let run: Run | null = null;
let after: { id: number; at: number } | null = null; // a save is waiting for a run newer than this
let timer = 0;
let failed = false;
const watchers = new Set<(d: Deploy) => void>();

export function deploy(): Deploy {
  const url = run?.html_url ?? `https://github.com/${REPO}/actions`;
  if (after) return { state: 'waiting', text: 'deploy queued', title: 'your save', url };
  if (!run) return { state: 'unknown', text: failed ? 'deploys: no answer' : 'deploys…', title: '', url };
  const title = run.display_title;
  if (run.status !== 'completed') {
    const s = Math.max(0, Math.round((Date.now() - Date.parse(run.run_started_at)) / 1000));
    return { state: 'building', text: `building ${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`, title, url };
  }
  if (run.conclusion === 'success') return { state: 'live', text: `live ${ago(run.updated_at)}`, title, url };
  return { state: 'failed', text: 'deploy failed', title, url };
}

function show() {
  const d = deploy();
  const chip = document.querySelector<HTMLAnchorElement>('[data-deploy]')!;
  chip.hidden = false;
  chip.href = d.url;
  chip.title = d.title;
  chip.dataset.state = d.state;
  chip.replaceChildren(el('i', { 'aria-hidden': 'true' }), d.text);
  watchers.forEach((fn) => fn(d));
}

async function check() {
  clearTimeout(timer);
  if (document.visibilityState === 'hidden') return; // visibilitychange picks it up again
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/deploy.yml/runs?branch=main&per_page=5`, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    // a run cancelled by the next push isn't news: that push's run is
    const runs = ((await res.json()).workflow_runs as Run[]).filter((r) => r.conclusion !== 'cancelled');
    run = runs[0] ?? null;
    failed = false;
    if (after && ((run && run.id > after.id) || Date.now() - after.at > GIVE_UP)) after = null;
  } catch {
    failed = true;
  }
  show();
  if (after || (run && run.status !== 'completed')) timer = window.setTimeout(check, EVERY);
}

// a save was just committed: follow the deploy it starts
export function expectDeploy() {
  after = { id: run?.id ?? 0, at: Date.now() };
  if (!run) after = null; // nothing to tell it apart from: just look again soon
  show();
  clearTimeout(timer);
  timer = window.setTimeout(check, 5000);
}
export const onDeploy = (fn: (d: Deploy) => void) => watchers.add(fn);

export function watchDeploys() {
  check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (after || !run || run.status !== 'completed')) check();
  });
}
