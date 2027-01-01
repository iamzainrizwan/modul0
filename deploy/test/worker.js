// the test site: static files, plus its own copy of the live cursors
// (api/src/live.js), so they can be tried before the api worker has them
import { Live, connect } from '../../api/src/live.js';
import { photo } from '../../api/src/photos.js';
export { Live };

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/photos/')) return photo(request, env, ctx);
    if (url.pathname !== '/live') return env.ASSETS.fetch(request);
    // host, not origin: wrangler dev is http
    let from = '';
    try {
      from = new URL(request.headers.get('origin') ?? '').host;
    } catch {}
    if (from !== url.host) return new Response('forbidden', { status: 403 });
    return connect(request, env);
  },
};
