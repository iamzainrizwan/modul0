# admin dashboard (`/admin/`)

Layout `src/layouts/Admin.astro`, page `src/pages/admin/index.astro`, styles
`src/styles/admin.css` (the poster, `poster.css`, at a tool's density). One
module per panel here, picked by url hash in `main.ts`: overview, posts,
schedule, content, guestbook, wall, visits. Zain mostly uses it to write and
edit, on a laptop and sometimes his phone.

- **overview**: what to pick up next (drafts, the next post due, messages
  with no reply, visits, the last deploy). Drawn from the other panels' data.
- **posts**: split markdown | preview in the blog's `.article` styles via
  `marked`. Images are shrunk to 1600px webp in the browser. Save keeps a
  draft private and a live post live; Publish / Unpublish is its own button
  (`save(flip)`; the hidden `draft` checkbox is only state). Editor parts live
  in `editor/`; the link picker is fed by the `data-site-links` json the admin
  page builds.
- **the text box** is `editor/area.ts`: one interface over the plain textarea
  or codemirror with vim keys (`editor/vim.ts`, `@replit/codemirror-vim`).
  Never touch either directly from `posts.ts`. Vim is on by default for a
  mouse and keyboard, off on a phone (which never downloads it), remembered
  per browser. In normal and visual mode vim gets every key except ctrl+s,
  ctrl+k, ctrl+space, alt+enter and ctrl+shift+f. `:w :q :q! :wq :x` work.
- **schedule**: `plan.ts` is the logic (tested), `schedule.ts` the panel.
  Autosaves. A row whose slug is a real post or draft takes its title, date
  and state from that. Posts can be backdated, so `due` (write by) is separate
  from the post's date. Never in the repo: it's public.
- **content**: a form generated from each `src/data/content/*.json`
  (`form.ts`), or raw json. cv, homelab and terminal open a tab at a time.
  `projects.ts` is the searchable list and one project a screen, previewed by
  the site's own card components (`src/components/ProjectPreview.tsx`).
- **docs.ts**: the worker's `/admin/docs`, private json notes in d1 (the
  schedule, the messages marked "no reply needed"). A stale save is refused.
- **deploy.ts**: deploy state from github's public api, straight from the
  browser with no token (60 reads an hour), so it only polls during a deploy.
- **jump.ts**: `/` jumps anywhere, `1` to `8` are the numbered panels.
- **visits**: the `hits` table. `journeys.ts` (tested) groups the newest 1,000
  loads into each visitor's visits (30 quiet minutes starts a new one). A
  visitor is a salted ip hash, so a shared network reads as one.

## To do

- The `post-schedule` draft can be deleted once its rows are in the schedule
  panel (it offers to bring them in). It must never be published.
- **Bug: the homelab animation is buggy (not the admin).** It's the s3ntry
  pipeline diagram, `src/components/Pipeline.astro`, shown on `/homelab/`
  and the fl4g page; styles in `src/styles/site.css` (`.steps` to `packet-y`). The
  steps light up in turn and a packet crosses to the alert box, for a set
  number of passes, then again on hover or focus. First suspect, not tested:
  hover switches `animation-iteration-count` to `infinite` on an animation
  that already finished, so it picks up mid-cycle instead of from step 1,
  and cuts off dead when the pointer leaves. Zain reported it without saying what goes wrong, so ask him
  for a screen recording (and the page and browser) before changing it, and
  check the fix in Firefox on both pages.
