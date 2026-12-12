# I-047 · The month column's two lists share its height: half each, each scrolls

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-047-month-column-halves` |
| Design | no prototype round proposed (layout only, no new parts); screenshots before the PR |
| Approved | — |

## Goal

"I don't like that the *Spent outside the plan* is very small when *How the X is planned* is large. Make them 50% of
the free space each and have scroll" (owner, 2026-12-12, with a screenshot of the family's December on the desktop).
Today, in the Budget page's month column, a long *How the … is planned* list takes almost all the column's height and
*Spent outside the plan* is squeezed under it into a strip about two rows high, with its own scroll.

## Acceptance criteria
- [ ] On the desktop (where the month column scrolls on its own) *How the … is planned* and *Spent outside the plan*
      each get half of the column's free height, each with its own scroll.
- [ ] When one of them needs less than its half, the other gets the rest (no empty half).
- [ ] A person's month and the family's month alike.
- [ ] The phone and tablet, where the column is part of the page's scroll, don't change.
- [ ] Each list's heading stays in place while its rows scroll.

## Answers (owner, 2026-12-12: "agree" to Claude's proposals)
| # | Question | Answer |
|---|---|---|
| 1 | One list short (two rows): the other takes the rest? | Yes |
| 2 | Phone and tablet | No change: there the lists are in the page's scroll |

## Tasks
- [ ] Owner approves the description.
- [ ] Frontend: the month column's layout.
- [ ] Tests: the Budget page's unit tests if any look at the layout; screenshots of a person's and the family's month at
      1440 px (long and short lists), 375 px unchanged, light and dark.

## Notes
- Owner's request of 2026-12-12 (point 1), planned on `plan/budget-layout-jars-taxes`.
