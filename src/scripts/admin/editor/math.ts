// the preview's half of src/data/math.mjs: $inline$ and $$block$$ latex as
// MathML, so the preview draws maths the way the built post does. keep the
// two in step (sätteri parses the $ syntax at build, these marked
// extensions do it here).
import temml from 'temml';
import type { MarkedExtension } from 'marked';

const mathml = (tex: string, displayMode: boolean) => temml.renderToString(tex, { displayMode, throwOnError: false });

export const math: MarkedExtension = {
  extensions: [
    {
      name: 'mathBlock',
      level: 'block',
      start: (src) => src.match(/^\$\$/m)?.index,
      tokenizer(src) {
        const m = /^\$\$[ \t]*\n?([\s\S]+?)\n?[ \t]*\$\$[ \t]*(?:\n+|$)/.exec(src);
        if (m) return { type: 'mathBlock', raw: m[0], text: m[1].trim() };
      },
      renderer: (t) => `<div class="math">${mathml(t.text, true)}</div>\n`,
    },
    {
      name: 'mathInline',
      level: 'inline',
      start: (src) => src.indexOf('$'),
      tokenizer(src) {
        const m = /^(\$\$?)(?!\$)((?:\\.|[^\\$])+?)\1(?!\$)/.exec(src);
        if (m) return { type: 'mathInline', raw: m[0], text: m[2].trim() };
      },
      renderer: (t) => mathml(t.text, false),
    },
  ],
};
