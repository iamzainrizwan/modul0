// html from the peel editor or another window, made inert before it goes on
// the page: this origin also holds the admin, so no scripts, handlers, forms
// or frames, whatever someone's been talked into pasting
const DROP = 'script, style, link, meta, base, iframe, frame, object, embed, form, input, textarea, select, button, astro-island, animate, set, animateTransform, animateMotion, foreignObject';
const URLS = ['href', 'src', 'xlink:href', 'action', 'formaction', 'srcset', 'poster', 'data', 'ping'];

export function clean(html: string): DocumentFragment {
  const t = document.createElement('template');
  t.innerHTML = html;
  t.content.querySelectorAll(DROP).forEach((n) => n.remove());
  // <template> contents aren't reached by querySelectorAll
  t.content.querySelectorAll('template').forEach((n) => n.remove());
  for (const el of t.content.querySelectorAll('*')) {
    for (const { name, value } of [...el.attributes]) {
      const n = name.toLowerCase();
      if (n.startsWith('on') || n === 'srcdoc') el.removeAttribute(name);
      else if (URLS.includes(n)) {
        // http(s), mailto and relative urls only
        try {
          if (!['http:', 'https:', 'mailto:'].includes(new URL(value, location.href).protocol)) el.removeAttribute(name);
        } catch {
          el.removeAttribute(name);
        }
      }
    }
  }
  return t.content;
}
