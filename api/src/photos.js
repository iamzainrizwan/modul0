// the stuff-i-saw photos, out of the r2 bucket: /photos/web/<id>.webp (1600px)
// and /photos/thumb/<id>.webp (480px high). shared with the test site's worker.
// copies are cached for a day, so a photo taken out of the bucket is gone
// everywhere within one.
const PATH = /^\/photos\/((?:web|thumb)\/[0-9a-f]{12}\.webp)$/;
const DAY = 86400;

export const photoKey = (pathname) => PATH.exec(pathname)?.[1] ?? null;

export async function photo(request, env, ctx) {
  const url = new URL(request.url);
  const key = photoKey(url.pathname);
  if (!key) return new Response('not found', { status: 404 });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method not allowed', { status: 405 });
  const cache = globalThis.caches?.default;
  const id = new Request(url.origin + url.pathname); // no query, so it can't be used to skip the cache
  const hit = await cache?.match(id);
  if (hit) return hit;
  const file = await env.PHOTOS.get(key);
  if (!file) return new Response('not found', { status: 404 });
  const res = new Response(file.body, {
    headers: {
      'content-type': 'image/webp',
      'content-length': String(file.size),
      'cache-control': `public, max-age=${DAY}`,
      etag: file.httpEtag,
      'x-content-type-options': 'nosniff',
    },
  });
  if (cache && request.method === 'GET') ctx.waitUntil(cache.put(id, res.clone()));
  return res;
}
