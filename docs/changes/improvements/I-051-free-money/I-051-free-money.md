# I-051 · The month's free money: its budget less what's planned and what was spent past the plan

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-051-free-money` |
| Design | 🎨 3 prototype stories required (where the figure shows and how it reads below zero) |
| Approved | — |

## Goal

"The page should show how much free money I have, which equals the month's budget − planned budget (counting jars) −
spent over budget" (owner, 2026-12-12). Today the slip says "21 154 ₴ of the budget isn't planned in any group", which is
the budget − the planned groups − the jars planned: it doesn't count what was spent past the plan, so it promises money
that is gone.

## Acceptance criteria
- [ ] The Budget page shows **Free: X** = the month's budget − what's planned (groups and categories, jars) − what was
      spent past the plan.
- [ ] "Spent past the plan" = spending in categories without a budget (*Spent outside the plan*) + what a planned
      category or group spent above its budget (a line counts as the larger of its budget and its spending).
- [ ] Spending outside the plan that still fits in the free money isn't "over": it just wasn't planned, and the free
      money goes down by it (owner, 2026-12-12).
- [ ] Only when the planned lines + the planned jars + the spending past the plan come to more than the month's budget
      does the page say the month **went over the budget**, by how much ("Over the budget by 6 000 ₴"), in red.
- [ ] It replaces the slip's "… isn't planned in any group" line; it also shows in the sticky header next to "left".
- [ ] Only the Budget page: quick-add and the Transactions box keep "left".
- [ ] A person's month and the family's month alike.

## Answers (owner, 2026-12-12)
| # | Question | Answer |
|---|---|---|
| 1 | Does spending in categories without a budget count as "spent over budget"? | Not by itself: within the month's budget it only wasn't planned (it lowers the free money); over budget is when planned + jars + spent outside the plan > the month's budget |
| 2 | Does it replace I-048's "… after jars" figure? | Yes: I-048 dropped |
| 3 | Where it shows | On the slip in place of the "isn't planned" line, and in the sticky header next to "left"; 3 variants in the design round |
| 4 | Also in quick-add and the Transactions box? | No, only the Budget page |
| 5 | A planned category that spent more than its budget: does the extra lower the free money? | Yes (owner agreed to Claude's reading of "spent over budget") |

## Tasks
- [x] Owner answers the questions (2026-12-12).
- [ ] Owner approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/I-051-free-money/`; final prototype; approval.
- [ ] Frontend: the figure in `budget.ts` (`linesOf`), the slip and header.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules.

## Notes
- Owner's point of 2026-12-12 (second list, point 3), planned on `plan/budget-layout-jars-taxes`.
- Replaces [I-048](../I-048-left-after-planned-jars/I-048-left-after-planned-jars.md) (dropped, answer 2).
- F-039's tax reserve releases what a tax payment didn't use into this free money.
