# B-048 · On a phone the Budget slip's big figures overlap

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (a main screen, but only with six-digit amounts) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | The owner's screenshot for B-045, 2027-01-01, production, phone |
| Approved | 2027-01-01, in chat ("fix B-048 too, add it to the same PR") |

## Steps to reproduce
1. On a phone open a month with six-digit amounts both left (or over) and spent, and money in jars and taxes.

## Expected
Both figures and the line under *Spent* can be read.

## Actual
The first figure runs into the second, and the line with the money into jars and to taxes is cut off at the slip's edge.

## Root cause
The two figures fit side by side on a phone. The small line under *Spent* doesn't: no text in the figures may wrap
(`.figures` in `TransactionsPage.module.css`, used by `BudgetSlip.tsx`), so the line takes more than the row has, the
first figure's room shrinks below its width, and the second one is drawn over it.

## Fix
On a narrow slip the line under a figure wraps. The figures keep their look: side by side, the same size. Only when the
figures or the label over one don't fit side by side (from seven digits at 375 px, or a long "Over the $8 000 ≈ 334 000 ₴")
does *Spent* go under the first one, as it already could on the desktop.

The plan left "how the two figures stand" to the owner. The drafts showed that the line alone was the cause and today's look
can stay, so no canvas round was needed.

## Tests
- [x] E2E at 375, 320 and 1440 px: with six-digit amounts, money into jars and to taxes, the figures don't touch and nothing
      leaves the slip; with seven digits at 375 px they are one under the other. It failed before the fix.

## Notes
- Not covered, as before: on a slip about 620–740 px wide (a small desktop window) six digits into jars, to taxes **and** not
  counted together can still pass the slip's edge (found in the review).
