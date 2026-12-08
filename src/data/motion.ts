// how the site moves (see "pixel motion" in site.css): extras that stack on
// the stepped reveal, set on <html> as data-mx-* before first paint by the
// script at the top of Site.astro's body
export type Motion = {
  reveal: boolean; // headings and cards reveal on first scroll into view
  cursor: boolean; // block-cursor hover on links
  decode: boolean; // two characters of each heading flicker through glyphs
  pointer: boolean; // the mouse pointer is a square (css cursor images, fine pointers only)
};

export const defaults: Motion = { reveal: true, cursor: true, decode: true, pointer: true };
// the test site (PUBLIC_TEST=1, .github/workflows/test.yml) replays the boot
// on every load and shows a labelled sample visit count
export const testSite = import.meta.env.PUBLIC_TEST === '1';
