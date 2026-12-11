# I-046 · *Where the … goes* says what is spent, not only what is planned

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium (proposed: misleading figures in the Budget page's side column, desktop only) |
| Status | Todo |
| Branch | `improvement/I-046-where-it-goes-spending` |
| Design | 🎨 3 prototype stories required (the *Where the … goes* block on the Budget page, a person's and the family's) |
| Approved | — (asked for by the owner, 2026-12-11; the description and the final prototype wait for approval) |

## Goal

*Where the 98 319 ₴ goes* splits the month's total only by the budgets given to groups and their categories. With a
total set and nothing planned in any group it shows the whole total as "Not in any group, 100 %", even after money was
spent in a group (owner, 2026-12-11: "why it says that all budget is not in any group even though something was
spent?"). The block should not read as if nothing happened in the month: it says what was spent where, or at least
says plainly that it shows the plan.

## Acceptance criteria
- [ ] With a total and spending in groups without a budget, *Where the … goes* no longer reads as if no money went to
      any group: what the owner picks in the design round is shown (the options below, or a mix).
- [ ] The slip's line "… of the total isn't in any group" says the same as the block.
- [ ] A group with a budget, a group with only spending and the part in no group can be told apart in the bar and
      the legend, in light and dark.
- [ ] Works the same on the family's month (Whose money: Family).
- [ ] A month with budgets in its groups reads as today where nothing changes.

## Tasks
- [ ] References (Mobbin and open examples: how budget apps show planned against spent for the whole month).
- [ ] 3 prototype stories in `frontend/src/prototypes/I-046-where-it-goes-spending/`; the owner picks; the final
      prototype approved.
- [ ] Owner approves the description and the final prototype.
- [ ] Frontend: the block, the slip's line, i18n.
- [ ] Tests (below).

## Design
Options to show in the design round (not decided):
1. **Planned and spent in one bar**: each group's part of the total as today, its spending filled in on it; a group
   with only spending shows it too, and "Not in any group" counts only what is neither planned nor spent.
2. **Two bars**: *Planned* (today's) and *Spent* split by groups, with each group's figures in the legend.
3. **Today's block, said as the plan**: a title such as *How the 98 319 ₴ is planned*, and with nothing planned a line
   saying so ("No group has a budget yet; 1 000 ₴ was spent in Daily living") instead of the 100 % bar.

References: —
Prototype stories: —
Chosen variant: — · Final prototype approved: —

## Tests
- Unit: the split by groups with spending in groups without a budget (`budget.test.ts`); `BudgetPage.test.tsx` and
  `FamilyBudget.test.tsx` for the block and the slip's line.
- E2E (Playwright): a month with a total and an expense in a group without a budget shows it in the block.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the Budget page with nothing planned in
  groups, with some planned, and the family's month.

## Notes
- Found by the owner on 2026-12-11 while checking I-042 (a family month planned in euros, 1 000 ₴ spent in Daily
  living with no budget). Today's behaviour is as F-033 built it: the bar splits the total by the groups' budgets
  (`unplanned = total − planned − jars` in `budget.ts`); spending outside the plan is listed in *Spent outside the
  plan* under it.
