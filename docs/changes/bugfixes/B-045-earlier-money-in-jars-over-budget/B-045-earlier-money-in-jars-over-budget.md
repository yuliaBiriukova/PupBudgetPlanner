# B-045 · Money earned earlier and put into jars makes the month look far over its budget

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: wrong money data on a main screen) |
| Status | Done |
| Branch | `bugfix/B-045-earlier-money-in-jars-over-budget`; merged from `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | Owner, 2027-01-01, production, phone, the family's December 2026 |
| Approved | 2027-01-01, by the owner: **Approve** on the canvas `b045-earlier-money-in-jars`, round 2 |

## Steps to reproduce
1. Have money on an account from earlier months.
2. In December put more of it into jars than December's budget.
3. Open December on the Budget page.

## Expected
Money earned before December doesn't count against December's budget.

## Actual
An example with made-up amounts: a budget of 50 000 ₴, 40 000 ₴ spent, 300 000 ₴ of earlier money put into jars and 4 000 ₴
to taxes. The slip says "Over the 50 000 ₴: 294 000 ₴".

The figures: 50 000 − 40 000 spent − 300 000 into jars − 4 000 to taxes = −294 000.

## Root cause
Not a slip in the sums but a gap in a rule. Since [I-043](../../improvements/I-043-jar-money-in-month-left/I-043-jar-money-in-month-left.md)
all money put into jars by hand during a month comes out of that month's budget (`JarMoney.PutInDuring`, added up by
`MonthJarMoney`). It was made for "15 000 into a jar, then 10 000 more spent of a 20 000 budget". A *Put in* keeps no note
of where the money came from, and the form doesn't ask, so money earned before the month counts as the month's own. The
family's month counts every member's *Put in* into the family's jars, so it grows fastest there.

It can't be worked out from the day or the account: earlier money and this month's lie on the same account.

## Fix
1. A *Put in* says whether it comes out of the month's budget. One from earlier money changes the jar and what is free on
   the account, as now, but not the month's left and not its saved money.
2. The same can be changed later on a *Put in* already made, from the jar's history. Without it December stays wrong: a
   move can't be edited or deleted today (F-034).

With the 300 000 ₴ marked as earlier money, the slip would say 6 000 ₴ not spent (50 000 − 40 000 − 4 000).

## Design
Design canvas: `fafytib://canvas/pup-budget-planner/b045-earlier-money-in-jars`.
- Round 1 (2027-01-01): how *Put in* says the money is from earlier months. *Choose which money* ("This money is from:
  January's budget / Earlier savings", proposed; it starts on *Earlier savings* when the month has less left than the
  amount), *Tick to leave it out*, *Tick to count it*, or as today. The owner's pick: *Tick to leave it out*, a box "Don't count in
  January's budget" under the account, off on every *Put in*. Sent with Send: a pick, not an approval to build.
- Round 2 (2027-01-01, **Approve**), the final prototype: the box as in round 1 ("yes"); in the jar's history a tap on a
  *Put in* opens it, with the same box under it, and a line left out says "Put in from Mono black, not counted in
  December's budget".

References:
- [Wealthsimple, transaction](https://mobbin.com/screens/28d073dd-a4e4-46c8-86a7-6127742f23b6): "Included in spend total" as
  one row of a saved transaction, changeable later: the history's choice.
- [Origin, transaction](https://mobbin.com/screens/5e009b3e-54a7-408b-8a67-5f91b99671aa): "Hide transaction", off: the box that
  leaves the money out.
- The app's own *Paid from: Tax reserve / December's budget* (F-039) and *Don't count in December's budget* (I-053): the
  controls and the words.

## How it works
- `jar_moves.not_counted` (migration `JarMoneyNotCounted`), only for a *Put in*, off for all there are. Left out of the
  month's jar money (`JarMoney.PutInDuring`), so of its left and its saved money, and of what is set aside for a planned jar
  (never below zero now, when more came out than went in).
- `PUT /api/jars/{id}/moves/{moveId}` changes it. Only on your own accounts: in a family jar each one changes their own
  lines; the others' don't open (until I-063 they said they aren't counted).
- A plain *Take out* still comes off the month's other *Put in* money, whichever money it was (I-043's rule).

## Tests
- Unit: earlier money isn't in the month's jar money, a person's month and the family's; changing a past *Put in* changes
  its month.
- E2E: more than the month's budget put into a jar as earlier money; the month isn't over.

## Notes
- B-046 has the same cause and is fixed by this change; build them on one branch.
- Planned jars are a separate sum (rule 13): a jar's line in the month's plan can make the slip say "Over the budget by …" on
  its own.
