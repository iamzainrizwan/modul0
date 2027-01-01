# CLAUDE.md

modul0: Zain's portfolio + blog. Astro 7 with React islands, fully static,
deployed to GitHub Pages by `.github/workflows/deploy.yml` on push to `main`.
Its `notify` job pings Discord (`DISCORD_WEBHOOK` repo secret) once a push
that changed posts or `src/data/content/` is live, or when a deploy fails.
Live at https://modul0.dev (GitHub Pages custom domain, DNS at name.com).

Look: brutalist AMOLED + purple (`src/styles/tokens.css`). Dark is the
default for everyone, whatever the browser prefers; light (ink on paper,
deeper purple) is opt-in via the rail toggle or `theme light` in the terminal,
saved per browser (`src/scripts/theme.ts`), set before paint by the body
scripts in Site.astro and Terminal.astro and carried across router swaps.
Colours only via tokens: `--void` is the paper, `--white` the ink. Zain's rules: square corners only (no border-radius anywhere), serif
or monospace fonts only (Newsreader for reading/display, IBM Plex Mono for
ui/terminal, never sans-serif), loud but minimal: hard 2px rules, hard offset
shadows, solid purple blocks, no blur or glow. Spacing sits on a 4px grid
(2px for hairlines) and font sizes on one scale, both written at the top of
`tokens.css`: new css picks from them, not in-between values.

## Accuracy is the top rule

Recruiters read this. Every claim in `src/data/profile.ts` must trace to a
source: the current CV (vault `cv/bsc/cv-master.tex`, never its `% DREAM`
blocks), LinkedIn, the GitHub profile README, a project's own
README, or something Zain confirmed. The header comment in `profile.ts` lists
conflicts Zain has already resolved (degree wording, Uber result, CTFs) - keep
those. When sources disagree, ask; don't pick one.

The downloadable CV PDF is on hold until Zain supplies a site-specific CV. Don't
export `cv-master.tex` (it's a bullet store); the master is a source for facts only.

## Layout

- `src/data/profile.ts` - all site content (projects, homelab, experience,
  education, leadership, awards, skills...). Edit content here, not in pages.
  Strings may contain `[text](url)` links, rendered by `src/data/inline.ts`
  (Astro: `set:html={inline(x)}`, React: `dangerouslySetInnerHTML`). Link
  claims to their evidence wherever it exists (a writeup, the source file, a
  report), and check every URL resolves.
- `src/data/fs.ts` - the terminal's files, same facts in a lowercase voice.
  Deliberately separate from profile.ts: update both when facts change.
- `src/data/buildFs.ts` - `getPosts()` (drafts shown in dev only) and
  `buildFs()`, fs.ts + rendered posts + the build log for the client-side
  terminal. The drop-down fetches it as `/fs.json` (`src/pages/fs.json.ts`)
  and dynamic-imports the engine and eggs on its first open (hovering a
  terminal link warms it): none of it is on the page until then. Only
  `/terminal/` inlines it. Keep it that way: inlined, it was a third of every page.
- `src/layouts/Site.astro` - the one site layout: sticky rail (file-tree nav,
  now/uptime/visits, links, terminal button) + content. `boot` prop plays the
  boot animation (home only); `noindex` for the admin page. Nav
  (`SectionNav`, tree in `src/data/nav.ts`): the rail lists pages only.
  The page you're on unfolds its sections (▸/▾; any folder opens by hand)
  and scroll-spy only moves between those; their numbers are the page's
  own numerals, read from its `.section-head`s. On home only `~/` is lit.
  projects/ unfolds featured and everything else plus the project you're
  reading; writing/ the 3 newest posts plus the one you're reading if
  older. A page that gains a section adds its id in nav.ts. Under 1000px
  the name scrolls away and a bar fixed at the bottom (where you are, tap
  for top; the terminal; menu) opens the same tree upwards, clear of the
  safe-area inset; without js the tree sits under the name.
- The poster (`src/styles/poster.css`): every page except `/terminal/`, 404,
  admin and the fl4g page is one `<div class="poster">` (posts and project
  pages: `<article class="poster">`) of `.tile`s on a 12-column grid whose
  2px gaps show the ink as rules. Sections are subgrids, so tiles line up
  across the page; span helpers `.c3`-`.c9`/`.full`, purple `.pu`, ink `.wh`,
  `.lab` (a `$ command` label), `.more-l`, `.strip` (facts), `a.tile`
  (whole tile turns purple). Lists that can end on a short row stretch the
  last tile (`nth-child(3n+1):last-child`). Each page opens with
  `PageHead.astro` and ends with `CmdLine.astro`, the command line that runs
  what you type in the drop-down terminal. Things meant to line up share
  columns or rows (home's facts, drill and project tiles; the productions
  and writing halves share rows through `grid-template-rows: subgrid`).
  Section numerals on the poster are solid purple mono.
- `src/pages/index.astro` - home, the skim (`HomeBody.astro`, the "%
  poster"): the % mark and hero (one paragraph: the strip under it has the
  degree and society; `src/scripts/hero.ts` retypes the headline's word and
  brackets, from `phrases` in HomeBody, sourced like everything else, and snaps
  the tiles in like tmux panes, after the boot and as you scroll), the facts strip (`Facts.astro`), open to work, which is
  also `#contact` (the ask beside email, linkedin and github), then a section
  per page (projects, homelab with the drill, productions and writing side by
  side, guestbook) that links to its full page, a ticker of the latest
  guestbook messages under the guestbook tile (fetched at build by
  `src/data/messages.ts`, refreshed live where the api answers), and the command
  line. Zain wants home to stay rich for a skimming recruiter, so sections
  carry the strongest facts, not just links. The fl4g page opens on
  `HomeBodyClassic.astro`, the previous home (its animation takes that one
  apart section by section), which still uses `ProjectTeasers`, `CvGlance`
  and `GuestbookTeaser`. Full pages:
  `projects/` (ProjectExplorer), `homelab/`, `cv/` (experience, education,
  leadership, awards, skills), `productions/`, `blog/`, `guestbook/`.
  Home's headings aren't links; each section ends in one `open x/` link.
  Every `.section-head` on a page gets a numeral (solid purple mono on the
  poster, outlined serif elsewhere) (a css counter,
  `01`...; alt text `''` so it isn't read), and the digit keys jump to them.
  Content links to a section (`#project-x`, `#leadership`, `#failure-drill`)
  are rewritten to the page it lives on by `route()` in `src/data/inline.ts`.
  Each project has its own page, `src/pages/projects/[slug].astro`
  (`/projects/<slug>/`: everything in projects.json, its `images` with alt
  text and captions, previous/next), with a share card (og.ts) and a sitemap
  entry. `#project-x` routes there; the inline script in `projects/index.astro`
  forwards old `/projects/#project-x` links. Project `images` live in `public/projects/<slug>/`
  (webp, at most 1600px wide) and must be real: the repo's own README images
  or shots of the live thing, checked for anything private before they go in.
  Three or more images show as a viewfinder (one frame, a strip to pick
  from, arrow keys; stacked figures without js). A project's `logo`
  (`public/projects/<slug>/logo.svg`, the repo's own, square on black;
  CyberSoc work uses the society's `kclcybersoc/logo.png`) sits beside its
  name on its page, the cards, home's teasers, previous/next, its share card
  and `lf`'s preview.
- `src/components/` - React islands: `BootSequence` (first visit per session;
  log -> typed name with a deliberate typo + backspace fix -> purple wipe; its
  project count comes from profile.ts as props; skipped for reduced motion; an inline script in Site.astro sets
  `html[data-boot=pending]` before paint so there's no flash), `ProjectExplorer`
  (featured + filterable archive), `QuakeTerminal` (drop-down terminal on every
  page, `` ` `` toggles, esc/exit closes), `SectionNav`, `Uptime`. Astro:
  `Pipeline` (s3ntry diagram), `Timeline`.
- `src/scripts/terminal.ts` - terminal engine, `boot(root, fs, opts)`; mounted
  by QuakeTerminal and by the full-screen `/terminal/` page
  (`src/layouts/Terminal.astro`). `src/scripts/render.ts` - blog html inside it.
  Beyond the fs commands it has `expr` (bigint `+ - * / %`, also bare `17 % 5`),
  `man modul0` (why the name: Zain's own words, keep them), `uptime -v`,
  `grep` (every file), `curl -L modul0.dev/cv.txt`, `theme`, `neofetch` (the %
  mark in blocks beside sourced facts) and `git log` (the build's real last
  15 commits, from `build.log` in `src/data/build.ts`; ci checks out 20 deep
  for it, keep `fetch-depth` in deploy.yml and test.yml). Easter eggs, not
  in `help`, live in `src/scripts/eggs.ts`: `EGGS` is the list `eggs` tallies
  (per browser, "+1 egg · n/N" on a first find), `quick()` the one-liners
  (sudo, make, cowsay, fortune, ssh, brew coffee, weather, `%`, `:wq`), and
  the long ones animate in the output and take the keyboard until ctrl+c,
  q or esc: `yes`, the fork bomb, `hack`, `cmatrix`, `snake` (best score per
  browser), `mod n` (cells where n divides the index, a row at a time), `lf` (`ranger`;
  a file manager over every project's screenshots and logo, from
  `shots` in fs.json, hjkl/arrows, enter opens the project). The engine keeps `rm -rf /` (`src/scripts/rm.ts`:
  the drop-down shrinks to a strip, what's on screen is deleted a piece at a
  time, then the panic and the restore; only `visibility` changes, and
  `html[data-rm]` says which part it's at),
  `sl`, `vim` (stuck until `:q`), `ls -a` / `.secrets`,
  `echo $SHELL`, `man man`, `git push`/`blame`, `reboot` (replays the boot on
  a real load of home) and `shutdown`, each counted with `found(id)`. A new
  egg goes in `EGGS` too. Keep their jokes free of facts about Zain's setup
  that nothing sources. `TIPS` there are the nudges: one you haven't found,
  new every time the drop-down opens (in its title bar, click runs it; the
  title hides under 420px to make room) and at the end of `/terminal/`'s boot.
  Loud eggs only; the quiet ones stay unhinted. `help` is two pages
  (`COMMANDS`, then `MORE` for `help more`): keep the first page to the way
  around, and don't let it grow past about ten.
- The page as physical stuff (`src/scripts/play/`, css in `play.css`):
  `drop` (gravity.ts, matter-js, loaded on first use) piles the tiles up to
  throw about; they stay in the grid and only get transforms, so esc restores
  them. `peel.ts`: a tile's hover corner folds back to an editor for its html
  and css, this tab only, which opens beside the tile and drags by its title
  bar. Html typed there always goes through `clean.ts` (the admin shares this
  origin). `lx` is a lighting desk (lx.ts). `live.ts`:
  other visitors' cursors, or when alone a replay of the last one's and then
  two made-up ones (outlines, so they never pass for people; they stop after a
  few tiles), over a websocket to `api/src/live.js` (a Durable Object, on the api worker and on
  the test site's own, `deploy/test/worker.js`); positions only, no
  identity stored, off for DNT/GPC and reduced motion, and from the ? list.
- Page keys (Site.astro): `j`/`k` jump between headings, `gg`/`G`, and `/`
  opens the terminal on `grep ` (`modul0:terminal` with `detail.input`), `?`
  opens `dialog.keys` (every key; hints at the hidden commands without naming
  them), `1`-`9` jump to the numbered sections and `0` to the top. Off while typing, with modifiers, or with the terminal or the list
  open. New keys go in that list too.
- `src/pages/cv.txt.ts` - the cv as plain text from profile.ts (76 columns),
  for `curl -L modul0.dev/cv.txt`: always advertise the `-L`, since a bare
  domain means plain http, and Pages (https enforced) answers that with a 301
  that curl doesn't follow on its own. Pages can't sniff curl either, so the
  bare domain stays html. `src/data/build.ts` - commit sha and commit time, read
  from git at build: the footer's "updated 3h ago · sha" (commit time, not
  build time, or the daily snake rebuild would make it always fresh).
- No-JS collapsing: the pre-paint script sets `html.js`. Things that start
  collapsed (project details) are always rendered and hidden with
  `.js-collapsed` (only under `html.js`); their toggles are `.js-only`. Never
  render content only when a React state says so. Scroll reveal hides with
  opacity (not visibility) so hidden content stays focusable and readable,
  and focus reveals it.
- Accessibility rules from the QA pass: the terminal output is a live
  region, so anything that animates in it (egg frames) is `aria-hidden` and
  only its first and last lines are read; tickers inside it get
  `aria-live="off"`. Page keys can be turned off (`html[data-keys=off]`,
  the ? list and the footer), and never fire in inputs, the wall canvas or
  `[role=application]`. Purple bars get ink focus rings. Nothing loops
  forever on its own (the homelab diagrams play a pass, then on hover/focus;
  home's ticker and headline, and the rows on stuff-i-saw/, which have a pause button, are the exceptions).
- `src/scripts/uptime.ts` - the uptime maths, shared by the rail's `Uptime`
  island (a `<details>` that opens into the remainders) and the terminal.
- The % motif: `ModMark.astro` (two squares + slash; squares use `--mark-sq`,
  slash `currentColor`) in the rail name and footer, same shape as
  `public/favicon.svg`. A `%` meant to be noticed gets `.op` (black on a solid
  purple block), in both site.css and terminal.css.
- `src/pages/404.astro` - the missing path "leaves a remainder"; its `%` is a
  button that reveals `snake.svg` (Platane/snk, eating Zain's contribution
  grid). The svg is generated in `deploy.yml` (pinned by sha, `rx`/`ry`
  stripped for square corners, rebuilt daily by cron), never committed, so
  locally the page shows its "snake's asleep" fallback. The boot log's
  statuses are remainders too: `r0` done, `r1` still in progress.
- Productions: `productions` in profile.ts (sources in its comment; the named
  shows only, smaller events make up the rest of "about 14"), rendered by
  `Productions.astro` as a 3-item teaser on home and in full on
  `src/pages/productions/`. Terminal copy is `productions.log` in fs.ts.
- Stuff i saw: `src/pages/stuff-i-saw/`, photos off Zain's phone, shuffled on each load into
  rows that drift sideways and get pushed along by scrolling (`src/scripts/photos.ts`; drag
  throws a row, hover holds it, pause button, reduced motion starts paused; a plain grid of
  links without js). Linked from the rail and the terminal (`shuf stuff-i-saw/`) only, not
  home. `src/data/photos.json` lists them (content hash, month, size: never file names or
  exact dates, `test/photos.test.mjs` checks). The images are in the R2 bucket
  `modul0-photos`, never in the repo, whose public history would keep a deleted one; served
  at `/photos/` by the api worker and the test site's (`api/src/photos.js`, cached a day).
  Zain approves every photo first. The picking rules, the privacy checks and the tool that
  strips metadata and uploads (`phone-photos`) are in `priv/photos/README.md`.
- Guestbook + view counter: `api/` is a Cloudflare Worker + D1 (setup,
  moderation and local dev in `api/README.md`), deployed by
  `.github/workflows/api.yml`. The site reads its url from `PUBLIC_API` at
  build time (`src/data/api.ts`; repo variable in CI); unset, the guestbook
  shows as offline and the counter stays hidden (the test site shows a
  labelled sample count instead). The rail's count also shows as a remainder
  mod the day of the month (`≡ r (mod d)`), a button that types the `expr`
  into the terminal. `src/pages/guestbook/`
  (posts work without js via a form post + 303 back to `#posted`),
  `src/pages/admin/` (`/admin/`, the worker's `ADMIN_TOKEN`; `/guestbook/admin/`
  redirects there) is a dashboard in its own layout (`Admin.astro`, panels
  in `src/scripts/admin/`, details in `src/scripts/admin/CLAUDE.md`).
  `src/scripts/hit.ts` logs each page load (path + referrer host, not
  noindex pages or DNT/GPC). Every save is a commit to main
  by the worker (GitHub contents api, `GITHUB_TOKEN` secret, an allow-list of
  paths), so it redeploys. The data in `profile.ts` and `fs.ts` lives in those
  json files; the .ts files keep the types and the sourcing notes, so the
  accuracy rule covers the json too. The guestbook page also
  has the pixel wall (`src/scripts/wall.ts`, worker `/wall`): 32x32, one pixel
  a day per visitor, drawn on a canvas from the theme tokens at whole device
  pixels per cell; without js it's the worker's `/wall.svg` (in `<noscript>`,
  so it isn't fetched twice). It cleans up its observer and timers on
  `astro:before-swap`. Worker internals (wall state, replay, replies) are in
  `api/CLAUDE.md`. `src/scripts/guestbook.ts` renders messages with textContent only. Messages
  go live straight away (Zain's call), so the worker caps every abuse path
  (listed in `api/README.md`); admin can delete one message or everything
  from one poster; each new message pings Discord (`DISCORD_WEBHOOK` worker
  secret, never in the repo). Schema changes: re-run `schema.sql` remotely (it's all
  IF NOT EXISTS) before pushing worker code that needs them. Don't write
  `\u` escapes through tool calls: they arrive as raw characters, and a raw
  U+2028 breaks a JS regex.
- `src/content/blog/*.md` - posts; frontmatter `title`, `date`,
  `description`, optional `draft: true` (hides it in production). Drafts
  never go to GitHub (the repo's history is public and shows every edit):
  they live in the worker's D1 (`drafts`, `draft_images`), edited from the
  admin, and its Publish button publishes (images committed first, then the
  post, then the draft deleted). The worker refuses to commit a post marked
  `draft: true`. The gitignored `src/content/blog/drafts/` is for local
  drafts (dev only, same slug); D1 is the source once a draft is there. Schema in
  `src/content.config.ts`. Also `src/pages/rss.xml.js` and `404.astro`.
  Markdown runs through Astro 7's Sätteri processor (`satteri()` in
  astro.config.mjs; rehype plugins don't plug in) with one hast plugin,
  `src/data/figures.mjs`: a line of only images becomes figures (the title is
  the caption, `#narrow` on the src narrows it, two or more sit in a row).
  The admin preview copies it in `editor/figures.ts`; change both together.
  LaTeX: sätteri's math syntax is on (`$inline$`, `$$` blocks on their own
  lines), and `src/data/math.mjs` turns it into MathML with temml at build
  (no js; a typo shows the source in red instead of failing the deploy).
  Font: self-hosted Latin Modern Math (`public/fonts/`, `--math` in
  tokens.css). Two `$` in one paragraph make maths: write a literal one as
  `\$`. The preview's copy is `editor/math.ts` (marked extensions).

## Motion

Terminal-esque on purpose: nothing glides (one exception: home's guestbook
ticker slides smoothly and loops, pausing on hover; Zain's call). Text reveals (scroll reveal,
the project filter) pop in a step at a time through `--tx-*`; never
dissolve text, it reads as diagonal dashes. Hover and terminal-drop timing
are `--hv` and `--qk-dur` (`:root` in "pixel motion", site.css;
the drop is the "loader": the quake's title bar fills in five steps, then the
body lands, 190ms). Extras stack via `data-mx-*`: reveal, cursor (block cursor
sweeps hovered links), decode (two characters per heading flicker through
glyphs, width-locked), pointer (a square mouse pointer from css cursor
images, fine pointers only: lifted off a purple shadow, pressed into it
over anything clickable, a square i-beam over text; the terminal, inputs
and the wall keep the system's). `.btn`/`.teaser` press back into their
hover shadow on `:active`. Defaults in `src/data/motion.ts`; the head script in
Site.astro sets the attributes before paint; `src/scripts/motion.ts` does
the js half. Page changes are instant, prefetched loads with no animation (no view
transitions or arrival draw: a blank frame, and dissolving body text reads as
dashed lines). Don't dissolve the page's body text; the boot screen is the
exception: its outro breaks the boot log up with the screen through a
bayer dither. The cut motion styles, outros, the motion panel and birthday
mode are written up in `docs/old-experiments.md`. Animations that hand off on animationend need distinct
keyframes for each step. Never touch DOM inside React islands, never hide
anything without js, everything off for reduced motion.

## Test site

Any branch except main deploys to https://modul0-test.modul0.workers.dev
(`.github/workflows/test.yml`, `deploy/test/wrangler.toml`: a Worker serving
`dist` as static files plus its own live cursors, noindex, guestbook offline). Last push wins. Built
with `PUBLIC_TEST=1`: the boot replays on every load and the visit count
shows a labelled sample.

## SEO

Every page gets a canonical URL and og tags from Site.astro (`noindex` pages,
the guestbook admin and 404, get no canonical). `src/pages/sitemap.xml.ts`
and `robots.txt.ts` are generated at build (add new top-level pages to
`PAGES` in the sitemap; posts are picked up automatically).
Share cards: `src/data/og.ts` lists each page's card (its own title and
description) plus one per post; `src/pages/og/[slug].png.ts` renders them at
build with satori + resvg in the style of the hand-made `public/og.png`
(fonts from `@fontsource`, not Google Fonts). Home, 404 and admin keep
`og.png`. A new top-level page gets an entry in `PAGES` there too.
`src/data/seo.ts` builds the schema.org JSON-LD (Person, ProfilePage and
WebSite on home, BlogPosting on posts) from profile.ts, so it follows the
accuracy rule: don't add facts there that profile.ts doesn't have.

## Commands

No linter. `npm test` (node's own runner,
no deps; node >= 22.6) covers the things that must not break quietly:
the worker's draft guard (`api/src/draft.js`), the post schedule
(`src/scripts/admin/plan.ts`) and the admin's publish order
(`src/scripts/admin/publish.ts`). Otherwise the checks are `npm run build`
passing plus the screenshot pass below.
`astro.config.mjs` reads `SITE`/`BASE` env vars (defaults: modul0.dev, `/`)
and uses `trailingSlash: 'always'`, so internal links end in `/`.

## Rules

- Page changes use Astro's `<ClientRouter />` (Site.astro, no animation):
  the router swaps the page in without a reload, and the rail, the quake
  terminal (session included) persist
  (`transition:persist`). So a page's `<script>` runs once per session, not
  per page: wrap its setup in a function, call it, and also run it on
  `astro:page-load`, with a marker on the page's root element so it never
  wires the same page twice (see guestbook/index.astro). SectionNav works out
  the current page from the url on each `astro:page-load`. Links that must
  do a real navigation (the terminal links, which the click handler turns
  into opening the drop-down) carry `data-astro-reload`. `/terminal/` uses
  its own layout without the router, so it's a full load.
- Anything user-typed in the terminal goes through `escape()` before innerHTML.
- The pre-paint script (motion attributes, boot decision) lives at the top of
  `<body>`, not in `<head>`: Astro puts the site stylesheet last in head, and
  a head script calling `matchMedia` made Firefox paint one unstyled frame
  (a screen-wide `%` slash). Keep head scripts out, and keep intrinsic
  `width`/`height` on inline SVGs.
- React islands are wrapped in `<astro-island>`, so `.parent > *` selectors
  don't reach them (the rail uses `display: contents` on the wrapper).
- Terminal CSS is scoped under `.terminal`; don't add global classes that
  could collide with the engine's (`entry`, `boot`, `echo`, `response`, `run`).
- Every page must work without JS (islands render server-side) and at 320px
  wide with no horizontal scroll. Respect `prefers-reduced-motion`.
- UI changes need an explicit visual/alignment pass on screenshots (desktop,
  390px, 320px), not just functional checks.
- Build urls from `import.meta.env.BASE_URL` / `fs.base`, never a hardcoded `/`.
- Publishing and safety: never publish his K-number or student ID. Experiment on the
  test site first, then he picks. No features that
  invite pentesting (no public CTF), and nothing on alexandria is publicly reachable.
- Terminal and site design: animations never dissolve page text (boot outros excepted) and nothing loops forever (home's ticker and headline, and stuff-i-saw's rows, excepted).
  Square corners, serif and mono only, hard edges, no blur or glow.
- Secrets: `ADMIN_TOKEN`, `IP_SALT`, `DISCORD_WEBHOOK` and `GITHUB_TOKEN` are set with
  `wrangler secret put`; `CLOUDFLARE_API_TOKEN` and `ACCOUNT_ID` are GitHub repo secrets.
  Local creds go in gitignored `priv/`. Site deploys don't touch D1 data. Pushing main
  also triggers a daily 04:17 UTC rebuild.
- No Claude co-author trailers in commits here.
- Local build needs node >= 22.12 (system node may be older:
  `npx -y node@22 node_modules/.bin/astro dev`). If `npm i` downgrades astro
  to 6.x, reinstall `astro@^7`.
