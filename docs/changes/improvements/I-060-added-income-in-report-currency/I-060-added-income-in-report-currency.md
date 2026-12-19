# I-060 · An income added to a budget in another currency is summed in the report currency

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium (proposed: the figures are right but hard to read; the owner's own case, a salary in dollars) |
| Status | Todo |
| Branch | `improvement/I-060-added-income-in-report-currency` |
| Design | proposed: no prototype round, as I-042 (texts in the form's brackets and the slip's hint); screenshots sent to the owner before the PR |
| Approved | — |

## Goal

"If income is in different currency than month budget, exchange them to the month budget in report currency
separately" (owner, 2026-12-14). For example: December's budget is in dollars, the report currency is hryvnias, an
income in hryvnias is added to December's budget (I-049). The person should see the budget in brackets in the report
currency, and the Budget page's hint should list each part in its own currency (the budget planned in dollars, the
income in hryvnias) and the sum in the report currency.

Today (I-049) the income is turned into the budget's currency at the NBU rate of its day and added there: a $1 300
budget with a 2 000 ₴ gift becomes about $1 349. The form says "($1 300 → $1 349)" with "≈ $49 at the NBU rate of
…" under it, and the hint "Planned $1 300, Gifts + $49, Budget $1 349": the gift shows as dollars nobody received.

## Acceptance criteria
- [ ] When an income added is in another currency than the month's budget, each part is turned into the **report
      currency** on its own and summed there: the budget planned at today's NBU rate (as the slip already shows it,
      "$1 300 ≈ 53 755 ₴"), the income at the NBU rate of its day (none needed when it is in the report currency).
- [ ] **The income form**: *Add to December's budget (53 755 ₴ → 55 755 ₴)*, the brackets in the report currency.
      The "≈ … at the NBU rate of …" line only for an income in neither the report currency nor the budget's.
- [ ] **The slip's hint** lists each part in its own currency and the sum in the report currency: *Planned* $1 300,
      *Gifts* + 2 000 ₴, *Budget* 55 755 ₴. A screen reader hears the same.
- [ ] **The slip**: "Left of 55 755 ₴", the figure dotted for the hint; left, spent, the bar and *Free* count against
      it as now.
- [ ] Incomes in the budget's own currency are summed in it as today ("$1 300 + $200 = $1 500 ≈ …").
- [ ] Works in a person's month and in the family's month (*Mine / Family*).

## Questions (proposals; owner to confirm)
| # | Question | Proposal |
|---|---|---|
| 1 | An income in the budget's own currency ($ into a $ budget) | Unchanged: summed in dollars, "≈ … ₴" beside it as now |
| 2 | The slip's "Left of …" when the parts are in different currencies | The sum in the report currency, "Left of 55 755 ₴", dotted for the hint |
| 3 | Which rates | The planned dollars at today's NBU rate (as the slip shows them now), each income at the NBU rate of its day, so its value doesn't change later |
| 4 | A prototype round? | No, as I-042: only texts change in the form's brackets and the hint; screenshots before the PR |

## Tasks
- [ ] Owner confirms the priority and answers the questions.
- [ ] Owner approves the description.
- [ ] Backend: the month's incomes added kept with their own currency and their value in the report currency; the
      budget's sum in the report currency when the currencies differ; the family's month too.
- [ ] Frontend: the form's brackets and rate line, the slip's figure and hint.
- [ ] Tests (backend, Vitest, E2E), screenshots at 375 and 1440 px, light and dark; docs: PRODUCT.md rule 14, ADR 0042.

## Notes
- Builds on [I-049](../I-049-income-adds-to-budget/I-049-income-adds-to-budget.md) and
  [I-042](../I-042-month-budget-currency/I-042-month-budget-currency.md).
- Planned on 2026-12-14 as I-054 on a local branch that was never pushed; that ID went to another change
  ([I-054](../I-054-repeat-only-changed-tests/I-054-repeat-only-changed-tests.md)), so it was added to the backlog as
  I-060 on 2026-12-19 (the owner: "Add it as I-060").
- Written before [I-053](../I-053-spending-jar-money/I-053-spending-jar-money.md), which dropped the form's *Mine /
  Family* switch (an income now raises both months) and added jar take-outs to the budget: check the criteria against
  it before asking for approval.
