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

## Acceptance criteria (proposed)
- [ ] The Budget page shows **Free: X**, = the month's budget − what's planned (groups and categories, jars) − what was
      spent past the plan.
- [ ] "Spent past the plan" = each budget's overspending (a category's, a group's own) + spending in categories without
      a budget (*Spent outside the plan*).
- [ ] It replaces the slip's "… isn't planned in any group" line.
- [ ] Below zero it reads as over ("6 000 ₴ over the budget") in red.
- [ ] A person's month and the family's month alike.

## Questions for the owner
| # | Question | Proposal |
|---|---|---|
| 1 | Does spending in categories without a budget (*Spent outside the plan*, 36 625 ₴ in your family's December) count as "spent over budget"? | Yes: it's money spent beyond the plan |
| 2 | Does it replace I-048's "… after jars" figure? | Yes: free money already counts the jars planned, so I-048 is dropped in favour of this |
| 3 | Where it shows | On the slip in place of the "isn't planned" line, and in the sticky header next to "left"; 3 variants in the design round |
| 4 | Also in quick-add and the Transactions box? | No, only the Budget page |

## Tasks
- [ ] Owner answers the questions and approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/I-051-free-money/`; final prototype; approval.
- [ ] Frontend: the figure in `budget.ts` (`linesOf`), the slip and header.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules.

## Notes
- Owner's point of 2026-12-12 (second list, point 3), planned on `plan/budget-layout-jars-taxes`.
- Close to [I-048](../I-048-left-after-planned-jars/I-048-left-after-planned-jars.md); see question 2.
