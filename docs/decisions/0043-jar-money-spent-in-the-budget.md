# 0043. Jar money spent: a take-out added to the budget on the jar move, an expense flagged not counted

- Status: Accepted
- Date: 2026-12-14

## Context

Money in a jar was already taken out of earlier months (business rule 8). Spent later, it counted against that month
again and made it look overspent. The owner asked for a small fix with two boxes (I-053): *Take out* can add the money
to the month's budget, and any expense can be marked *Don't count in the budget*. F-038's *From jar* field, which tied
an expense to a jar, was dropped for it.

## Decision

**A take-out added to the budget is a jar move with a month.** `jar_moves.month` already names the month a *Put in*
from a plan line is for. A *Take out* with `month` set is one added to that month's budgets: `for_own_month` (a new
column) says it raises the person's own month, `for_family` the family's. One take-out raises both when both are
planned, whichever jar it comes from (the owner's review, 2026-12-14). Each read of the month adds those take-outs to its total like incomes
added (ADR 0042), in the total's currency at the NBU rate of the day, listed in `MonthBudget.added` with the jar's name
(`AddedIncome.jar`, `fromJar`; in the family's month another member's own jar comes unnamed, as the family doesn't see
it). They are left out of rule 8's *Put in* less *Take out* (`JarMove.AddedToBudget`), of the plan
lines' set-aside and of the jar's "set aside this month", so the money isn't counted twice. Each flag is kept only when
its month is planned. A take-out can't be changed (F-034); deleting a month's plan clears that month's flag, and
`month` goes back to none when neither is left.

**An expense not counted is a flag.** `transactions.not_counted` (bool, a check constraint keeps it to expenses). The
month's spending (the person's and the family's, every line, *Spent*, free money) leaves it out; the saved money's
income − expenses keeps it, as the reports do. `MonthBudget.notCounted` lists those expenses in the month's currency,
so the slip can say how much was left out; in the family's month another member's kept expense (a Hidden account, a
private category) isn't listed, as it isn't counted either.

## Consequences

- Two small migrations: `LeaveExpenseOutOfBudget` and `TakeOutToBothBudgets` (`for_own_month`, set on the take-outs
  already added to a person's own month).
- The raise is on the month, not on a group: money from a jar spent in a group with its own budget can still turn that
  group red. Kept so, as approved; a group-level raise would need the expense tied to the jar, which F-038 was.
- Nothing ties an expense to the jar it was paid from; the two boxes may be used together for the same money (the
  owner's answer to question 3).
