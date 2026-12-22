// the overview: what to pick up next. drafts to carry on with, what the
// schedule says is due, messages with no reply, visits and the last deploy
import { posts, drafts, startPost } from './posts';
import { unanswered } from './guestbook';
import { stats } from './stats';
import { schedule } from './schedule';
import { toWrite, dueIn } from './plan';
import { deploy, onDeploy } from './deploy';
import { parse } from '../frontmatter';
import { ago } from './time';
import { el, button, fmt, plural } from './ui';

const box = (name: string) => document.querySelector<HTMLElement>(`[data-ov=${name}]`)!;
const empty = (text: string) => el('p', { class: 'ov-empty', text });
const row = (href: string, title: string, meta: string) =>
  el('li', {}, el('a', { href }, el('b', { text: title }), el('span', { text: meta })));
const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;

// what didn't load, by panel: an empty tile would read as nothing to do
export function loadOverview(failed: Set<string>) {
  const put = (name: string, panel: string, ...kids: Node[]) =>
    box(name).replaceChildren(...(failed.has(panel) ? [empty('Couldn’t load this one.')] : kids));

  const mine = [...drafts].sort((a, b) => b.updated.localeCompare(a.updated));
  const shown = mine.slice(0, 6).map((d) => {
    const f = parse(d.text);
    return row(`#posts/${d.name}`, f.title || d.name, `${plural(wordsIn(f.body), 'word', 'words')} · edited ${ago(d.updated)}`);
  });
  const latest = [...posts].map((p) => ({ p, f: parse(p.text) })).sort((a, b) => b.f.date.localeCompare(a.f.date))[0];
  put('drafts', 'posts',
    mine.length ? el('ul', { class: 'ov-list' }, ...shown) : empty('No drafts on the go.'),
    ...(latest ? [el('p', { class: 'ov-foot' }, 'last published: ', el('a', { href: `#posts/${latest.p.name}`, text: latest.f.title || latest.p.name }))] : []),
  );

  const next = toWrite(schedule());
  const first = next[0];
  put('next', failed.has('posts') ? 'posts' : 'schedule',
    ...(first
      ? [
          el('p', { class: 'ov-big', text: first.title || first.slug }),
          el('p', { class: 'ov-meta', text: [first.due ? `write by ${first.due}, ${dueIn(first.due)}` : 'no due date', first.state].join(' · ') }),
          first.real
            ? el('a', { class: 'btn', href: `#posts/${first.slug}`, text: 'Carry on' })
            : button('Start writing', () => startPost(first), 'btn'),
          ...(next.length > 1 ? [el('p', { class: 'ov-meta' }, el('a', { href: '#schedule', text: `then ${next[1].title || next[1].slug}${next.length > 2 ? ` and ${next.length - 2} more` : ''}` }))] : []),
        ]
      : [el('p', { class: 'ov-big', text: 'Nothing due' }), el('a', { class: 'btn', href: '#schedule', text: 'Plan a post' })]),
  );

  const waiting = unanswered();
  put('messages', 'guestbook',
    waiting.length
      ? el('ul', { class: 'ov-list' }, ...waiting.slice(0, 4).map((m) => row(`#guestbook/${m.id}`, m.name, m.message)))
      : empty('All answered.'),
    ...(waiting.length > 4 ? [el('p', { class: 'ov-foot' }, el('a', { href: '#guestbook', text: `and ${waiting.length - 4} more` }))] : []),
  );

  if (stats && !failed.has('visits')) {
    const by = new Map(stats.daily.map((d) => [d.day, d.hits]));
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400_000).toISOString().slice(0, 10));
    const n = days.map((d) => by.get(d) ?? 0);
    const top = Math.max(1, ...n);
    const spark = el('span', { class: 'ov-spark', 'aria-hidden': 'true' }, ...n.map((v) => {
      const bar = el('i');
      bar.style.height = `${(v / top) * 100}%`;
      return bar;
    }));
    put('visits', 'visits',
      el('p', { class: 'ov-num', text: fmt(n.at(-1)!) }),
      el('p', { class: 'ov-meta', text: `page loads today · ${fmt(n.reduce((a, b) => a + b, 0))} in 14 days` }),
      spark,
    );
  } else put('visits', 'visits', empty('Couldn’t load this one.'));
  drawDeploy();
}

function drawDeploy() {
  const d = deploy();
  box('deploy').replaceChildren(
    el('p', { class: 'ov-num', 'data-state': d.state, text: d.text }),
    ...(d.title ? [el('p', { class: 'ov-meta', text: d.title })] : []),
    el('p', { class: 'ov-foot' }, el('a', { href: d.url, target: '_blank', rel: 'noopener', text: 'the run ↗' })),
  );
}
onDeploy(drawDeploy);
