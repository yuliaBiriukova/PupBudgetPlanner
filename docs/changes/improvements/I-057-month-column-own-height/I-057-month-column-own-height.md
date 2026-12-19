# I-057 · The month column's blocks take the room they need, not a sticky column

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (Transactions' column too, M3) |
| Priority | Medium (proposed; owner to confirm) |
| Status | Todo |
| Branch | `improvement/I-057-month-column-own-height` |
| Design | 🎨 3 variants on the design canvas required (it changes how two main pages look on the desktop; today's look is one option) |
| Approved | — |

## Goal

"The left section blocks should take as much space as they need instead of being sticky" (owner, 2026-12-18). On the
desktop the left column of the Budget and Transactions pages (`FitColumn`, F-020 / F-033, I-047, I-052) is sticky and
fits the window: its lists scroll inside small boxes, half the column each on Budget, and need I-052's grab bar to show
all their rows. The owner wants each block as tall as its content and the column to scroll with the page.

## Acceptance criteria
- [ ] Desktop (from 768 px): each block of the left column is as tall as its content, with no scroll of its own:
      Budget's month card, *How the … is planned*, *Spent outside the plan*, the Jars card; Transactions' Budget box,
      calendar and *Where it went*.
- [ ] A list in the column shows its first 10 rows; with more, *Show all* under it shows every row (owner,
      2026-12-18). A list of 10 rows or fewer shows whole, with no *Show all*.
- [ ] With all rows shown, *Show less* puts the list back to 10 rows. *Show all* is not remembered: a reload, another
      month, period or filter shows 10 rows again (owner, 2026-12-18).
- [ ] The left column is not sticky: it scrolls with the page, like the right one.
- [ ] I-052's grab bars and I-047's half-and-half split are gone: *Show all* takes their place.
- [ ] A person's and the family's month alike.
- [ ] The phone and tablet, where these blocks are already in the page's own scroll, don't change.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | Which pages? | Budget and Transactions, the two that use `FitColumn` |
| 2 | Long lists (thirty categories) | **Owner, 2026-12-18: show 10 rows by default and all of them when *Show all* is clicked.** *Show less* puts it back to 10 rows; *Show all* is not remembered (owner, 2026-12-18) |
| 3 | The right column (the transactions list, the plan) | Unchanged; a variant can keep a short header of the right column sticky if the left one is long |
| 4 | Today's look | One of the variants, so the owner can compare |

## Tasks
- [ ] Owner answers the questions and confirms the priority.
- [ ] References (Mobbin: "dashboard", "budget overview", "two column"; open product sites).
- [ ] 3 variants on the canvas `i057-month-column-own-height`, Playwright-checked; owner picks; final prototype approved.
- [ ] Frontend: the column not sticky and its blocks at their own height on both pages; `FitColumn` and the grab bar
      removed or simplified where nothing uses them; the B-007 / B-008 fixes checked still right.
- [ ] Tests: unit and E2E that read the old behaviour (I-047's halves, I-052's grab bar, B-007, B-008) updated;
      screenshots at 1440 px (light, dark), short and long months, and 375 px unchanged.

## Design
References: — · Design canvas: `fafytib://canvas/pup-budget-planner/i057-month-column-own-height` · Chosen variant: — ·
Final prototype approved: —

## Tests
- Unit: —
- E2E (Playwright): —
- Screens checked in Playwright screenshots (phone / desktop, light / dark): —

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056, I-058 and I-059; built on its own branch after approval.
- Undoes the sticky, fitted column of F-020 / F-033, the halves of I-047 and the grab bar of I-052; their description
  files stay as they are.
