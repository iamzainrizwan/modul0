// the guestbook + view counter api (api/, a cloudflare worker). set PUBLIC_API
// at build time to its url; without it the guestbook says it's offline and
// the counter stays hidden.
export const api: string = (import.meta.env.PUBLIC_API ?? '').replace(/\/$/, '');

// live cursors (src/scripts/play/live.ts): on the api, or the test site's own
export const live: string = api ? `${api}/live` : import.meta.env.PUBLIC_TEST === '1' ? '/live' : '';
