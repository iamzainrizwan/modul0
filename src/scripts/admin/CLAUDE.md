# admin dashboard (`/admin/`)

Layout `src/layouts/Admin.astro`, styles `src/styles/admin.css`, one module
per panel here, panels picked by url hash: overview, posts, content,
guestbook, wall, visits.

- posts: split markdown | preview in the blog's `.article` styles via
  `marked`. Images are shrunk to 1600px webp in the browser and committed to
  `public/blog/<slug>/`. Editor parts live in `editor/`; the link picker is
  fed by the `data-site-links` json the admin page builds.
- content: a form generated from each `src/data/content/*.json`, or raw json.
- visits: the `hits` table.

## To do

- **Post schedule section.** The admin needs its own panel for what goes up
  when. Until then the schedule is a draft with the slug `post-schedule`
  (a markdown table that must never be published). The panel should show each
  post's date, slug, state (live, draft, not started) and when to write it,
  edited in place. Read dates and state from the real posts and drafts where
  they exist, so the two can't drift. Posts may be backdated, so keep the date
  on the post separate from the day it's due to be written. The schedule stays
  in D1, never in this repo (it's public). Once the panel works, move the
  draft's rows and publishing notes over, then delete the draft.
- **Retheme the admin.** `src/styles/admin.css` has its own look around the
  site's tokens; bring it in line with the poster the rest of the site uses
  (`src/styles/poster.css`). Ask Zain for the direction before building.
- **Bug on home (not the admin): guestbook dates glued to the messages.** In
  the ticker (`.tick-m`) and the "say hello" list (`.gb-m`), the date runs
  into the text once the live refresh lands. The build's copy is fine. Cause:
  the `<style>` in `src/components/HomeBody.astro` is scoped, so its rules
  need Astro's `data-astro-cid-*` attribute, and the elements the refresh
  script makes with `createElement` don't have it. They lose the margins,
  the float and the colours. Fix: wrap the child selectors in `:global()`
  (`.tick-belt :global(.tick-m time)`, `.gb-m :global(li time)` and the rest
  of those two groups). The refresh also drops the `datetime` attribute from
  each `<time>`; set it there too. Check on the live api, not just the build.
- **Bug: the homelab animation is buggy (not the admin).** It's the s3ntry
  pipeline diagram, `src/components/Pipeline.astro`, shown on `/homelab/` and
  on home; styles in `src/styles/site.css` (`.steps` to `packet-y`). The
  steps light up in turn and a packet crosses to the alert box, for a set
  number of passes, then again on hover or focus. First suspect, not tested:
  hover switches `animation-iteration-count` to `infinite` on an animation
  that already finished, so it picks up mid-cycle instead of from step 1,
  and cuts off dead when the pointer leaves. Zain reported it without saying what goes wrong, so ask him
  for a screen recording (and the page and browser) before changing it, and
  check the fix in Firefox on both pages.
