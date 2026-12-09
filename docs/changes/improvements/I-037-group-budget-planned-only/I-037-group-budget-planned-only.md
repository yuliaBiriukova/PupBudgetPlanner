# I-037 · A group without a budget of its own counts only its planned categories

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium (owner confirmed 2026-12-09) |
| Status | Todo |
| Branch | `improvement/I-037-group-budget-planned-only` |
| Design | not needed for the numbers; if the owner wants the unplanned spending shown in the group (question 2), one small line, shown in screenshots before the build |
| Approved | — |

## Goal

On the Budget page a group without a budget of its own shows the sum of its categories' budgets as its budget, but
counts the spending of **all** its categories against it, planned or not (F-033: "a group's: spending in all its
categories, with or without a budget of their own"). So a group reads as overspent when no plan was broken.

The owner's example (2026-12-09): in the Car group only Car insurance is planned, 1 638 ₴, and exactly 1 638 ₴ was
spent on it ("0 ₴ left"). The group's card still says **"9 955 ₴ over its categories' budgets"**, with a full red
bar and "11 593 ₴ of 1 638 ₴", because the spending in Car's other categories (fuel, repairs …) is counted too.

The group's summary should compare like with like: when the group has no budget of its own, it counts only the
categories that are planned. When the group **has** a budget of its own (a total for the whole group), it keeps
counting every category in it, as now: that budget is meant for the whole group.

## Acceptance criteria
- [ ] A group **without** a budget of its own: its spent, left / over and bar count only the spending in its
      categories that have a budget this month. The owner's example reads "1 638 ₴ of 1 638 ₴", "0 ₴ left", not over.
- [ ] A group **with** a budget of its own: unchanged, all its categories' spending counts against it.
- [ ] A group with no budget and no planned category is unchanged (it shows under "nothing planned" as now).
- [ ] What the group's line counts and what feeds the month's figures agree: "left of the budgets" (F-034,
      `LeftOfBudgets`) uses the same planned-only spending for a group without its own budget, so unplanned
      spending in such a group doesn't eat what is left of the plan. The month's total, when there is one, still
      counts all the month's expenses (F-033).
- [ ] The same rule wherever a group's left is shown from the budget (the quick-add form's "left", the Transactions
      page's budget summary), checked case by case.
- [ ] Past months are shown by the same rule (nothing is stored, it is worked out when shown).

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Priority? | Medium: the page shows a false "over" in red, but no data is wrong. **Owner confirmed, 2026-12-09** |
| 2 | The spending in a group's unplanned categories disappears from the group's line. Show it somewhere? | A quiet line under the group's categories, e.g. "+ 9 955 ₴ in categories without a budget", only when there is some, so the money spent is still visible |
| 3 | The same for the month: when there is **no** total for the month, does the slip count only planned spending too? | Check what the slip shows today without a total; follow the same rule (only planned) if it compares against the sum of the budgets |

## Tasks
- [ ] Owner answers the questions; approval recorded above.
- [ ] Backend: `BudgetBuilder` (`backend/src/PupBudgetPlanner.Application/Budgets/BudgetBuilder.cs`) sums a group's
      `Spent` from all its categories (`group.Categories.Sum(…)`); for a group without its own budget sum only the
      categories with a budget. `LeftOfBudgets` follows from it. Check the quick-add "left" and the Transactions
      summary for the same sum.
- [ ] Frontend: `frontend/src/features/budget/` reads the group's spent from the API; check nothing re-sums it, and
      the "over its categories' budgets" text.
- [ ] Unit tests: a group with no budget, one planned and one unplanned category with spending (the owner's example);
      a group with its own budget unchanged; `LeftOfBudgets` for both.
- [ ] E2E: the owner's example on the Budget page (spending in an unplanned category doesn't turn the group red).
- [ ] Screenshots of the Budget page at 375 and 1440 px, light and dark.
- [ ] F-036 (family budget) uses the same rule for the family's groups: noted in its description file when built.

## Notes
- This changes a rule F-033 set on purpose ("a group's: spending in all its categories"); the owner's request
  (2026-12-09) replaces it for groups without a budget of their own.
