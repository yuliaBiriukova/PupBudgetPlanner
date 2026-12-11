# B-032 · "Left of budgets" calls overspent money saved

| | |
|---|---|
| Type | Bugfix |
| Priority | High (wrong money data: money that was spent can be put into jars as saved) |
| Status | Todo |
| Branch | `bugfix/B-032-saved-money-ignores-overspending` |
| Found in | budget flow review, 2026-12-11, `develop` (F-034, I-037) |
| Approved | — (the owner agreed with the fix in chat, 2026-12-11: "I agree"; to confirm when the work starts) |

## Steps to reproduce
1. Plan a month: Food 10 000, Car 3 000, total 13 000; no budget for Entertainment.
2. Spend 6 000 on Food, 5 000 on Car and 3 000 on Entertainment (14 000 in all).
3. Open the Budget page, the *Jars* card's saved money.

## Expected
Nothing saved: 13 000 planned, 14 000 spent. *Put into jars* doesn't offer "left of budgets".

## Actual
"Left of budgets" is 4 000 (what Food left). Car's 2 000 over and Entertainment's 3 000 outside the plan are not
counted, so 4 000 can be put into jars as the month's saved money.

## Root cause
`BudgetBuilder.LeftOfBudgets` adds each group's leftover floored at zero (`Math.Max(0, …)`), so one group's
overspending never takes from another's leftover; groups with nothing planned add nothing, and the month's total is
not used.

## Fix
Saved money "left of budgets" = the month's total − all the month's spending, never below zero, in the total's
currency (I-042). A month without a total (from before I-044): what the groups take (as on the page) − all the month's
spending, never below zero. "Income − expenses" stays as it is.

## Tests
- Regression test that fails before the fix and passes after it: `BudgetBuilderTests`, the example above gives 0.
- Unit: a month under its total gives total − spending; a month without a total.
- E2E: the saved money in `jars.spec.ts` / `budget.spec.ts` updated to the new rule.

## Notes
- From the budget flow review (2026-12-11), finding 2.
- Best built after I-044 (the total required), so every month has a total to count against.
