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
What is taxed is `accounts.taxed` and `categories.taxed`, so an account's or category's own data says it.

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
month. A quarter closes on its taxes' last due date, when used up, or by hand (`tax_quarters`: the quarter and when it
was closed); what it had left then is added to the closing month's budget, as a take-out added to the budget is
(ADR 0043). The jar's money lies on the taxed account that took the most of the quarter's taxed income. Money taken
out by hand is an ordinary take-out move of the jar.

**A family's Taxes line** adds up its members' month taxes, each one's part shown, leaving out income on a Hidden
account (Q-017).

## Consequences

- One migration: two tables, three columns on `budget_months`, `accounts` and `categories`, one on `jars` and one on
  `transactions`.
- An income changed in a closed quarter changes nothing in it: a closed quarter keeps the amount it closed with
  (`tax_quarters.set_aside`), so a released sum never changes after the fact. Open quarters follow the income.
- The reserve has no history of moves for its fills: its window lists the quarter's months and payments instead, as
  the approved prototype does.
- Due dates are rules, not dates: "the 19th of the month after next" works for every quarter and every month.
