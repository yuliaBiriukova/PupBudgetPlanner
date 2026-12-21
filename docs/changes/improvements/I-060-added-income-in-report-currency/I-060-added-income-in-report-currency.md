# I-060 · An income added to a budget in another currency is summed in the report currency

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium (confirmed by the owner on the canvas, round 1) |
| Status | Done |
| Branch | `improvement/I-060-added-income-in-report-currency` |
| Canvas | `fafytib://canvas/pup-budget-planner/i060-added-income-in-report-currency` (the plan, for approval) |
| Design | proposed: no prototype round, as I-042 (figures in the brackets and the slip's hint); screenshots sent to the owner before the PR |
| Approved | 2026-12-21, by the owner on the canvas `i060-added-income-in-report-currency`, round 1 (Approve); the proposals to questions 1–6 accepted |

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

Checked against I-053 on 2026-12-21: an income now raises both months (the person's and the family's), and money taken
out of a jar to spend raises them too.

- [x] **When it applies**: the month's budget is kept in another currency than the report currency (I-042), and
      something added to it (an income, I-049, or money taken out of a jar, I-053) is in another currency than the
      budget's. Then each part is turned into the **report currency** on its own and summed there: the budget planned
      at today's NBU rate (as the slip already shows it, "$1 300 ≈ 53 755 ₴"), each part added at the NBU rate of its
      day (none needed when it is in the report currency).
- [x] **All or nothing**: once one part added is in another currency, the whole budget is summed in the report
      currency, a dollar income added to the same month too (at the NBU rate of its day). With every part in the
      budget's own currency it is summed in it as today ("$1 300 + $200 = $1 500 ≈ 61 755 ₴").
- [x] **The income form**: *Add to December's budget (53 755 ₴ → 55 755 ₴)*, the brackets in the report currency. With
      both months planned, *Yours* and *The family's* each the same way. The "≈ … at the NBU rate of …" line only for
      money in another currency than the one the budget is summed in (written first as "in neither the report
      currency nor the budget's"; once the sum is in hryvnias a dollar income is turned too, so it says so).
- [x] **The jar's Take out window**: its *Add to December's budget* brackets the same way.
- [x] **The slip's hint** lists each part in its own currency and the sum in the report currency: *Planned* $1 300,
      *Gifts* + 2 000 ₴, *Budget* 55 755 ₴. A screen reader hears the same.
- [x] **The slip**: "Left of 55 755 ₴", the figure dotted for the hint; left, spent, the bar, *Free* / *Over* and "How
      the … is planned" count against it as now, in the report currency.
- [x] **The budget's editor** still shows and saves what was planned, in its own currency ($1 300).
- [x] Works in a person's month and in the family's month (*Mine / Family*); the family's sum is in the family's
      currency (the family owner's report currency), as the family's plan is today.
- [x] Nothing changes for a budget kept in the report currency: every part is already summed in it.

## Questions (owner accepted the proposals on the canvas, round 1, 2026-12-21)
| # | Question | Proposal |
|---|---|---|
| 1 | An income in the budget's own currency ($ into a $ budget), nothing else added | Unchanged: summed in dollars, "≈ … ₴" beside it as now |
| 2 | A month with both a dollar income and a hryvnia gift added | All in the report currency: the dollar income turned at the NBU rate of its day |
| 3 | Money taken out of a jar (I-053) in another currency than the budget | The same rule as an income, in the hint and the Take out window |
| 4 | The slip's "Left of …" when the parts are in different currencies | The sum in the report currency, "Left of 55 755 ₴", dotted for the hint |
| 5 | Which rates | The planned dollars at today's NBU rate (as the slip shows them now), each part added at the NBU rate of its day, so its value doesn't change later |
| 6 | A prototype round? | No, as I-042: only figures change in the brackets and the hint; screenshots before the PR |

## Tasks
- [x] Owner confirms the priority and answers the questions.
- [x] Owner approves the description.
- [x] Backend: each part added keeps its own currency and amount next to its value in the budget's sum; the month says
      what was planned (in its currency) and the sum's currency; the sum in the report currency when the parts differ;
      the family's month too. No migration: amounts are still worked out on each read (ADR 0042).
- [x] Frontend: the income form's and the Take out window's brackets and rate line; the slip's figure and hint.
- [x] Tests (backend, Vitest, E2E), screenshots at 375 and 1440 px, light and dark; docs: PRODUCT.md rules 14 and 15,
      an amendment to ADR 0042.

## Notes
- Builds on [I-049](../I-049-income-adds-to-budget/I-049-income-adds-to-budget.md) and
  [I-042](../I-042-month-budget-currency/I-042-month-budget-currency.md).
- Planned on 2026-12-14 as I-054 on a local branch that was never pushed; that ID went to another change
  ([I-054](../I-054-repeat-only-changed-tests/I-054-repeat-only-changed-tests.md)), so it was added to the backlog as
  I-060 on 2026-12-19 (the owner: "Add it as I-060").
- Written before [I-053](../I-053-spending-jar-money/I-053-spending-jar-money.md), which dropped the form's *Mine /
  Family* switch (an income now raises both months) and added jar take-outs to the budget; the criteria were checked
  against it on 2026-12-21 (take-outs follow the same rule, question 3).
