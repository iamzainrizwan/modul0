# old experiments

Things the site used to carry, switched off or cut. The code for all of it is
in commit `ab14afa` (the last commit before the nav reshuffle): check it out
or `git show ab14afa:<path>` to bring any of it back.

## motion styles

`html[data-motion]` picked one style that drove every "something appears"
moment: the boot wipe (surfaces, `--sf-*`) and scroll reveal and the project
filter (text, `--tx-*`). Hover timing (`--hv`, `--hv-dur`) and the terminal
drop (`--qk-dur`) came from the style too. Files: `src/styles/site.css`
("pixel motion"), `src/data/motion.ts`.

- **dither** (kept): surfaces dissolve in 8px blue-noise pixels, text pops in.
- **redraw**: the screen repaints top to bottom in chunky bands
  (`clip-path` steps, `rd-in` / `rd-out`).
- **print**: things appear one after another, like `cat` (opacity step).
- **instant**: a hard cut, hovers and the terminal drop at 0s. In and out had
  to be different keyframes (`cut-in`, `cut-out`) or animationend never fired.
- **smooth**: the original eased motion from before the terminal pass: things
  fade up 10px, the boot panel slides up and away, hovers glide, anchor jumps
  scroll smoothly, the quake scrim is a translucent black instead of the 4px
  dither.

## boot outros

How the boot sequence hands over to the page, picked by `html[data-outro]`.
Each has a wipe phase (covers the boot) and a reveal phase (uncovers the
page); the element carrying `data-end` finishing its animation advances it.
Files: `src/components/BootSequence.tsx` (`Hand`, `Cells`, `Levels`, `Flow`,
`NameFlow`), `src/styles/site.css` ("boot outros").

Sweeps (a purple surface covers, then uncovers):

- **wipe**: one purple panel in the motion style's surface animation.
- **shutter**: 8 horizontal bands scale in top-down, out bottom-up.
- **% slash**: a diagonal slash wipes across in 7 steps.
- **to rail**: the boot screen squashes into the rail's name, then a purple
  box there blinks out.
- **crt**: the screen collapses to a line like a tube switching off, then two
  halves split away from a purple seam.
- **cut**: a panel for 70ms, gone in 20ms.
- **mod grid**: 48px cells; in, the cells where 4 divides i - g for g = 0..3;
  out, the same mod 5.
- **tear**: a panel, then 10 bands torn off left and right in a shuffled order.
- **bar**: 16 columns switch on one after another, like the boot's progress bar.

Dithers (the boot screen itself breaks up over the page, one frame a step):

- **bayer** (kept): a 2px 8x8 ordered-dither matrix, 8 levels in 0.36s.
- **interlace**: the PNG adam7 passes in reverse.
- **from name**: 4px cells clear outward from the rail's name, the edge
  grained by the bayer matrix (canvas).
- **afterglow**: the black goes at once; the text hangs as a dithered ghost.
- **halftone**: a shrinking square in each 12px cell.
- **static**: new random noise every frame, thinner each time.
- **scanlines**: 2px lines dropped in bit-reversed order.
- **life**: a random soup, nine generations of conway's rules, then thinned.

60fps (requestAnimationFrame, a new frame every paint, eased):

- **bayer60**: the boot screen through all 64 bayer levels.
- **dither wipe**: the original purple wipe through the bayer levels.
- **dither sweep**: a purple bar with a dithered leading edge crosses the screen.
- **from name**: the page grows out of the rail's name, edge dithered.
- **slide**: a purple panel glides up and off, dithered fringe on both edges.
- **grow**: a purple box grows out of the rail's name to fill the screen, then
  shrinks back.

From the name (canvas fronts spreading out of the rail's name, each cell's
threshold from its place relative to the name, grained by bayer): **rings**,
**square**, **diamond**, **spiral**, **radar** (a sweep round the name),
**blocks** (24px cells, jittered), **shockwave** (a purple band at the
front), **box** (purple grows out and pulls back in).

## motion extras

Independent toggles on `html[data-mx-*]`, all still on by default and kept:
scroll reveal, the block-cursor hover, decoding headings, the square pointer.
Only the switch for them went.

## the motion panel

Test site only (`PUBLIC_TEST=1`): a `<details>` fixed bottom right
(`src/components/MotionPanel.astro`) with radio groups for the outro (picking
one replays the boot) and the style, and checkboxes for the extras. Saved per
browser in localStorage (`modul0-motion`), read before paint by the script at
the top of Site.astro's body; `*` marked the live default.

## birthday mode

`src/scripts/birthday.ts`: on Zain's birthday (from `birth` in profile.ts)
and the three days after, by the visitor's local date:

- the boot log gained a line after the user: "uptime rolled over: Ny. happy
  birthday".
- `uptime` in the terminal added "rolled over to Ny ... it's my birthday:
  cake".
- the terminal's tip was "it's my birthday. try cake" until the cake was found.
- the `cake` egg (always counted): an ascii cake with one candle per bit of the
  age in binary, the 1s lit; outside the window, "the cake's gone. the next
  one's in N days."
