# I-047 · The month column's two lists share its height: half each, each scrolls

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-047-month-column-halves` |
| Design | no prototype round proposed (layout only, no new parts); screenshots before the PR |
| Approved | 2026-12-12 ("Approved, build it") |

## Goal

"I don't like that the *Spent outside the plan* is very small when *How the X is planned* is large. Make them 50% of
the free space each and have scroll" (owner, 2026-12-12, with a screenshot of the family's December on the desktop).
Today, in the Budget page's month column, a long *How the … is planned* list takes almost all the column's height and
*Spent outside the plan* is squeezed under it into a strip about two rows high, with its own scroll.

## Acceptance criteria
- [x] On the desktop (where the month column scrolls on its own) *How the … is planned* and *Spent outside the plan*
      each get half of the column's free height, each with its own scroll.
- [x] When one of them needs less than its half, the other gets the rest (no empty half).
- [x] A person's month and the family's month alike.
- [x] The phone and tablet, where the column is part of the page's scroll, don't change.
- [x] Each list's heading stays in place while its rows scroll.

## Answers (owner, 2026-12-12: "agree" to Claude's proposals)
| # | Question | Answer |
|---|---|---|
| 1 | One list short (two rows): the other takes the rest? | Yes |
| 2 | Phone and tablet | No change: there the lists are in the page's scroll |

## Tasks
- [x] Owner approves the description.
- [x] Frontend: the month column's layout (`MonthHalves` in `MonthColumn.tsx`, `FitColumn`'s `--fit-least`).
- [x] Tests: the Budget page's unit tests if any look at the layout (none do: jsdom has no layout; they pass unchanged);
      story `LongListsDesktop`; screenshots of a person's and the family's month at 1440 px (long and short lists),
      375 px unchanged, light and dark.

## How it's built
- On the desktop the two panels sit in one grid (`MonthHalves`) whose rows are `minmax(0, auto)`: CSS's track sizing
  grows both rows evenly from nothing and stops each at its content, so they get half each and a list needing less gives
  the rest to the other, with nothing measured in script. Each panel is a flex column: its title (and the plan's bar)
  stay, its list scrolls in a `FadingScrollArea` with its bar in the gap beside it, as *Spent outside the plan*'s did.
- *Who spent it* (the family's month) and *Delete …'s plan* keep their height above and under the two lists.
- In a short window the lists keep at least a row and a half each (320 px for both, never more than they need:
  `calc-size()`; browsers without it keep the old 160 px). `FitColumn` can't read `calc-size()`, so the part names
  its least in `--fit-least` and the column fits with it (Transactions' column sets none and is unchanged).
- On the phone and tablet the lists stay in the page's scroll; the legend's rows keep their hover 8 px past the edge.
- Story [Budget/Budget page → Long lists desktop](http://localhost:6006/?path=/story/budget-budget-page--long-lists-desktop&nav=false&panel=false&globals=viewport.value:!undefined):
  its page scrolls in its own area, as in the app's shell, so the column fits the window.

## Notes
- Owner's request of 2026-12-12 (point 1), planned on `plan/budget-layout-jars-taxes`.
