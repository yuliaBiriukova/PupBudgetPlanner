# I-038 · The Transactions page's Budget box lists more than two planned budgets

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium (owner confirmed 2026-12-09) |
| Status | Done |
| Branch | `improvement/I-038-transactions-budget-box-all-planned` |
| Design | no prototype round: the box keeps its look, with more rows and one link; shown to the owner in screenshots of the built page before the PR |
| Approved | 2026-12-09 (owner: "Approved, build it") |

## Goal

The *Budget* box on the Transactions page shows the month's left (when there is a total), its bar and **the two
tightest categories** (F-033's approved design, 2026-11-16). The owner's month has budgets for Rent, Bills, Salon/Barber,
Phone and Car insurance and for the whole Car group, but the box shows only Rent and Phone, so it reads as if the rest
isn't planned (owner, 2026-12-09).

The box shows the first few planned budgets, tightest first as now, and a link to the Budget page for the rest.

## Acceptance criteria
- [x] The box lists the planned budgets in the same order as now: by the share of the budget left
      (`tightest` in `frontend/src/features/budget/budget.ts`). **Overspent ones always come before those with 0 ₴
      left** (owner, 2026-12-09), the most over (by share) first; then 0 ₴ left, then the rest by the share left. A
      unit test pins it.
- [x] A **group with a budget of its own** (e.g. Car, 4 000 ₴) is one of the rows, placed by the same tightness order
      as the categories (owner, 2026-12-09). Its categories with their own budgets stay rows of their own.
- [x] The box shows at most the first **3** rows (owner, 2026-12-09); when there are more, a "+ X more" link under
      them opens the Budget page on this month. No link when everything fits.
- [x] A row reads as now: its name and its "left" / "over" (red when over).
- [x] The month's left and bar are unchanged.
- [x] Phone and desktop, light and dark; screen readers hear the link as "X more budgets, open the Budget page" (or
      similar).

## Questions for the owner
| # | Question | Answer / Claude's proposal |
|---|---|---|
| 1 | Order? | As now, tightest first (**owner, 2026-12-09**), overspent before 0 ₴ left (**owner, 2026-12-09**; today's share order already does this, as an overspent budget's share left is below zero) |
| 2 | How many rows before "+ X more"? | The first few with a "+ X more" link to the Budget page (**owner, 2026-12-09**). Claude proposes **3**: the box sits beside the receipts on the desktop and above them on the phone, so it stays short. **Owner agreed, 2026-12-09: 3 rows** |
| 3 | A group with a budget of its own? | Shown, placed by the same tightness order (**owner, 2026-12-09**) |
| 4 | Priority? | Medium (Claude's proposal): the box hides most of the plan, but the Budget page shows it all. **Owner confirmed, 2026-12-09** |

## Tasks
- [x] Owner answered the questions (2026-12-09).
- [x] Owner approves the change; date recorded above (2026-12-09).
- [x] `tightest` takes the groups with their own budget as rows too; the box (`BudgetLines.tsx`) shows the first 3
      and the "+ X more" link (i18n key with a plural) to the Budget page.
- [x] Unit tests: the order with a group among categories, overspent before 0 ₴ left; 3 rows and the link's count; no link when all fit. Search
      the tests for the old two-row behaviour and update them (I-033).
- [x] E2E: a month with more planned budgets than fit shows the link, and the link opens the Budget page.
- [x] Screenshots of the Transactions page at 375 and 1440 px, light and dark, sent to the owner.
- [x] DESIGN_RULES "Screen decisions" (Monthly budget, F-033): the box's row updated when built.

## Built (2026-12-09)
- `tightest` (`frontend/src/features/budget/budget.ts`) returns every planned budget below the month's: the categories
  with one and the groups with their own, by the share left (a budget of 0 counts as all spent, or as the most over
  when spent in). Ties keep the order of the page.
- `BudgetSummary` (`BudgetLines.tsx`) lists the first 3 and "+ X more" in the accent colour. The whole box was already
  the link to the Budget page (F-033), so "+ X more" is a line inside it, not a link of its own; screen readers hear
  "X more budgets, open the Budget page" (visually hidden) instead of "+ X more".
- Tests: two `budget.test.ts` tests (the order with groups; overspent before 0 left), two page tests in
  `BudgetPage.test.tsx` (3 rows and "+ 6 more" opening the Budget page; no "more" when all fit), and an E2E test in
  `budget.spec.ts`. No other test checked the old two rows.

## Notes
- If I-037 is built first, a group without its own budget is still not a row here (only groups with a budget of their
  own are), so the two changes don't overlap.
