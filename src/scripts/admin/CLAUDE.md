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
