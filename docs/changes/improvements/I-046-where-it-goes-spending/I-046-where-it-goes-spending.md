# I-046 · *Spent outside the plan* on the family's month; the plan's block says "planned"

| | |
|---|---|
| Type | Improvement |
| Milestone | M14 — Family planning |
| Priority | Medium (the family's month hides spending without a budget from its side column) |
| Status | Done |
| Branch | `improvement/I-046-where-it-goes-spending` |
| Design | 🎨 final prototype (the family's Budget page with *Spent outside the plan*) |
| Approved | 2026-12-12, the final prototype ("Approved, build it") |

## Goal

*Where the 98 319 ₴ goes* splits the month's total only by the budgets given to groups and their categories. With a
total set and nothing planned in any group it shows the whole total as "Not in any group, 100 %", even after money was
spent in a group (owner, 2026-12-11: "why it says that all budget is not in any group even though something was
spent?").

On a person's month that spending is right under the block, in *Spent outside the plan*. The family's month has no
such block (F-036 left it out: its column has *Who spent* and *Where the … goes*), so there the spending without a
budget is shown nowhere in the column. The owner's call in the design round (2026-12-12): **keep *Where the … goes* as
it is, and add *Spent outside the plan* to the family's month.** Looking at the final prototype the owner found the block's
title reads as money spent, while it shows how the total is planned by group: its wording says "planned" now, a
person's month and the family's alike (owner, 2026-12-12).

## Acceptance criteria
- [x] The family's month (Whose money: Family) shows *Spent outside the plan* in its month column, under *How the … is
      planned*, as a person's month does: the family's spending in categories without a budget, biggest first, with its
      amount, its share of the month's spending and a bar.
- [x] A row opens New budget with its category picked, in the family's plan.
- [x] No spending without a budget: no block, as on a person's month.
- [x] On the desktop its list takes the column's room left and scrolls in it, as on a person's month.
- [x] The block's wording says it is the plan, on a person's month and the family's: the title *How the 60 000 ₴ is
      planned* (was *Where the 60 000 ₴ goes*), the legend's last row *Not planned in a group* (was *Not in any group*),
      and the slip's line "35 000 ₴ of the budget isn't planned in any group." (was "… isn't in any group.").
- [x] With no group (and no jar) planned, the block shows no bar and no legend, only the line "No group has a budget
      yet." under its title (owner's review of PR #139, 2026-12-12: the empty outline read as an empty field); once one
      group has a budget, the bar and the legend are as today.
- [x] The block lists what was planned (owner's review of PR #139, 2026-12-12): a group with its own budget as the
      group; a group without one as each of its categories with a budget, the category's name with its group's under
      it (every group has an "Other"). A category's row brings its group's card into view. The amounts, shares and
      *Not planned in a group* are as before.
- [x] Otherwise the block's bar and figures, and a person's *Spent outside the plan*, don't change.

## Tasks
- [x] References (Mobbin, 2026-12-12; below).
- [x] Design round: 3 variants of *Where the … goes* shown; the owner kept the block and chose *Spent outside the plan*
      on the family's month instead (2026-12-12).
- [x] Final prototype approved by the owner (2026-12-12).
- [x] Frontend: `OutsidePlan` in the family's panels on the Budget page; the three texts in `en.json`.
- [x] Tests (below).

## Design
The design round showed three ways of making *Where the … goes* say what was spent (one bar with the spending filled
in; *Planned* and *Spent* bars with a table; the block said as the plan). The owner noticed they repeat *Spent outside
the plan*, which lists the same money by category, and kept the block as it is (2026-12-12). The variants' stories are
deleted.

References (Mobbin, 2026-12-12), looked at for the round:
- [Copilot Money, web Categories](https://mobbin.com/screens/23ed1f38-be2e-4b98-ba7f-91a0aa52eb2f): spent against the
  budget on one bar per category.
- [Copilot Money, iOS monthly metrics](https://mobbin.com/screens/6ed04b22-e36a-482e-aa77-5df208859186): Spent / Budget
  side by side per category.
- [YNAB, Plan](https://mobbin.com/screens/52de0677-3f72-40f4-b305-4d72d9eedeb3): Assigned / Activity columns.
- [Monarch, Budget](https://mobbin.com/screens/56f2823a-3743-4830-a258-8f911cbca24e): with no expense budgets it says so
  in a sentence instead of an empty chart.
- [Wise, Spending](https://mobbin.com/screens/e48a261e-ef6f-475e-9769-23f742453fc1): spending by group with its share
  and a thin bar.

Final prototype (`frontend/src/prototypes/I-046-where-it-goes-spending/`, deleted with the build; the Budget page's
*Family spent outside the plan* story replaces it; a copy of the Budget page with the family's panels changed and the plan's block and the slip's line in the new wording; *Whose* and *Month* are controls):
- [Final: Spent outside the plan in the family's month](http://localhost:6006/?path=/story/prototypes-i-046-where-it-goes--final&nav=false&panel=false&globals=viewport.value:!undefined)

Final prototype approved: 2026-12-12 ("Approved, build it"): the family's month shows *Spent outside the plan* under the
plan's block, as a person's month does; the plan's block reads *How the 60 000 ₴ is planned* with *Not planned in a
group* as its last row, and the slip's line "… of the budget isn't planned in any group.", on both months.

## Tests
- Unit: `FamilyBudget.test.tsx`: the family's month lists its spending without a budget in *Spent outside the plan*;
  none without such spending; a row opens New budget with its category. `BudgetPage.test.tsx` and
  `FamilyBudget.test.tsx`: the block's title and last row and the slip's line in the new wording (search the unit and
  E2E tests for the old texts, "goes" and "isn't in any group", and update them).
- E2E (Playwright): `family-budget.spec.ts`: an expense in a family category without a budget shows in the family's
  *Spent outside the plan*.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the family's month with and without such
  spending.

## Notes
- Found by the owner on 2026-12-11 while checking I-042 (a family month planned in euros, 1 000 ₴ spent in Daily
  living with no budget). The bar splits the total by the groups' budgets (`unplanned = total − planned − jars` in
  `budget.ts`), as F-033 built it.
- Seen in the round, not in this change: a group without a budget whose spending is all in categories without one
  reads "Nothing spent" on its card, with "+ 18 000 ₴ in categories without a budget" under it (I-037's way).
