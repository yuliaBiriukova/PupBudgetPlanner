# B-035 · Nothing opens when you click Taxes on the Budget page

| | |
|---|---|
| Type | Bugfix |
| Priority | High (owner, 2026-12-19) |
| Status | Done |
| Branch | `bugfix/B-035-budget-taxes-row-opens-nothing` (with [B-036](../B-036-same-name-accounts-in-taxes/B-036-same-name-accounts-in-taxes.md)) |
| Found in | 2026-12-19, after F-039 |
| Approved | 2026-12-19, the root cause and the planned fix (Approve on the canvas `b035-budget-taxes`, round 2) |

## Steps to reproduce
1. In a family, set up your taxes and plan the family's month.
2. Look at the family's money and open the Budget page.
3. Click the *Taxes* row.

## Expected
Something opens, as for the other rows of the plan.

## Actual
Nothing opens. Reproduced on 2026-12-19 in the running app, on the desktop and the phone, on the family's budget only. On
a person's own budget the row opens the month's taxes on both.

## Root cause
F-039 made the family's *Taxes* row read-only, because each member changes their own taxes: `TaxRow` in
`BudgetTaxes.tsx` draws it as plain text (`readOnly`), not a button. Every other row of the family's budget opens, and
nothing on this one says it doesn't.

## Planned fix
Canvas: `fafytib://canvas/pup-budget-planner/b035-budget-taxes`. Round 1 (2026-12-19): the family's row opens *Everyone's
taxes*, and "It should show break down of both members". Round 2 shows the result for approval.

- The family's row becomes a button. Its window, *December's taxes*, has each member who pays: their name and sum, then
  each of their taxes ("Single tax, 5% of 52 000 ₴", its amount); after them the sum of all, *Together*, when more than
  one pays. A sum changed by hand says so.
- *Change my taxes* is there for someone who has taxes and opens their own month's taxes. Nobody changes another member's.
- The API gives each member's parts on the family's month (now only their sums). Income on a Hidden account stays left
  out (Q-017). No migration.

## What was built
- As planned: `FamilyTaxDialog` in `BudgetTaxes.tsx`; `MemberTaxLine` in the API has each member's taxes, the income
  they count (the taxed one, or the expected one before any comes in) and whether the sum was typed by hand.
- *Change my taxes* isn't there while the person's own month isn't planned: their taxes are saved with that plan, so the
  form couldn't be saved (the reviewer's finding).

## Tests
- [x] `FamilyBudget.test.tsx`: the row opens both members' taxes and your own from there; a sum by hand; no *Change my
  taxes* without taxes or a planned month of your own.
- [x] `MemberTaxLineTests`: the taxed income, the expected one, a sum by hand.
- [x] E2E `taxes.spec.ts`, desktop and phone: both members' taxes, your own changed from there, the family's row follows.
- [x] Story *Taxes › Tax parts › Family row*.
- [x] Screenshots at 375 and 1440 px, light and dark, looked at.
