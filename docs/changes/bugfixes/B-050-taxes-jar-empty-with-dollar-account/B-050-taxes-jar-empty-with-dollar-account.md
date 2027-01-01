# B-050 · The Taxes jar is empty though the month set taxes aside

| | |
|---|---|
| Type | Bugfix |
| Priority | High (wrong money data; *Free to spend* is too big by the taxes) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, in one PR with B-049 (owner, 2027-01-01) |
| Found in | Owner, 2027-01-01, production, phone: December's Budget page and the Jars page |
| Approved | 2027-01-01, in chat ("do in one PR", to the question whether the fixes for B-050 and B-049 are approved) |

## Steps to reproduce
1. Have a taxed account in dollars and none in hryvnias; set up the preset "Ukraine, ФОП group 3".
2. Add an income of $1 000 on it.
3. Open the Budget page, then the Jars page.

## Expected
The Taxes jar holds what the month set aside, and *Free to spend* is smaller by it.

## Actual
The Budget page says the month's taxes are set aside (4 822 ₴ in the test). The Taxes jar says 0 ₴, and *Free to spend*
counts the tax money as free. The jar's own window shows both: 0 ₴ at the top and 4 822 ₴ in the quarter under it.
*Take out* is disabled; *Pay taxes* works, as it reads the quarter.

## Root cause
The quarter's money is right; the jar is not. The jar has no amount of its own: it shows its quarters' money as lying on an
account (`TaxBook.ReserveMovesAsync`), and that account can only be a hryvnia one (`PlaceAsync`): a taxed one, else the
one the last tax payment came from. With neither there is no place, so the method returns nothing and the jar, the
account's "in jars" and *Free to spend* all get 0. F-039 chose hryvnia accounts only, as the reserve is in hryvnias
([ADR 0046](../../../decisions/0046-taxes-counted-and-reserved.md)); nobody thought of a person paid only in dollars.

It is the same when only a category (*Salary*) is marked as taxed, not an account.

Seen with a test person on the `dev` database. That the owner's own taxed account is in dollars is taken from an earlier
screenshot, not checked in production. To check: in the Taxes jar's window the quarter Oct–Dec has its amount while the top
says 0 ₴.

## Fix
1. The jar always shows what its open quarters hold, also when no account can be found for it.
2. Where the money lies, the first that is there: the hryvnia taxed account with the most taxed income (as now); any
   hryvnia taxed account (as now); **new:** the account in another currency that took the most taxed income, marked itself
   or by its category; the hryvnia account of the last tax payment (as now).
3. On a dollar account the jar stays in hryvnias; the account's part is worked out in dollars at today's NBU rate, as
   other jars do. So the account's free money and *Free to spend* get smaller by the taxes. The dollar part moves a little
   each day with the rate; the hryvnias don't.
4. Without a rate for the day, the jar still shows its money, with no account under it.

No new data, no migration, no change of any screen's look. Past months stay as they are.

Two cases the plan didn't name, added while building, as they left the jar empty in the same way:
- only a category is taxed and its income comes to a **hryvnia** account: that account holds the money, before one in
  another currency;
- a taxed account in another currency with **no income yet** (ЄСВ is set aside anyway): it holds the money, when there is no
  payment's account.

With no account for the money (nothing is taxed yet, or the taxed account is archived) the jar shows it, and *Take out* is
disabled. *Set aside* and *Free to spend* at the top of the Jars page don't count it then, as they add up the accounts.

## Tests
- [x] Unit: which account is chosen, the dollar part at the rate, no account or no rate; *Take out* of a jar with no account.
- [x] E2E: an income on a taxed dollar account with no hryvnia one; the jar, *Where it is* and the account's free money
      count the tax; the same with only *Salary* taxed. Before the fix the jar had 0 in the same steps.
- [x] The existing tax tests with a hryvnia account stay as they are.

## Notes
- Until it is released: mark a hryvnia account as taxed too, and the jar fills at once (seen in the test). Income that comes
  to that account is then taxed as well.
- ADR 0046 has the new order.
