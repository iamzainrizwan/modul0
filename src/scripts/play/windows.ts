// other modul0 windows in this browser, over a BroadcastChannel: no server.
// a page can't ask where its window is on wayland (or with fingerprinting
// protection on), so the layout is learned from the mouse: out of one window
// on the right and into another on the left means they're side by side. until
// then, with only one other window, either edge leads to it.
export type Side = 'left' | 'right';
export type Tile = {
  html: string;
  w: number;
  h: number;
  s: number; // drawn at this scale
  pw: number; // its poster's width, so its columns come out the same
  css: { href?: string; text?: string }[];
  home: { win: string; key: number };
};
export type Throw = { side: Side; y: number; v: { x: number; y: number }; a: number; av: number; tile: Tile };
type Msg = { from: string; to?: string } & (
  | { k: 'hi' | 'yo' | 'bye' | 'recall' }
  | { k: 'out' | 'link'; side: Side }
  | { k: 'throw'; n: number; t: Throw }
  | { k: 'got'; n: number }
  | { k: 'home'; key: number }
);

export const me = Math.random().toString(36).slice(2);
const flip = (s: Side): Side => (s === 'left' ? 'right' : 'left');
const peers = new Set<string>();
const link: Partial<Record<Side, string>> = {};
const waiting = new Map<number, (ok: boolean) => void>();
let bc: BroadcastChannel | undefined;
let n = 0;
let lastOut: { from: string; side: Side; at: number } | undefined;

type Handlers = {
  thrown: (t: Throw) => void;
  home: (key: number) => void; // a tile of ours is coming back
  recall: (win: string) => void; // that window wants its tiles
  peers: (n: number) => void;
};
let on: Handlers;

type Body<T> = T extends unknown ? Omit<T, 'from'> : never;
const send = (m: Body<Msg>) => bc?.postMessage({ ...m, from: me });
const forget = (id: string) => {
  peers.delete(id);
  for (const s of ['left', 'right'] as const) if (link[s] === id) delete link[s];
};
const join = (id: string, side: Side) => {
  forget(id);
  peers.add(id);
  link[side] = id;
};

export const count = () => peers.size;
export const beyond = (side: Side): string | undefined => {
  if (link[side]) return link[side];
  const [only] = peers;
  return peers.size === 1 && link[flip(side)] !== only ? only : undefined;
};
export const recall = () => send({ k: 'recall' });
export const sendHome = (win: string, key: number) => send({ k: 'home', to: win, key });
// resolves false if nobody caught it (a window that went away without saying)
export function toss(to: string, t: Throw): Promise<boolean> {
  const id = ++n;
  return new Promise((done) => {
    const timer = window.setTimeout(() => {
      waiting.delete(id);
      forget(to);
      on.peers(peers.size);
      done(false);
    }, 600);
    waiting.set(id, (ok) => {
      clearTimeout(timer);
      waiting.delete(id);
      join(to, flip(t.side));
      done(ok);
    });
    send({ k: 'throw', to, n: id, t });
  });
}

export function watch(handlers: Handlers) {
  if (bc || typeof BroadcastChannel === 'undefined') return;
  on = handlers;
  bc = new BroadcastChannel('modul0-windows');
  bc.onmessage = ({ data: m }: MessageEvent<Msg>) => {
    if (m.to && m.to !== me) return;
    const before = peers.size;
    if (m.k === 'bye') forget(m.from);
    else if (m.k === 'hi' || m.k === 'yo') {
      // a background tab isn't a window you can throw things into
      if (document.hidden) return;
      peers.add(m.from);
      if (m.k === 'hi') send({ k: 'yo', to: m.from });
    } else if (m.k === 'out') lastOut = { from: m.from, side: m.side, at: Date.now() };
    else if (m.k === 'link') {
      join(m.from, m.side);
    } else if (m.k === 'throw') {
      send({ k: 'got', to: m.from, n: m.n });
      // that settles the layout, so a hard throw meets a wall on the far side
      // instead of going straight through and round again
      join(m.from, m.t.side);
      on.thrown(m.t);
    } else if (m.k === 'got') waiting.get(m.n)?.(true);
    else if (m.k === 'home') on.home(m.key);
    else if (m.k === 'recall') on.recall(m.from);
    if (peers.size !== before) on.peers(peers.size);
  };

  const near = (x: number): Side | undefined => (x < 40 ? 'left' : x > innerWidth - 40 ? 'right' : undefined);
  const html = document.documentElement;
  html.addEventListener('mouseleave', (e) => {
    const side = near(e.clientX);
    if (side) send({ k: 'out', side });
  });
  html.addEventListener('mouseenter', (e) => {
    const o = lastOut;
    lastOut = undefined;
    if (!o || Date.now() - o.at > 1200 || near(e.clientX) !== flip(o.side)) return;
    join(o.from, flip(o.side));
    send({ k: 'link', to: o.from, side: o.side });
  });

  const hello = () => !document.hidden && send({ k: 'hi' });
  const bye = () => {
    send({ k: 'bye' });
    [...peers].forEach(forget);
    on.peers(0);
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? bye() : hello()));
  window.addEventListener('pagehide', bye);
  window.addEventListener('pageshow', (e) => e.persisted && hello());
  hello();
}
