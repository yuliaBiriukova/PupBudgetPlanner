# 0046. Taxes: counted on each read of the month, the reserve worked out from its quarters

- Status: Accepted
- Date: 2026-12-18

## Context

F-039 (approved on the canvas `f039-fop-taxes`, round 4) plans a person's taxes in their month: each percentage of the
month's taxed income plus each fixed sum, paid every month or once a quarter from a *Taxes* jar the app fills. A
quarter stays open until its last due date (each tax has its own, optional), when its money is used up or when it is
closed by hand; what's left is then the month's free money. The month's taxed income keeps changing as income is added,
changed or deleted, and so does the tax.

## Decision

**Settings are rows, the marks are columns.** `taxes` holds a person's taxes (name, percent or fixed, the value, a
`yearly` flag for ЄСВ's amount kept by the app per year, quarterly or monthly, the due date as `due_day` and
`due_after` months after the period's last month, both optional, the order). `tax_settings` holds the tax category.
What is taxed is `accounts.is_taxed` and `categories.is_taxed`, so an account's or category's own data says it.

**The month's tax is worked out on each read**, as the month's spending is (`TaxCalculator`, pure, in the Domain):
the taxed income of the month (income into a taxed account or in a taxed category, never a transfer) in the plan's
currency at the NBU rate of its day, or `budget_months.tax_expected` before any came in; each percentage of it plus each
fixed sum (ЄСВ by the year). `budget_months.tax_by_hand` replaces the sum for the month. Nothing is stored that the
next income would make wrong. The quarterly part comes out of what's left of the month like jar money (I-043); the
monthly part is the tax category's budget for the month.

**The reserve is a jar whose money is worked out, not moved.** `jars.is_tax_reserve` marks one jar a person has, made
with their first quarterly tax. Its quarters come from the months' quarterly parts (the months gone and this one),
less the payments; the payments are expenses in the tax category with `transactions.tax_quarter` (the quarter's first
day), which leaves them out of the month's spending up to what the quarter had left, the rest counting in the paying
month. A quarter closes on its taxes' last due date, when used up, or by hand (`tax_quarters`: the quarter, the day it
closed and what it had set aside); what it had left then is added to the closing month's budget, as a take-out added to the budget is
(ADR 0043). The jar's money lies on the account the taxed income came to (the order is under Consequences). Money taken
out by hand is an ordinary take-out move of the jar. The Jars page and the accounts' jar money see the quarters'
money as the jar's moves, worked out on each read (none are stored), so the jar counts in *Set aside* and *Free to
spend* like any other.

**Changing or deleting a tax is worked out again for every month**, the open quarters' too, as the Budget page's
months are. Only when the last tax goes (deleting it) are the open quarters kept: a
`tax_quarters` row with no closing day holds what they had set aside and the month they were kept in
(`kept_in`); the months after it are still worked out and added, so taxes set up again fill the same quarter.
*Reset tax settings* empties the jar (owner, 2026-12-18, canvas round 8): each open quarter is kept the same way, but
holding only what was paid from it, through last month. Nothing is left in it, so nothing is released into a month's
budget when it closes; the money stays on the account, free to spend. Reset keeps the tax category. While a person has taxes, the worked-out amount takes
the place of a budget the month's plan has for the tax category (one planned by hand before), so it isn't counted
twice.

**Money taken out of the jar by hand** draws from a quarter as a payment would (the one before while it's open and
part of the reserve), and the jar's window says "Taken out", not "Paid".

**A family's Taxes line** adds up its members' month taxes, each one's part shown, leaving out income on a Hidden
account (Q-017). A member's payment from the jar counts in the family's month only past what its quarter had, as in
their own.

## Consequences

- Two migrations: `FopTaxes` (three tables, `taxes`, `tax_settings` and `tax_quarters`; two columns on
  `budget_months`, one each on `accounts`, `categories`, `jars` and `transactions`; a check that only an expense has a
  `tax_quarter`) and `TaxQuarterKeptIn` (`tax_quarters.kept_in`, from the review).
- An income changed in a closed quarter changes nothing in it: a closed quarter keeps the amount it closed with
  (`tax_quarters.set_aside`), so a released sum never changes after the fact. Open quarters follow the income.
- The reserve has no history of moves for its fills: its window lists the quarter's months and payments instead, as
  the approved prototype does.
- Due dates are rules, not dates: "the 19th of the month after next" works for every quarter and every month.
- A quarter row is written the first time a quarter closes, or when its money is first read after its last due date,
  so closing happens on a read: no job runs on the due date.
- Taxes are counted in UAH (the plan's currency converts at the day's rate). The jar's worked-out money lies on the first
  account there is of these (`TaxReserve.PlaceOf`, B-050, B-056): the account the most taxed income came to, whatever its
  currency (UAH when two got the same); before any came, a UAH taxed account, the UAH account of the last tax payment, a taxed
  account in another currency. An account in another currency holds it at today's NBU rate,
  so its free money moves a little with the rate while the jar stays the same. With none, or with no rate, the jar still
  shows its money, on no account; *Set aside* and *Free to spend*, which add up the accounts, don't count it then.
  Before B-050 only a UAH account could hold it, and the jar was empty for someone paid in dollars;
  before B-056 a UAH account came first however little taxed income it got.
