# I-042 · The month's budget in its own currency, kept with the plan

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | High (wrong money data: a report currency change rewrites every plan) |
| Status | Todo |
| Branch | `improvement/I-042-month-budget-currency` |
| Design | to agree with the owner: no prototype round, as I-041 (a currency beside the total's amount), screenshots before the PR |
| Approved | — |

## Goal

"I get my salary in dollars but spend hryvnias" (owner, 2026-12-11). The month's total can be planned in another
currency than the report currency, as a category's budget can since I-041.

It also fixes a gap found in the budget flow review (2026-12-11): a month's plan keeps its amounts but not their
currency (`BudgetMonth` and the family's month have no currency field). The total, the groups and the categories
without a currency of their own are read in whatever the report currency is **today**, so changing it in Settings
(UAH → USD) turns a 30 000 ₴ plan into $30 000, past months included, with no warning. The family's plan follows the
family owner's report currency the same way.

## Acceptance criteria
- [ ] The month's total dialog has a currency beside the amount, the report currency by default; any currency the NBU
      has a rate for can be picked.
- [ ] Changing the month's currency **doesn't** change the default for categories: a new category budget (and a group's)
      still starts in the report currency (owner, 2026-12-11).
- [ ] The total keeps its amount in its currency ($2 000). The slip shows it with the report currency at today's NBU
      rate ("$2 000 ≈ 82 700 ₴"); spending counts against it converted at the NBU rate of each expense's day.
- [ ] The rule "the groups and jars fit within the total" compares them in the total's currency at today's rate,
      refused only for what a change makes worse (as I-041).
- [ ] Every amount of a plan is kept with its currency. Changing the report currency in Settings changes no plan's
      amounts, in past or future months.
- [ ] Existing plans keep the currency they are read in today (the person's report currency when the change ships;
      the family owner's for a family's plan).
- [ ] *Start from last month* copies the total's currency.
- [ ] Works in a person's own plan and in the family's plan.

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Does a group's own budget get a currency picker too? | Yes, like a category's, the report currency by default |
| 2 | The month's saved money (F-034) with a total in dollars: in which currency? | In the total's currency, with the report currency beside it |
| 3 | The Transactions box and quick-add "This month: … left" with a total in dollars | In the total's currency, as I-041 shows a dollar category |

## Tasks
- [ ] Owner answers the questions and approves the description.
- [ ] Backend: the plan's currencies kept (migration filling today's report currency), the total's currency, rules at
      today's rate, Start copies it; family month too; ADR update (0037 / 0040).
- [ ] Frontend: the currency beside the total's amount, the slip's "≈ … ₴", the box and the quick-add line.
- [ ] Tests (below); docs: PRODUCT.md business rules, ARCHITECTURE.md.

## Tests
- Unit: builder and rules with a dollar total; a report currency change leaves a plan's amounts as they were.
- E2E (Playwright): plan the month in dollars, add hryvnia expenses, change the report currency, the plan still reads
  the same.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the total's dialog, the slip.

## Notes
- From the budget flow review (2026-12-11), finding 1, and the owner's answer to it.
- Builds on I-041 (category budgets in another currency). Best built before I-044 and B-032, which rely on the total.
