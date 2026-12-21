# 0042. An income added to the month's budget: a flag on the income, the raise worked out on each read

- Status: Accepted; amended by I-053 (2026-12-14) and I-060 (2026-12-21), see the end
- Date: 2026-12-13

## Context

I-049 lets a person add an unexpected income (a gift) to the month's budget as they save it. The owner decided the
raise stays tied to the income: changing its amount or date changes it, deleting it takes it off. In a family whose
month is planned too, the person picks their own budget or the family's. A budget may be kept in another currency than
the income (I-042), and the slip has to say what the budget is made of.

## Decision

**A flag, not a stored raise.** `transactions` gets a nullable `added_to` (`Mine` / `Family`, a check constraint keeps
it to incomes). No new table and no amount is stored: the month's budget is worked out on each read as the stored total
plus the incomes of that month added to it, each in the total's currency at the NBU rate of its day, rounded to whole
units (`BudgetBuilder.AddedIn`). Editing or deleting the income therefore changes the budget with nothing to keep in
step.

**Only a planned month.** Saving keeps the flag only when the income's month is planned on that side (the person's, or
the family's for *Family*); otherwise it is saved without it. Deleting a month's plan clears the flags of its incomes,
so planning it again starts from the budget typed.

**What the API says.** `MonthBudget.total` is the budget with the incomes (so every rule that reads the budget, left,
saved, free, "Income so far", counts them), and `MonthBudget.added` lists them (date, category, note, amount in the
total's currency). What was planned is `total` less their sum; the budget's editor shows and saves that part.

**The family.** The family's month counts its members' *Family* incomes while they are in it (departures as for
expenses, ADR 0040). Another member's income on a Hidden account or in a private category still counts, but is listed
without its category and note ("Andriy's income").

## Consequences

- No migration of amounts and no clean-up when an income changes; one more query a month read.
- The raise follows the NBU rate of the income's day; a day with no rate yet adds nothing and says rates are missing,
  as for expenses.
- An income moved to a month not planned loses its flag as it is saved; the person turns it on again once that month
  is planned.

## Amendment (I-053, 2026-12-14)

At the review of I-053 the owner asked for the income box to raise both months, as money taken out of a jar does
([ADR 0043](0043-jar-money-spent-in-the-budget.md)), with no *Mine / Family* to pick. `added_to` gets a third value,
`Both`: the form sends it, and saving keeps `Both`, `Mine` or `Family` by which months are planned. The person's month
counts `Mine` and `Both`, the family's `Family` and `Both`; deleting one month's plan turns `Both` into the other's
value. Incomes saved before keep their value. No migration: the column is a string and holds the new value as it is.

## Amendment (I-060, 2026-12-21)

The owner asked for a hryvnia gift added to a budget kept in dollars to stay hryvnias, not "+ $49" nobody received.
Still nothing is stored: on each read, when the total is kept in another currency than the month's and any part added
(an income or a jar take-out) is in another currency than the total's, `BudgetBuilder` sums the whole budget in the
month's currency instead: the planned part at today's NBU rate, as the slip already showed it, and each part added at
the NBU rate of its day. `MonthBudget.totalCurrency` is then none, so every rule (left, spent, free, saved) counts in the
month's currency, and two fields say what the sum is made of: `plannedTotal` and `plannedCurrency` (the planned part
as kept, for the hint and the budget's editor), and each `AddedIncome` carries its own `currency` and `original`
amount, and `inMonth`, its value in the month's currency, for the income form's brackets before saving. All or
nothing: one part in another currency moves the whole sum, a dollar income added beside it too (the owner, the canvas
`i060-added-income-in-report-currency`, round 1). With every part in the total's own currency nothing changes.
