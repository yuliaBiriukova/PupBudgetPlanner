# B-033 · The family's month shows no income: "Income so far: 0 ₴" though the family received money

| | |
|---|---|
| Type | Bugfix |
| Priority | High (wrong money data on a main screen: the family's income line is always 0) |
| Status | Done |
| Branch | `bugfix/B-033-I-050-family-income-over-plan` (with I-050, owner 2026-12-12) |
| Found in | owner, 2026-12-12, production (I-044, I-043) |
| Approved | 2026-12-12, the root cause and the fix below ("do B-033 and I-050 on one branch one after another", in chat) |

## Steps to reproduce
1. Be in a family with a planned family month (December 2026: the family's budget 155 222 ₴).
2. Members add income in December (the family's Transactions page: Received +20 086 ₴).
3. Open the Budget page, Family, December.

## Expected
- The slip's line reads "Income so far: 20 086 ₴ of 155 222 ₴".
- The *Jars* card's *Saved in December so far* offers the family's "income − expenses" too, as a person's month does
  (owner: "same with jars").

## Actual
- "Income so far: 0 ₴ of 155 222 ₴".
- The saved money card shows only "left of the budgets".

## Root cause
The family's month never reads income. `FamilyBudgetService` collects only the members' expenses, and
`FamilyBudgetBuilder.Build` (`FamilyBudget.cs`) passes an empty income list to `BudgetBuilder.Build` and then sets the
saved money's `Net` to 0 ("it has no income"), as F-036 and I-043 were built. I-044 then gave the family's plan a total
"the family expects to earn together" and the slip's "Income so far" line, which shows whatever income the API sends:
always 0. The saved money card hides "income − expenses" for the family (`BudgetJars.tsx`, `!family`).

## Fix (approved 2026-12-12, built as proposed)
- The family's month counts its members' income in the month, by the same rules as its spending (Q-017): each member
  while in the family, less what is on a Hidden account or in a private category; "only totals" members counted. So it
  matches the family's Transactions page's *Received*.
- "Income so far" shows it; the family's saved money gets "income − expenses" (its income − all its spending), and
  *Put into jars* can use either way into family jars, as a person's card does (`POST /api/jars/saved-money` with
  `family: true` accepts the Net way).

## What was built
- `FamilyBudgetService` reads each member's income in the month, any income category, from the day they joined (and
  someone who left until the day they left); kept when on a Hidden account or in a private category or group, as
  their spending is. `FamilyBudgetBuilder.Build` counts it as the month's income (each in another currency at its
  day's NBU rate) and no longer sets the saved money's `Net` to 0.
- The *Jars* card's saved money shows both ways for the family; *Put into jars* offers both, into the family's jars.
  The family-only text "nothing is left of the family's budget" went with it.
- Where it can differ from the Transactions page's *Received* with Family picked: that page shows the whole month of
  today's members, each viewer's own hidden money included; the budget counts each one while in the family and leaves
  out what is kept from it for everyone, so every member sees the same month.

## Tests
- [x] Regression test that fails before the fix and passes after it: `FamilyBudgetBuilderTests`
  (`The_familys_income_is_everyones_income_and_that_kept_from_the_family_is_left_out`, income without a rate, income
  only while in the family; the saved money test now has income − expenses).
- [x] `FamilyBudget.test.tsx`: "Income so far: 41 000 ₴ of 60 000 ₴"; the saved money both ways, put into jars the
  income − expenses way.
- [x] E2E `family-jars.spec.ts`: Andriy's salary shows in the family's month as income and as income minus expenses.

## Notes
- Owner's report of 2026-12-12 with screenshots of the family's Transactions and Budget pages.
