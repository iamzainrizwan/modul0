// the admin dashboard: log in, then one panel at a time by the url hash
// (#posts, #posts/new, #posts/slug, #content/projects...)
import { setup, hasToken, login, call, explain } from './api';
import { fetchDocs } from './docs';
import { watchDeploys } from './deploy';
import { loadSchedule, drawSchedule } from './schedule';
import { setupKeys, leave } from './jump';
import { say } from './ui';
import { loadOverview } from './overview';
import { loadPosts, routePosts } from './posts';
import { loadContent, routeContent } from './content';
import { loadGuestbook, routeGuestbook, show as showGuestbook } from './guestbook';
import { openWall } from './wall';
import { loadStats } from './stats';

let ready = false;
let failed = new Set<string>();
let loaded = false;

function route() {
  const [first, ...rest] = location.hash.slice(1).split('/');
  const panel = first || 'overview';
  const sub = rest.join('/');
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = !ready || p.dataset.panel !== panel));
  document.querySelectorAll<HTMLAnchorElement>('.adm-nav a[href^="#"], .adm-bar a').forEach((a) => {
    const href = a.getAttribute('href')!.slice(1);
    const current = href === panel || `${panel}/${sub}/`.startsWith(`${href}/`);
    if (current) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.toggle('adm-editing', ready && panel === 'posts' && !!sub);
  if (!ready) return;
  if (panel === 'posts') routePosts(sub);
  if (panel === 'content') routeContent(sub || 'projects');
  if (panel === 'wall') openWall();
  // these are drawn from the others' data, so again each time they're opened
  if (panel === 'overview' && loaded) loadOverview(failed);
  if (panel === 'schedule' && loaded && !failed.has('schedule')) drawSchedule();
  if (panel === 'guestbook' && sub) routeGuestbook(sub);
}

async function open() {
  try {
    // a cheap admin call to check the token before showing anything
    await call('/admin/wall');
  } catch (e) {
    ready = false;
    route();
    return say(explain(e), true);
  }
  ready = true;
  document.body.classList.add('adm-in');
  say('');
  route();
  watchDeploys();
  // each panel loads on its own; one failing doesn't stop the rest
  const panels: [string, Promise<unknown>][] = [
    ['posts', loadPosts()], ['content', loadContent()], ['guestbook', loadGuestbook()], ['visits', loadStats()], ['schedule', fetchDocs().then(loadSchedule)],
  ];
  const results = await Promise.allSettled(panels.map(([, p]) => p));
  // a panel that didn't load says so, or an empty list reads like everything's gone
  const errors = results.flatMap((r, i) => (r.status === 'rejected' ? [`${panels[i][0]}: ${explain(r.reason)}`] : []));
  if (errors.length) say(`Couldn't load ${errors.join(' ')}`, true);
  failed = new Set(panels.flatMap(([name], i) => (results[i].status === 'rejected' ? [name] : [])));
  loaded = true;
  if (!failed.has('guestbook')) showGuestbook(); // now it knows which need no reply
  route();
}

export function start() {
  const form = document.querySelector<HTMLFormElement>('[data-login]')!;
  const api = form.dataset.api;
  if (!api) return;
  setup(api);
  const input = form.querySelector<HTMLInputElement>('input[name=token]')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    login(input.value.trim());
    input.value = '';
    open();
  });
  document.querySelector('[data-logout]')!.addEventListener('click', leave);
  setupKeys();
  window.addEventListener('hashchange', route);
  if (hasToken()) open();
  else route();
}
