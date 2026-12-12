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

## Proposal (Claude, 2026-12-12; for the owner to choose)
1. **What is taxed.** An account can be marked **ФОП account** (account form); every income into it is taxed. An
   income category can be marked **Taxed** too (Salary by default), for taxed income that lands elsewhere. Transfers are
   never income, so moving money from the ФОП account to a card isn't taxed twice.
2. **Rates in Settings → Taxes:** "I pay taxes as a ФОП", the rate (6% by default, with "5% single tax + 1% military
   levy" under it) and ЄСВ a month (the current amount by default). Each person their own; the family's plan has none.
3. **The month's tax** = rate × the month's taxed income (in ₴ at the day's NBU rate) + ЄСВ. Before income comes in,
   it's worked out from the month's budget (what you expect to earn), then from what actually came in.
4. **On the Budget page** a **Taxes** line of its own, filled in by the app: "6% of 52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴".
   It comes out of what's left of the month like jar money (I-043), so the month's left is what is yours to spend.
5. **Quarterly payment** (two ways, owner picks):
   - **A. Tax reserve:** each month's tax is set aside in a *Taxes* jar automatically; the quarter's payment is paid from
     it (F-038's *From jar*), so the paying month doesn't go over. Fits paying once a quarter.
   - **B. Monthly expense:** the tax is the Taxes category's budget for the month, and paying it is an expense against
     it. Simple, fits paying monthly; with quarterly payments the paying month goes over.
6. **Quick-add:** adding income to a ФОП account shows "Tax 6%: 3 120 ₴" under the amount.
7. **Reports:** unchanged: the payment is an expense in Taxes when it's paid.

## Acceptance criteria
To be written from the owner's answers to Q-020.

## Questions for the owner (Q-020)
| # | Question | Proposal |
|---|---|---|
| 1 | Which income is taxed: income into accounts marked ФОП, and income in a category marked Taxed (Salary)? Is your Salary taxed by you, or already by an employer? | Both marks; Salary marked Taxed by default, can be unmarked |
| 2 | Rate and ЄСВ: settings with defaults, each person their own? | Yes; 6% and the current ЄСВ, editable |
| 3 | Do you pay monthly or quarterly? So: tax reserve in a jar (A) or a monthly expense (B)? | A (needs F-038 first) |
| 4 | The month's tax before income comes in: from the month's budget? All of it, or only the part expected on ФОП accounts? | From the month's budget until income comes in, then the actual |
| 5 | ЄСВ in a month with no income | Still counted (it's due anyway) |
| 6 | Family's plan | No taxes there: they're each person's own; a member's tax shows in their own month |

## Tasks
- [ ] Owner answers Q-020; acceptance criteria written; owner approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/F-039-fop-taxes/`; final prototype; approval.
- [ ] Backend: the ФОП account and Taxed category marks, tax settings, the month's tax in `MonthBudget`; migrations.
- [ ] Frontend: settings, the account form's mark, the Budget page's Taxes line, the quick-add hint.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules, an ADR for how the tax is counted.

## Notes
- Owner's request of 2026-12-12 (point 4), planned on `plan/budget-layout-jars-taxes`.
- Way A depends on [F-038](../F-038-pay-from-a-jar/F-038-pay-from-a-jar.md) (pay an expense from a jar).
