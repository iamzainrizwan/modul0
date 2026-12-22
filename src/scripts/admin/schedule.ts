// the post schedule: what goes up when, edited in place and kept in d1 (the
// repo is public). the logic is in plan.ts
import { posts, drafts, startPost } from './posts';
import { doc, putDoc } from './docs';
import { explain } from './api';
import { parse } from '../frontmatter';
import { resolve, toWrite, dueIn, slugify, fromMarkdown, EMPTY, type Row, type Schedule, type Known, type Shown } from './plan';
import { say, el, button, watchDirty, plural } from './ui';

const OLD = 'post-schedule'; // the draft the schedule was kept in before this panel
let plan: Schedule = EMPTY;
let timer = 0;
let unsaved = false;
let stuck = false; // a save was refused: stop, so nothing newer is overwritten

const panel = document.querySelector<HTMLElement>('[data-panel=schedule]')!;
const body = panel.querySelector<HTMLElement>('[data-plan-rows]')!;
const status = panel.querySelector<HTMLElement>('[data-plan-state]')!;
const notes = panel.querySelector<HTMLTextAreaElement>('[data-plan-notes]')!;

const known = (): Known[] => [
  ...drafts.map((d) => ({ d, live: false })),
  ...posts.map((d) => ({ d, live: true })),
].map(({ d, live }) => {
  const f = parse(d.text);
  return { slug: d.name, title: f.title, date: f.date, live };
});
export const schedule = (): Shown[] => resolve(plan.rows, known());

export function loadSchedule() {
  plan = structuredClone(doc<Schedule>('schedule', EMPTY));
  // soonest first when it loads; edits don't move rows under your hands
  const order = new Map(toWrite(schedule()).map((r, i) => [r.slug, i]));
  plan.rows.sort((a, b) => (order.get(a.slug) ?? 999) - (order.get(b.slug) ?? 999) || b.date.localeCompare(a.date));
  notes.value = plan.notes;
  notes.disabled = false;
  panel.querySelectorAll<HTMLButtonElement>('[data-plan-add]').forEach((b) => (b.disabled = false));
}

async function save() {
  clearTimeout(timer);
  if (stuck || !unsaved) return;
  unsaved = false;
  status.textContent = 'saving…';
  try {
    await putDoc('schedule', plan);
    if (!unsaved) status.textContent = 'saved';
  } catch (e) {
    unsaved = stuck = true;
    status.textContent = 'not saved';
    say(explain(e), true);
  }
}
function changed() {
  unsaved = true;
  if (!stuck) status.textContent = 'unsaved';
  clearTimeout(timer);
  timer = window.setTimeout(save, 800);
}
watchDirty(() => unsaved);
panel.addEventListener('focusout', () => unsaved && save());

export function drawSchedule() {
  const rows = schedule();
  // each field has its own label, so the heads are only for the eye
  const heads = el('div', { class: 'pl-row pl-head', 'aria-hidden': 'true' }, ...['write by', 'title', 'slug', 'post date', 'state', ''].map((text) => el('span', { text })));
  body.replaceChildren(...(rows.length ? [heads] : []), ...rows.map((r, i) => line(r, plan.rows[i])));
  if (!rows.length) body.append(el('p', { class: 'ov-empty', text: 'Nothing planned yet.' }));
  const left = toWrite(rows).length;
  if (!unsaved) status.textContent = `${left} to write`;
  offers(rows);
}

function line(r: Shown, row: Row): HTMLElement {
  const input = (key: keyof Row, label: string, type: string) => {
    const n = el('input', { type, value: row[key], 'aria-label': `${label}, ${r.title || r.slug || 'new row'}`, autocomplete: 'off', spellcheck: type === 'text' && key === 'title' ? 'true' : 'false' });
    n.addEventListener('input', () => {
      row[key] = key === 'slug' ? slugify(n.value) : n.value;
      changed();
    });
    return n;
  };
  const cell = (cls: string, label: string, ...kids: (Node | string)[]) => el('div', { class: `pl-c pl-${cls}` }, el('span', { class: 'pl-l', text: label }), ...kids);
  const due = input('due', 'write by', 'date');
  const left = el('span', { class: 'pl-in', text: r.state === 'live' ? '' : dueIn(row.due) });
  due.addEventListener('input', () => {
    left.textContent = r.state === 'live' ? '' : dueIn(row.due);
    left.classList.toggle('late', left.textContent.endsWith('late'));
  });
  left.classList.toggle('late', left.textContent!.endsWith('late'));
  const slug = input('slug', 'slug', 'text');
  // a slug that's a real post or draft pulls its title, date and state in
  slug.addEventListener('change', () => { slug.value = row.slug; drawSchedule(); });
  const title = input('title', 'title', 'text');
  title.addEventListener('change', () => {
    if (!row.slug && row.title) { row.slug = slugify(row.title); changed(); drawSchedule(); }
  });
  return el('div', { class: 'pl-row', 'data-state': r.state },
    cell('due', 'write by', due, left),
    cell('title', 'title', r.real ? el('a', { href: `#posts/${r.slug}`, text: r.title || r.slug }) : title),
    cell('slug', 'slug', slug),
    cell('date', 'post date', r.real ? el('span', { class: 'pl-fixed', text: r.date }) : input('date', 'post date', 'date')),
    cell('state', 'state', el('span', { class: 'pl-state', text: r.state })),
    el('div', { class: 'pl-c pl-tools' },
      r.real ? el('a', { class: 'text-btn', href: `#posts/${r.slug}`, text: 'open' }) : button('write', () => startPost(row)),
      button('remove', () => {
        if (!confirm(`Take ${r.title || r.slug || 'this row'} off the schedule? ${r.real ? 'The post itself stays.' : ''}`)) return;
        plan.rows.splice(plan.rows.indexOf(row), 1);
        changed();
        drawSchedule();
      }),
    ),
  );
}

// drafts that aren't planned, and the old schedule draft to bring across
function offers(rows: Shown[]) {
  const box = panel.querySelector<HTMLElement>('[data-plan-offers]')!;
  const planned = new Set(rows.map((r) => r.slug));
  const loose = drafts.filter((d) => !planned.has(d.name) && d.name !== OLD);
  const old = drafts.find((d) => d.name === OLD);
  box.replaceChildren(
    ...(old && !plan.rows.length && !plan.notes ? [el('p', {}, 'Your schedule is still in the post-schedule draft. ', button('Bring it in', () => bring(old.text)))] : []),
    ...(loose.length
      ? [el('p', {}, `${plural(loose.length, 'draft isn’t', 'drafts aren’t')} on here: `, ...loose.map((d) => button(`+ ${d.name}`, () => {
          plan.rows.push({ slug: d.name, title: parse(d.text).title, date: '', due: '' });
          changed();
          drawSchedule();
        })))]
      : []),
  );
  box.hidden = !box.childElementCount;
}

function bring(text: string) {
  const got = fromMarkdown(parse(text).body);
  plan = got;
  notes.value = got.notes;
  changed();
  drawSchedule();
  say(`Brought in ${plural(got.rows.length, 'row', 'rows')}. Check them against the draft, then delete it.`);
}

notes.addEventListener('input', () => { plan.notes = notes.value; changed(); });
panel.querySelector('[data-plan-add]')!.addEventListener('click', () => {
  plan.rows.push({ slug: '', title: '', date: '', due: '' });
  changed();
  drawSchedule();
  body.querySelector<HTMLInputElement>('.pl-row:last-child .pl-title input')?.focus();
});
