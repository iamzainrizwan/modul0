// the guestbook: reply in place, say a message needs no reply, or delete one
// message or everything from one poster
import { renderMessages, type Message } from '../guestbook';
import { call, explain } from './api';
import { doc, putDoc } from './docs';
import { say, el, button } from './ui';

export let messages: Message[] = [];
const panel = document.querySelector<HTMLElement>('[data-panel=guestbook]')!;
const list = panel.querySelector<HTMLOListElement>('[data-gb-list]')!;
let filter: 'all' | 'open' = 'open';
let replying: number | null = null;

const skipped = () => doc<number[]>('skipped', []);
export const unanswered = () => {
  const skip = new Set(skipped());
  return messages.filter((m) => !m.reply && !skip.has(m.id));
};

// poster is a short tag of the salted ip hash: same tag, same sender
export function show() {
  const open = unanswered();
  const shown = filter === 'open' ? open : messages;
  panel.querySelectorAll<HTMLButtonElement>('[data-gb-filter]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.gbFilter === filter));
    b.textContent = b.dataset.gbFilter === 'open' ? `unanswered ${open.length}` : `all ${messages.length}`;
  });
  renderMessages(list, shown, (m, li) => {
    li.id = `gb-${m.id}`;
    const row = el('p', { class: 'gb-del' });
    const n = messages.filter((x) => x.poster === m.poster).length;
    row.append(button(m.reply ? 'edit reply' : 'reply', () => { replying = m.id; show(); }));
    if (!m.reply) {
      const off = skipped().includes(m.id);
      row.append(button(off ? 'needs a reply after all' : 'no reply needed', () => skip(m, !off)));
    }
    row.append(button('delete', () => remove(m)));
    if (m.poster && n > 1) row.append(button(`delete all ${n} from ${m.poster}`, () => removePoster(m.poster!, n)));
    row.append(el('span', { class: 'gb-poster', text: `#${m.id}${m.poster ? ` · poster ${m.poster}` : ''}` }));
    li.append(replying === m.id ? replyForm(m) : row);
  });
  if (!shown.length && messages.length) list.replaceChildren(el('li', { class: 'gb-empty', text: 'All answered.' }));
}
panel.querySelectorAll<HTMLButtonElement>('[data-gb-filter]').forEach((b) =>
  b.addEventListener('click', () => { filter = b.dataset.gbFilter as typeof filter; replying = null; show(); }),
);

// #guestbook/12 opens on that message, ready to reply
export function routeGuestbook(sub: string) {
  const m = messages.find((x) => String(x.id) === sub);
  if (!m) return;
  if (!unanswered().includes(m)) filter = 'all';
  replying = m.id;
  show();
  document.getElementById(`gb-${m.id}`)?.scrollIntoView({ block: 'center' });
}

export async function loadGuestbook() {
  messages = (await call<{ messages: Message[] }>('/admin/messages')).messages;
  show();
}

function replyForm(m: Message) {
  const text = el('textarea', { rows: '3', maxlength: '500', 'aria-label': `Reply to ${m.name}` });
  text.value = m.reply ?? '';
  const form = el('form', { class: 'gb-answer' }, text,
    el('p', { class: 'gb-del' },
      el('button', { type: 'submit', class: 'btn btn-primary', text: 'Reply' }),
      button('cancel', () => { replying = null; show(); }),
      ...(m.reply ? [button('remove the reply', () => answer(m, ''))] : []),
    ),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (text.value.trim()) answer(m, text.value);
  });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); }
    if (e.key === 'Escape') { replying = null; show(); }
  });
  queueMicrotask(() => text.focus({ preventScroll: true }));
  return form;
}

async function skip(m: Message, on: boolean) {
  const live = new Set(messages.map((x) => x.id)); // forget the deleted ones
  const next = skipped().filter((id) => id !== m.id && live.has(id));
  if (on) next.push(m.id);
  try {
    await putDoc('skipped', next);
    show();
    say(on ? `Marked #${m.id} as needing no reply.` : `#${m.id} is back in unanswered.`);
  } catch (e) { say(explain(e), true); }
}

async function remove(m: Message) {
  if (!confirm(`Delete #${m.id} from ${m.name}?\n\n${m.message}`)) return;
  try {
    await call(`/messages/${m.id}`, { method: 'DELETE' });
    messages = messages.filter((x) => x.id !== m.id);
    show();
    say(`Deleted #${m.id}.`);
  } catch (e) { say(explain(e), true); }
}

async function removePoster(poster: string, n: number) {
  if (!confirm(`Delete all ${n} messages from poster ${poster}?`)) return;
  try {
    const { deleted } = await call(`/messages?poster=${poster}`, { method: 'DELETE' });
    messages = messages.filter((x) => x.poster !== poster);
    show();
    say(`Deleted ${deleted} from ${poster}.`);
  } catch (e) { say(explain(e), true); }
}

async function answer(m: Message, text: string) {
  try {
    const d = await call(`/messages/${m.id}/reply`, { method: 'PUT', body: JSON.stringify({ reply: text }) });
    m.reply = d.reply;
    m.replied = d.replied ?? null;
    replying = null;
    show();
    say(d.reply ? `Replied to #${m.id}.` : `Removed the reply on #${m.id}.`);
  } catch (e) { say(explain(e), true); }
}
