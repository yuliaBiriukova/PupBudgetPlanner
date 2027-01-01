# B-048 · On a phone the Budget slip's big figures overlap

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (proposed: a main screen, but only with six-digit amounts) |
| Status | Todo |
| Branch | `bugfix/B-048-slip-figures-overlap-on-phone` |
| Found in | The owner's screenshot for B-045, 2027-01-01, production, phone |
| Approved | — |

## Steps to reproduce
1. On a phone open a month with six-digit amounts both left (or over) and spent, and money in jars and taxes.

## Expected
Both figures and the line under *Spent* can be read.

## Actual
The first figure runs into the second, and the line with the money into jars and to taxes is cut off at the slip's edge.

## Root cause
On a phone the two figures stand in one row that never wraps, and their text may not break (`.figures` in
`TransactionsPage.module.css`, used by `BudgetSlip.tsx`). When both are long, the row is narrower than they are.

## Fix (proposed)
To be planned with the owner: how the two figures stand when they don't fit side by side.

## Tests
- E2E at 375 px: with six-digit amounts the figures don't overlap and nothing leaves the slip.
