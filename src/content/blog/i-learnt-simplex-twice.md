---
title: I learnt simplex twice
date: 2026-11-19
description: turns out there's more to school - more school!
---

In Year 12, our Further Maths class sat its first Modelling with Algorithms test, and I remember thinking to myself if all this module had to offer was random definitions of graphs and loops. 

A few years later, week 7 of Foundations of Computing II at King's put the same algorithm in front of me again. Same tableau, same pivots, same "find the most negative number in the objective row". But the questions around it were drastically different, and the more I put the two side by side, the more it felt like two different subjects that happen to share an algorithm, rather than a simple revisiting.

## The algorithm, in one picture

A linear program (LP) is: maximise some linear function, subject to some linear inequalities. The example from the KCL slides:

$$
\begin{aligned}
\text{maximise}\quad & 2x + 3y \\
\text{subject to}\quad & 3x + 2y \le 15 \\
& -x + 2y \le 5 \\
& x + 2y \le 7 \\
& x, y \ge 0
\end{aligned}
$$

Every inequality cuts the plane in "half" (how do you really define half of an infinite plane anyway) along a straight line and keeps one side. What's left after all the cuts is the feasible region, a polygon, and because everything is linear, the best point is always at one of its corners. Simplex is a rule for walking from corner to corner, uphill, until there's nowhere "uphill" left to walk.

<svg id="simplex-walk" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 470" width="100%" style="max-width:680px;height:auto;display:block;margin:2rem auto" role="img" aria-labelledby="simplex-walk-title simplex-walk-desc">
<title id="simplex-walk-title">The simplex method walking the corners of a feasible region</title>
<desc id="simplex-walk-desc">Maximise 2x + 3y subject to 3x + 2y ≤ 15, −x + 2y ≤ 5 and x + 2y ≤ 7. The shaded feasible region has corners (0,0), (0,2.5), (1,3), (4,1.5) and (5,0). Simplex starts at (0,0) and pivots three times, through (0,2.5) and (1,3), to the optimum (4,1.5) where C = 12.5.</desc>
<style>#simplex-walk .bg {fill: var(--void, #000);} #simplex-walk .ink {fill: var(--white, #fff);} #simplex-walk .soft {fill: var(--soft, #c9c9c9);} #simplex-walk .mute {fill: var(--muted, #9e9e9e);} #simplex-walk .grid {stroke: var(--line, #262626); stroke-width: 1;} #simplex-walk .axis {stroke: var(--white, #fff); stroke-width: 2;} #simplex-walk .cons {stroke: var(--line-strong, #5a5a5a); stroke-width: 2;} #simplex-walk .obj {stroke: var(--white, #fff); stroke-width: 2; stroke-dasharray: 7 6;} #simplex-walk .reg {fill: var(--purple, #a769ff); fill-opacity: .2; stroke: none;} #simplex-walk .walk {stroke: var(--purple, #a769ff); stroke-width: 4; fill: none;} #simplex-walk .pt {fill: var(--purple, #a769ff);} #simplex-walk .tagb {fill: var(--purple, #a769ff);} #simplex-walk .tagt {fill: var(--void, #000); font-weight: 700;} #simplex-walk text {font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 16px;} #simplex-walk .lbl {font-size: 13px;} #simplex-walk .h {font-family: 'Newsreader', Georgia, serif; font-size: 24px;}</style>
<defs>
<marker id="simplex-walk-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
<path d="M0 0 L10 5 L0 10 z" class="pt"/>
</marker>
</defs>
<rect class="bg" width="680" height="470"/>
<text class="h ink" x="30" y="34">maximise 2x + 3y</text>
<line class="obj" x1="470" y1="29" x2="510" y2="29"/>
<text class="soft" x="520" y="33">2x + 3y = 12.5</text>
<text class="mute" x="30" y="54">s.t. 3x + 2y ≤ 15,  −x + 2y ≤ 5,  x + 2y ≤ 7,  x, y ≥ 0</text>
<g transform="translate(0,40)">
<g class="grid">
<line x1="230" y1="60" x2="230" y2="380"/><line x1="310" y1="60" x2="310" y2="380"/>
<line x1="390" y1="60" x2="390" y2="380"/><line x1="470" y1="60" x2="470" y2="380"/>
<line x1="550" y1="60" x2="550" y2="380"/><line x1="630" y1="60" x2="630" y2="380"/>
<line x1="150" y1="300" x2="630" y2="300"/><line x1="150" y1="220" x2="630" y2="220"/>
<line x1="150" y1="140" x2="630" y2="140"/><line x1="150" y1="60" x2="630" y2="60"/>
</g>
<polygon class="reg" points="150,380 550,380 470,260 230,140 150,180"/>
<line class="cons" x1="550" y1="380" x2="336.7" y2="60"/>
<line class="cons" x1="150" y1="180" x2="390" y2="60"/>
<line class="cons" x1="150" y1="100" x2="630" y2="340"/>
<text class="lbl soft" transform="translate(430,126) rotate(56.3)">3x + 2y = 15</text>
<text class="lbl soft" transform="translate(258,113) rotate(-26.6)">−x + 2y = 5</text>
<text class="lbl soft" transform="translate(520,276) rotate(26.6)">x + 2y = 7</text>
<line class="obj" x1="170" y1="60" x2="630" y2="366.7"/>
<line class="axis" x1="150" y1="380" x2="640" y2="380"/>
<line class="axis" x1="150" y1="380" x2="150" y2="50"/>
<g class="mute" text-anchor="middle">
<text x="230" y="400">1</text><text x="310" y="400">2</text><text x="390" y="400">3</text>
<text x="470" y="400">4</text><text x="550" y="400">5</text><text x="630" y="400">6</text>
<text x="650" y="385" class="ink">x</text>
</g>
<g class="mute" text-anchor="end">
<text x="140" y="304">1</text><text x="140" y="224">2</text><text x="140" y="144">3</text>
<text x="140" y="64">4</text><text x="155" y="44" class="ink">y</text>
</g>
<path class="walk" d="M150 380 L150 188" marker-end="url(#simplex-walk-arrow)"/>
<path class="walk" d="M150 180 L223 143.5" marker-end="url(#simplex-walk-arrow)"/>
<path class="walk" d="M230 140 L463 256.5" marker-end="url(#simplex-walk-arrow)"/>
<circle class="pt" cx="150" cy="380" r="6"/>
<circle class="pt" cx="150" cy="180" r="6"/>
<circle class="pt" cx="230" cy="140" r="6"/>
<circle class="pt" cx="470" cy="260" r="7"/>
<g text-anchor="middle">
<rect class="tagb" x="118" y="362" width="20" height="20"/><text class="tagt" x="128" y="377">0</text>
<rect class="tagb" x="118" y="170" width="20" height="20"/><text class="tagt" x="128" y="185">1</text>
<rect class="tagb" x="206" y="104" width="20" height="20"/><text class="tagt" x="216" y="119">2</text>
<rect class="tagb" x="436" y="272" width="20" height="20"/><text class="tagt" x="446" y="287">3</text>
</g>
</g>
</svg>

| step | corner | C | what the tableau did |
|---|---|---|---|
| 0 | (0, 0) | 0 | start: x = y = 0, only the slack variables are non-zero |
| 1 | (0, 2.5) | 7.5 | pivot on the y column (−3 is the most negative), row 2 |
| 2 | (1, 3) | 11 | pivot on the x column (−3.5), row 3 |
| 3 | (4, 1.5) | 12.5 | pivot on the s₂ column (−0.25), row 1. No negatives left, so it's optimal |


Each pivot in the tableau is one step of that walk. In this example, it starts at the origin, climbs the y-axis first (because −3 is the most negative entry in the bottom row), and takes three pivots to reach (4, 1.5), worth 12.5. The tableau never shows you any of this, and to be honest it was really confusing in Year 12. We would draw out the constraints graphically, then either solve with the tableau or by moving the objective line up and seeing its maximum value. It was only this year, where I was able to throw some visualisations together using Claude, that the vertex-to-vertex walk really clicked for me.

## The A level version: an LP is a model

The OCR MEI spec for Modelling with Algorithms (Y433) is upfront about what it thinks simplex is for:

> The simplex method gives an algebraic approach, but using this by hand is limited. [...] The crucial skills are then setting up the problem in a way suitable for the software and interpreting the output.

So the course is mostly about formulating. Let x be the number of whatever, write the constraints, hand it to a solver, read what comes back. You do simplex by hand so you know what the solver is doing, learn two-stage simplex for when there are $\ge$ constraints, and that's about it. 

The my very final exam had a good example. Question 1: four workers, three tasks, a table of how long each worker takes on each task, and you need to assign them to minimise the total time. You give it one variable per worker-task pair (AP is 1 if Ali does task P, 0 if not), feed it to an LP solver, and the solver prints:

```
AP  1.000000    BQ  1.000000    DR  1.000000
everything else  0.000000
```

Ali on P, Beth on Q, Dev on R, Casey sits out, 94 minutes in total. Two marks, move on.

Except, hang on. "Ali does half of task P" is meaningless, so the answer **has** to be whole numbers, and nothing in an LP says it has to be. The solver is working over the real numbers. So why did it print exactly 1.000000?

## Why the solver printed 1.000000

It isn't luck. In an allocation problem, every constraint is either "this worker does at most one task" or "this task gets exactly one worker". Each variable shows up in exactly one worker constraint and one task constraint, always with a coefficient of 1. A constraint matrix like that is *totally unimodular*, and what that buys you is that every corner of the feasible region sits on whole numbers. Simplex (as we now know) only ever visits corners, so it can only ever hand back whole numbers.

The A level course quietly picks problems like this. Shortest paths, network flows, matching and allocation are the ones the spec lists, and they all have this structure. So you can solve "integer" problems with an LP solver all year and never find out how hard integer problems actually are.

Which brings me to uni.

## The uni version: an LP is a complexity question

KCL writes the whole thing as one matrix inequality, $A\mathbf{x} \le \mathbf{b}$, and asks different questions. Not "set this up for the solver", but "how long does this take?"

That question is in the A level spec too (technically). In the exclusions column next to simplex, it says: "Knowledge of complexity of the simplex algorithm." Deliberately left out. And it turns out to be the interesting bit:

- **Simplex can be exponential!** In 1972, Klee and Minty built a family of LPs shaped like a squashed cube, where simplex visits every single corner before it reaches the top. With $n$ variables that's $2^n$ corners, so $2^n$ pivots.
- **But LP itself isn't hard.** In 1979, Khachiyan proved it can always be solved in polynomial time. The problem is easy; that particular algorithm just isn't.

Then the whole numbers come back. Integer Programming, an LP where every variable **has** to be a whole number, is NP-hard. The proof reduces SAT to it: each true/false variable P gets two numbers, $x_P$ and $x_{\neg P}$, forced to add up to exactly 1 (so one is true and the other false), and each clause becomes "the numbers for its literals add up to at least 1".

The best way I've found to see why the whole-number rule matters is to drop it. Take a formula that can't be satisfied:

$$
(P \lor Q) \land (\neg P \lor Q) \land (P \lor \neg Q) \land (\neg P \lor \neg Q)
$$

Every combination of P and Q breaks one of those four clauses. But set both variables to 0.5 and every constraint holds: each clause adds up to exactly 1, and so does each pair. The LP is perfectly happy. "Half true" dodges every decision, and forcing whole numbers is what takes that escape away. That's where the hardness comes from.

At A level, integer LPs were solved by drawing the region and hunting for the best grid point, with the spec warning that it "may or may not be near the LP solution". At KCL it's branch-and-bound: solve the LP without the whole-number rule, and if some variable comes out fractional, say $y = 1.5$, split into two problems, one with $y \le 1$ and one with $y \ge 2$, and recurse into both.

On the example above, the LP's answer is (4, 1.5), worth 12.5. Rounding it gives (4, 1), worth 11. The real best whole-number answer is (3, 2), worth 12, and rounding would never have found it.

And the allocation problem from Question 1 is what branch-and-bound looks like when you get lucky: the LP's answer is already whole, so it's done on step one.

## The question Year 12 me never asked

So simplex is exponential in the worst case, but LP can be solved in polynomial time. How hard was it to find a polynomial algorithm?

Pretty hard. Dantzig came up with simplex in 1947, and it took until 1979 for Khachiyan's *ellipsoid method*. Start with a huge ellipsoid around the feasible region, check its centre, cut the ellipsoid in half, and wrap a smaller one around the half that matters. It's guaranteed to shrink fast enough to be polynomial, and it's painfully slow in practice. Then in 1984, Karmarkar's *interior-point method* was polynomial and fast, because it cuts through the middle of the region instead of walking along the edges like simplex does.

And it still isn't finished. Both of those slow down as the numbers in the problem get longer. Whether there's an algorithm whose running time depends only on how many variables and constraints there are, and not on how many digits the numbers have, is still an open problem: it's number 9 on Steve Smale's list of mathematical problems for the 21st century. Nobody even knows whether some clever pivot rule could make simplex itself polynomial.

I mean, it always did feel tedious to do Simplex by hand, and resource allocation in general is one of corporate's biggest issues(? I would assume? Feel free to prove me wrong), but the fact that, to this day, its still so contested proved its worth as as problem to me more than I think solving what vans could move what stock ever did for me back in Year 12 (sorry to my Modelling with Algorithms teacher! You were lovely I promise!)

## Where (Else) Modelling with Algorithms actually shows up

The rest of my June 2025 paper is basically a LeetCode problem set:

| Y433, June 2025 | LeetCode |
|---|---|
| Q2: bisection to find a cube root | 69. Sqrt(x), and every "binary search on the answer" problem |
| Q3: critical path analysis | 2050. Parallel Courses III, which is literally the longest path through a task graph |
| Q5: Dijkstra | 743. Network Delay Time |
| Q5: Prim | 1584. Min Cost to Connect All Points |

## Retrospect 

Looking back, spending two years doing computer algorithms by hand actually did teach me a lot. It taught me how to organise my work (or, how to deal with my own messy work), how to think algorithmically, and helped many algorithms in my first ~14 months of uni click a lot easier for me compared to if I had never touched them at all. I might have (eventually) become slightly worse than a class-topper, but that'll never diminish what Modelling with Algorithms holds in my heart :]
