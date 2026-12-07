// latex in posts, drawn as MathML at build (astro.config.mjs turns on
// sätteri's math syntax and runs this; the admin preview does the same in
// src/scripts/admin/editor/math.ts). no js or fonts on the page: browsers
// draw MathML themselves.
//   $Ax \le b$          inline
//   $$ ... $$           a block, on its own lines
// a literal dollar sign next to another in the same paragraph needs \$
import temml from 'temml';

const has = (n, cls) => [].concat(n.properties?.className ?? []).includes(cls);
const text = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(text).join(''));
// a typo shows the source in place, it doesn't fail the deploy
const mathml = (tex, displayMode) => temml.renderToString(tex, { displayMode, throwOnError: false });
const raw = (value) => ({ type: 'raw', value });
// firefox won't scroll a <math> itself, so a wide block scrolls in a div
const block = (tex) => `<div class="math">${mathml(tex, true)}</div>`;

export default {
  name: 'math',
  element: {
    filter: ['pre', 'code'],
    visit(n, ctx) {
      if (n.tagName === 'pre') {
        const code = n.children.find((k) => k.type === 'element' && k.tagName === 'code');
        if (code && has(code, 'math-display')) ctx.replaceNode(n, raw(block(text(code))));
      } else if (has(n, 'math-inline')) {
        ctx.replaceNode(n, raw(mathml(text(n), false)));
      }
    },
  },
};
