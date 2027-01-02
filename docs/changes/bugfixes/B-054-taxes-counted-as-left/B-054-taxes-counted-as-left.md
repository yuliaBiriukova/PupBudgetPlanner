# B-054 · Money set aside for taxes counts as left of the budget

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: wrong money data on a main screen) |
| Status | Done |
| Branch | `bugfix/B-054-taxes-counted-as-left`, in one PR with B-055 |
| Found in | Owner, 2027-01-02, production: the family's December on the Budget page |
| Approved | 2027-01-02, by the owner in chat, after the cause was explained: "if money is set aside for taxes then they are not left of the budget … report as bug and fix" |

## Steps to reproduce
An example with made-up amounts: a budget of 50 000 ₴, 52 000 ₴ of taxed income, 40 000 ₴ spent, 5 000 ₴ set aside for taxes.
Open the month on the Budget page and look at *Jars*, the saved money.

## Expected
5 000 ₴ left of the budgets, as the slip says (*Unspent*), and 7 000 ₴ of income minus expenses and taxes.

## Actual
"10 000 ₴ left of the budgets", "12 000 ₴ income minus expenses" and "5 000 ₴ of it is in jars already".

## Root cause
The quarterly taxes were added to the month's money put into jars (`SavedMoney.IntoJars`, F-039), and both saved amounts are
shown before it. So the taxes looked like saved money that went into a jar, though they can't go into another one. What could
be put into jars was right: the form and the server took the taxes off.

## Fix
1. Both saved amounts are less the month's taxes set aside. The second one then reads "income minus expenses and taxes".
2. "… of it is in jars already" counts only money put into jars, not the taxes.
3. When spending and taxes took everything, the card says so; before, it would blame the spending alone.
4. The slip at the top, and what can go into jars, stay as they are. The same for a person's month and the family's.

## Tests
- [x] Unit (server): both amounts are less the taxes, never below zero for what's left; the taxes aren't in the jars' money.
- [x] Unit (app): the saved money's words and amounts, and the slip's, in a month with taxes.
- [x] E2E: a month with an income, its taxes and a budget: the saved money is what the slip says is left.
