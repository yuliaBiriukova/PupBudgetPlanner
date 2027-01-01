# B-046 · A month that ended can't put its saved money into a jar

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: a broken flow) |
| Status | Todo |
| Branch | `bugfix/B-046-no-saved-money-into-jars` |
| Found in | Owner, 2027-01-01, production, phone, the family's December 2026 |
| Approved | — |

## Steps to reproduce
1. As in B-045: put money from earlier months into jars in December.
2. When December is over, look at "December is over" on its Jars card.

## Expected
What December saved can be put into a jar.

## Actual
In B-045's example: 10 000 ₴ left of the budgets and 9 000 ₴ income minus expenses, then "304 000 ₴ of it is in jars already.
Nothing more to put into jars." There is no button.

## Root cause
The same as [B-045](../B-045-earlier-money-in-jars-over-budget/B-045-earlier-money-in-jars-over-budget.md). The card offers
what the month saved less what is in jars already, and "in jars already" is all the money put in by hand that month
(`SavedCard` in `BudgetJars.tsx`; the server checks the same in `JarService.PutSavedMoneyAsync`). Here 304 000 ₴, mostly
earned earlier, is far more than the 10 000 ₴ saved, so nothing seems to be left.

## Fix (proposed)
None of its own: once earlier money doesn't count against the month (B-045), the button comes back. 4 000 ₴ went
to taxes, so it would offer up to 6 000 ₴ (left of the budgets) or 5 000 ₴ (income minus expenses).

## Tests
- E2E: earlier money put into a jar during a month; the month's saved money can still be put into a jar.
