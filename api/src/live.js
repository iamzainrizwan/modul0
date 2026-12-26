// live cursors: one durable object holds everyone's websocket and passes
// pointer positions between people on the same page. used by the api worker
// and by the test site's own (deploy/test/worker.js).
//
// it keeps one thing: the last pointer path on each page, so someone on their
// own sees where the last visitor went. no ip, name or id is stored with it.
// what's abusable is capped: connections (in all and per ip), message size
// and rate, and every message is rebuilt from checked whole numbers, so
// nothing but positions can be passed on.
import { DurableObject } from 'cloudflare:workers';

const MAX = 200; // open connections
const PER_IP = 12; // a whole campus can share one
const RATE = 60; // messages per 5s from one connection (the page sends about 27)
const TRAIL_MAX = 400;
const TRAIL_MIN = 20;
const PAGES = 200; // paths with a trail kept
const PATH = /^\/[a-z0-9/_-]{0,100}$/;

const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const point = (p) => Array.isArray(p) && p.length === 3 && whole(p[0], 300) && whole(p[1], 1000) && whole(p[2], 1000);

// a checked message, or null
export function parse(raw) {
  if (typeof raw !== 'string' || raw.length > 12000) return null;
  let m;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  if (Array.isArray(m.p) && m.p.length && m.p.length <= 10 && m.p.every(point)) return { p: m.p };
  if (point(m.t)) return { t: m.t };
  if (Array.isArray(m.trail) && m.trail.length >= TRAIL_MIN && m.trail.length <= TRAIL_MAX) {
    let last = 0;
    for (const s of m.trail) {
      if (!Array.isArray(s) || !whole(s[0], 72000) || s[0] < last || !point(s.slice(1))) return null;
      last = s[0];
    }
    // long pauses are cut to a second, so a replay never just sits there
    let shift = 0;
    let prev = m.trail[0][0];
    return {
      trail: m.trail.map(([at, ...p], i) => {
        if (!i) shift = at;
        else if (at - prev > 20) shift += at - prev - 20;
        prev = at;
        return [at - shift, ...p];
      }),
    };
  }
  return null;
}

export class Live extends DurableObject {
  rate = new WeakMap();

  async fetch(request) {
    const path = new URL(request.url).searchParams.get('path') ?? '';
    if (request.headers.get('upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    if (!PATH.test(path)) return new Response('bad path', { status: 400 });
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    if (this.ctx.getWebSockets().length >= MAX || this.ctx.getWebSockets(`ip:${ip}`).length >= PER_IP) return new Response('full', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    // the ip is only a tag on the open connection: it goes when that does
    this.ctx.acceptWebSocket(server, [`ip:${ip}`, `path:${path}`]);
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), path });
    const others = this.count(path);
    const ghost = others > 1 ? undefined : await this.ctx.storage.get(`trail:${path}`);
    server.send(JSON.stringify({ n: others - 1, ...(ghost && { ghost }) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  room = (path) => this.ctx.getWebSockets(`path:${path}`).filter((w) => w.readyState === 1);
  // tells the others in the room how many there are, too
  count(path) {
    const room = this.room(path);
    for (const w of room) this.tell(w, { n: room.length - 1 });
    return room.length;
  }
  tell(ws, m) {
    try {
      ws.send(JSON.stringify(m));
    } catch {}
  }

  async webSocketMessage(ws, raw) {
    const now = Date.now();
    const r = this.rate.get(ws);
    if (!r || now - r.at > 5000) this.rate.set(ws, { at: now, n: 1 });
    else if (++r.n > RATE) return ws.close(1008, 'slow down');
    const m = parse(raw);
    if (!m) return ws.close(1008, 'no');
    const { id, path } = ws.deserializeAttachment();
    if (!m.trail) {
      for (const w of this.room(path)) if (w !== ws) this.tell(w, m.p ? { id, p: m.p } : { t: m.t });
      return;
    }
    const key = `trail:${path}`;
    if ((await this.ctx.storage.get(key)) === undefined && (await this.ctx.storage.list({ prefix: 'trail:', limit: PAGES })).size >= PAGES) return;
    await this.ctx.storage.put(key, m.trail);
  }
  webSocketClose(ws) {
    const { id, path } = ws.deserializeAttachment();
    const room = this.room(path).filter((w) => w !== ws);
    for (const w of room) this.tell(w, { n: room.length - 1, gone: id });
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}

// everyone's in one object: the site's small, and it's the caps' one place to count
export const connect = (request, env) => env.LIVE.get(env.LIVE.idFromName('site')).fetch(request);
