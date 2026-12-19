# I-057 · The month column's blocks take the room they need, not a sticky column

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (Transactions' column too, M3) |
| Priority | Medium (proposed by Claude) |
| Status | Done |
| Branch | `improvement/I-057-month-column-own-height` |
| Design | 🎨 3 variants on the design canvas required (it changes how two main pages look on the desktop; today's look is one option) |
| Approved | 2026-12-19, on the canvas `i057-month-column-own-height`, round 2 (*Approve*): the plan and the final prototype |

## Goal

"The left section blocks should take as much space as they need instead of being sticky" (owner, 2026-12-18). On the
desktop the left column of the Budget and Transactions pages (`FitColumn`, F-020 / F-033, I-047, I-052) is sticky and
fits the window: its lists scroll inside small boxes, half the column each on Budget, and need I-052's grab bar to show
all their rows. The owner wants each block as tall as its content and the column to scroll with the page.

## Acceptance criteria
- [x] Desktop (from 1024 px, where the two columns start): each block of the left column is as tall as its content, with
      no scroll of its own: Budget's *Who spent it* (the family's month), *How the … is planned*, *Spent outside the
      plan*; Transactions' Budget box, calendar and *Where it went*.
- [x] A list in the column shows its first 10 rows; with more, *Show all* under it shows every row (owner,
      2026-12-18). A list of 10 rows or fewer shows whole, with no *Show all*.
- [x] With all rows shown, *Show less* puts the list back to 10 rows. *Show all* is not remembered: a reload, another
      month, period or filter shows 10 rows again (owner, 2026-12-18).
- [x] *Show all 13* is a quiet grey line with a chevron, its number the list's rows, close to the divider under it (owner,
      round 1). It comes under each list on its own.
- [x] On Transactions, picking a category keeps the list as it is. A picked category past the 10th row (after a reload)
      opens the whole list, so the picked row is always on screen.
- [x] The left column is not sticky: it scrolls with the page, like the right one.
- [x] I-052's grab bars and I-047's half-and-half split are gone: *Show all* takes their place.
- [x] A person's and the family's month alike.
- [x] The phone and tablet, where these blocks are already in the page's own scroll, don't change.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | Which pages? | Budget and Transactions, the two that use `FitColumn` |
| 2 | Long lists (thirty categories) | **Owner, 2026-12-18: show 10 rows by default and all of them when *Show all* is clicked.** *Show less* puts it back to 10 rows; *Show all* is not remembered (owner, 2026-12-18) |
| 3 | The right column (the transactions list, the plan) | Unchanged; a variant can keep a short header of the right column sticky if the left one is long |
| 4 | Today's look | One of the variants, so the owner can compare |

## Tasks
- [x] Owner answers the questions (on the canvas, rounds 1 and 2).
- [x] References (Mobbin).
- [x] 3 variants and today's look on the canvas `i057-month-column-own-height`, Playwright-checked; owner picks; final prototype approved.
- [x] Frontend: the column not sticky and its blocks at their own height on both pages; `FitColumn` and the grab bar
      removed, nothing else used them; the B-007 / B-008 fixes checked still right.
- [x] Tests: unit and E2E that read the old behaviour (I-047's halves, I-052's grab bar, B-007, B-008) updated;
      screenshots at 1440 px (light, dark), short and long months, and 375 px unchanged.

## Design
References (Mobbin, 2026-12-19):
- [Monarch, spending report](https://mobbin.com/screens/a2e2ed59-e4fb-4911-9a80-4906440f42b1): a quiet *Show all
  categories* line with a chevron under the list: the variant *A quiet line*.
- [Rocket Money, spending](https://mobbin.com/screens/2c672084-8391-462c-b8d1-44fe11646973): a side column in the page's
  scroll, each card as tall as its rows, *See more* as a full-width button: the variant *A wide button*.
- [YNAB, plan](https://mobbin.com/screens/47bbf997-d582-4c68-97b8-34bcbd7a7832): a side column of blocks at their own
  height, beside a long list of categories.

Rounds:
- Round 1 (2026-12-19), "How should a long list say there is more?", on the Budget page with 13 planned rows and 9 spent
  outside the plan: *A row with the rest added up* (recommended: the hidden rows' sum and share, so the list still adds
  up), *A quiet line*, *A wide button*, *Sticky column (today)*. Answer: *A quiet line*, "but make the
  gap between "show all X" and divider smaller".
- Round 2 (2026-12-19), the final prototype for approval: the quiet line on the Budget page (16 px closer to the divider)
  and on Transactions. Answer: *Approve*.

Design canvas: `fafytib://canvas/pup-budget-planner/i057-month-column-own-height` · Chosen variant: *A quiet
line* · Final prototype approved: 2026-12-19, round 2

## Tests
- Unit: `ShowAll.test.tsx` (10 rows, all, back to 10 with its line on screen, a picked row past the 10th);
  `BudgetPage.test.tsx` (the desktop's cut, another month starts at 10 again, every row on the phone and tablet).
- E2E (Playwright): `budget.spec.ts` (the column scrolls with the page, *Show all*, *Show less*, a reload) in place of
  I-052's grab bar test; `transactions.spec.ts` (the last of 14 categories picked, also after a reload) in place of the
  B-007 / B-008 one, whose sticky column is gone.
- Screens checked in Playwright screenshots: both pages at 1440 px, light and dark, folded, opened and at the page's end;
  Budget at 375 px, unchanged.

## Build notes
- `ShowAll` (the line) and `useFirstRows` (the cut) in `shared/ui`, used by the three lists. Removed: `FitColumn`,
  `GrabBar`, `listRoom`, `useHidesRows` and their styles and texts. `FadingScrollArea`, shown only in the grab bar's
  story, got its own.
- *What's not planned in a group* counts as one of the plan's rows, the last one.
- *Show less* brings its line back on screen when the rows it hides were above it.

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056, I-058 and I-059; built on its own branch after approval.
- Undoes the sticky, fitted column of F-020 / F-033, the halves of I-047 and the grab bar of I-052; their description
  files stay as they are.
