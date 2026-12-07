import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { satteri } from '@astrojs/markdown-satteri';
import figures from './src/data/figures.mjs';
import math from './src/data/math.mjs';

export default defineConfig({
  site: process.env.SITE ?? 'https://modul0.dev',
  base: process.env.BASE ?? '/',
  trailingSlash: 'always',
  // every internal link is fetched on hover, and the rail's links as soon as
  // they're on screen, so a click swaps pages without waiting on the network
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [react()],
  // images in posts: captions, #narrow, side by side (src/data/figures.mjs);
  // $latex$ and $$latex$$ as MathML (src/data/math.mjs)
  markdown: { processor: satteri({ features: { math: true }, hastPlugins: [figures, math] }) },
  // the guestbook admin grew into /admin/ (stats too); old bookmarks follow it
  redirects: { '/guestbook/admin/': '/admin/' },
});
