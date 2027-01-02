# I-064 · A finished month doesn't follow today's exchange rate

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium (proposed: a finished month's money changes by itself, but "income minus expenses" is right) |
| Status | Todo |
| Branch | `improvement/I-064-finished-month-keeps-its-rate` |
| Design | proposed: no prototype round, as I-042 (only figures change); screenshots sent to the owner before the PR |
| Approved | — |

## Goal

A budget kept in another currency than the report currency is counted at today's NBU rate (I-042), also when its month is
over. So a finished month's *Left* and *Free* change each time the rate changes. The saved money "left of the budgets" then
also has a part that is only a rate difference: nobody saved it. Found by the owner on 2027-01-02, when the two saved amounts
of a finished month differed though the planned salary came in exactly.

An example with made-up amounts. December's budget is $1 000, and a salary of $1 000 came in on 10 December. 38 000 ₴ is
spent. There are no taxes.

| | Rate | Budget | Left of the budgets |
|---|---|---|---|
| Income minus expenses (right today) | 41.00, the salary's day | (income 41 000 ₴) | (3 000 ₴) |
| Now, opened in January | 41.50, today's | 41 500 ₴ | 3 500 ₴, and another amount tomorrow |
| Option A | 41.20, the month's last day | 41 200 ₴ | 3 200 ₴, always |
| Option B | 41.00, the days the income came in | 41 000 ₴ | 3 000 ₴, always |

## The choice (owner)

- **Option A: the rate of the month's last day.** Simple, and one rate for the whole plan. A small gap to "income minus
  expenses" can stay.
- **Option B: the rates of the days the income came in.** The planned dollars that came in count at the rates of their days,
  so the rate gap goes away when the income came as planned. It has more rules: see questions 2 and 3.

## Acceptance criteria
- [ ] Once a month is over, its budget in another currency counts at a rate that doesn't change later (by the option picked).
- [ ] The slip (*Left*, *Free* / *Over*), the saved money, the form that puts it into jars, the Transactions box and the
      server's check of what can go into jars all use the same rate.
- [ ] The running month and the months ahead count at today's rate, as now.
- [ ] The amounts planned stay as they are, in their own currency.
- [ ] Works in a person's month and in the family's month.
- [ ] Nothing changes for a budget kept in the report currency.

## Questions
| # | Question | Proposal |
|---|---|---|
| 1 | Option A or option B? | Open: the owner picks |
| 2 | Option B: less came in than planned, or nothing in the budget's currency. Which rate for the rest? | The rate of the month's last day |
| 3 | Option B: more came in, in the budget's currency, than planned. Which of it sets the rate? | The average rate of all of it, without the incomes added to the budget (I-049), which count on their own |
| 4 | Groups, categories and jars planned in another currency, in a finished month | The rate of the month's last day, with both options |
| 5 | A finished month's saved money is in jars already, and the new rate makes what's left smaller than that | Nothing is taken out of the jars; nothing more can be put in |

## Tasks
- [ ] Owner confirms the priority and answers the questions.
- [ ] Owner approves the description.
- [ ] Backend: the rate by the month instead of always today's (`LineRates.TodayAsync` and the jars' plan rates), for the
      person's and the family's month.
- [ ] Frontend: check the texts that say "today's rate" in a finished month.
- [ ] Tests (below); docs: PRODUCT.md rules 9 and 14, an ADR amendment.

## Tests
- Unit: a finished month in dollars gives the same amounts on two days with different rates; the running month follows today's
  rate; the family's month the same.
- E2E (Playwright): a finished month with a dollar budget: the saved money and the slip say the same amount.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the slip and the saved money card.

## Notes
- Changes a rule of [I-042](../I-042-month-budget-currency/I-042-month-budget-currency.md) (the total at today's NBU rate) and
  question 5 of [I-060](../I-060-added-income-in-report-currency/I-060-added-income-in-report-currency.md), for finished
  months only.
- The two saved amounts can still differ for other reasons, which is right: less or more income than planned, income not
  added to the budget, expenses not counted in it (I-053), money taken out of a jar.
