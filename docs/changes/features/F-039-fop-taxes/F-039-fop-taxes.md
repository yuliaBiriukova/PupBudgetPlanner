# F-039 · Taxes of a ФОП worked out from income and planned in the month

| | |
|---|---|
| Type | Feature |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-039-fop-taxes` |
| Design | 🎨 3 prototype stories required (tax settings, the month's tax on the Budget page, the hint when adding income) |
| Approved | — (questions Q-020 first, then the final prototype) |

## Goal

"Let's plan taxes calculation, because it's a percentage of the salary. In Ukraine we pay 6% of income + ЄСВ. This is
counted only for the money that comes to ФОП accounts or which is counted as Salary. Let's think how this can be
implemented to simplify budget planning with taxes" (owner, 2026-12-12).

Today taxes are a plain expense category (Home expenses → Taxes): the person works out 6% by hand, plans it as a budget
line each month and, as the tax is paid once a quarter, the paying month goes over while the others look better than
they are.

## Background (to check against the law before building)
- ФОП group 3 without VAT: single tax 5% of income plus the military levy 1% (from 2025): 6% together.
- ЄСВ: a fixed sum a month, 22% of the minimum wage, whatever the income.
- Both are paid quarterly (the single tax after the quarter's declaration, ЄСВ by the 20th of the next month after the
  quarter); paying earlier, monthly, is allowed.
- Income in another currency is counted in hryvnias at the NBU rate of the day it came in.

## Agreed (owner, 2026-12-12: "I agree to the points that you described")
1. **What is taxed.** An account can be marked **ФОП account** (account form); every income into it is taxed. An
   income category can be marked **Taxed** too, for taxed income that lands elsewhere. Transfers are never income, so
   moving money from the ФОП account to a card isn't taxed twice.
2. **Rates in Settings → Taxes:** "I pay taxes as a ФОП", the rate (6% by default, with "5% single tax + 1% military
   levy" under it) and ЄСВ a month (the current amount by default), editable. Each person their own (in the owner's family
   each spouse has theirs); the family's plan has none.
3. **The month's tax** = rate × the month's taxed income (in ₴ at the day's NBU rate) + ЄСВ: an estimate to plan with.
4. **On the Budget page** a **Taxes** line of its own, filled in by the app: "6% of 52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴".
   It comes out of what's left of the month like jar money (I-043), so the month's left is what is yours to spend.
5. **How the tax is paid: the person chooses** (owner: "user should be able to choose"):
   - **Once a quarter (tax reserve):** each month's tax is set aside in a *Taxes* jar; the quarter's payment is paid
     from it (F-038's *From jar*), so the paying month doesn't go over. The owner's family pays this way.
   - **Every month:** the tax is the Taxes category's budget for the month, and paying it is an expense against it.
6. **The actual payment is a transaction.** The tax really paid can differ from the app's estimate: the person adds it
   as an expense in the Taxes category when it's paid (owner, 2026-12-12).
7. **Quick-add:** adding income to a ФОП account shows "Tax 6%: 3 120 ₴" under the amount.
8. **Reports:** unchanged: the payment is an expense in Taxes when it's paid.

## Acceptance criteria
To be written from the owner's answers to the questions below.

## Questions for the owner (Q-020, still open)
| # | Question | Proposal |
|---|---|---|
| 1 | Is your Salary taxed by you as a ФОП, or already by an employer? So: is Salary marked *Taxed* by default? | Not by default: income on ФОП accounts is what's taxed; a category can be marked by hand |
| 2 | The month's tax before income comes in: from the whole month's budget, or from a separate "expected ФОП income"? | From the month's budget until income comes in, then from what came in |
| 3 | ЄСВ in a month with no income | Still counted (it's due anyway) |
| 4 | Which category the payment goes to | *Taxes* by default (older accounts have *Tax*), another can be picked in Settings → Taxes |
| 5 | Tax reserve: when is the money set aside? | Each taxed income puts its 6% into the *Taxes* jar on the account it came to, on its day; ЄСВ once a month, on the 1st, from the ФОП account |
| 6 | Tax reserve: the payment differs from what's in the jar | Paid from the jar up to what it holds; anything left stays for the next quarter; a shortfall counts against the paying month (F-038's rule) |
| 7 | The *Taxes* jar | A jar like the others on the Jars page, marked "Tax reserve", filled only by the app; money can be taken out by hand |
| 8 | Every-month way: can the Taxes budget be changed by hand? | No, the app fills it; the payment counts against it, over or under as usual |
| 9 | Switching ways mid-quarter | Allowed from the next month; what's in the *Taxes* jar stays there |
| 10 | The family's month: a member's tax payment in a Family *Taxes* category | Paid from the tax reserve, it doesn't count in the family's month (F-038); paid monthly, it counts as any expense |

## Tasks
- [ ] Owner answers Q-020; acceptance criteria written; owner approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/F-039-fop-taxes/`; final prototype; approval.
- [ ] Backend: the ФОП account and Taxed category marks, tax settings, the month's tax in `MonthBudget`; migrations.
- [ ] Frontend: settings, the account form's mark, the Budget page's Taxes line, the quick-add hint.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules, an ADR for how the tax is counted.

## Notes
- Owner's request of 2026-12-12 (point 4), planned on `plan/budget-layout-jars-taxes`.
- The tax reserve depends on [F-038](../F-038-pay-from-a-jar/F-038-pay-from-a-jar.md) (pay an expense from a jar).
