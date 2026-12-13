// the latest guestbook messages, read at build time for home's ticker and
// guestbook tile, so they're on the page without js. the page refreshes them
// live where the api allows it (modul0.dev). the test site has no api of its
// own and the worker only answers the live site's origin in a browser, so its
// build reads the live api directly (server side, no cors) to have real ones.
import { api } from './api';
import { testSite } from './motion';

export interface Message {
  name: string;
  message: string;
  created: string;
}

const LIVE = 'https://modul0-api.modul0.workers.dev';

export async function recentMessages(): Promise<Message[]> {
  const src = api || (testSite ? LIVE : '');
  if (!src) return [];
  try {
    const r = await fetch(`${src}/messages`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const { messages } = (await r.json()) as { messages: Message[] };
    return messages.map(({ name, message, created }) => ({ name, message, created }));
  } catch {
    return [];
  }
}
