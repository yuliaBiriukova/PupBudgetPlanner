# B-056 · The tax money lies on a hryvnia account though the taxed income comes to a dollar one

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: wrong free money on two accounts, and a false warning) |
| Status | Done |
| Branch | `bugfix/B-054-taxes-counted-as-left`, in one PR with B-054 and B-055 |
| Found in | Owner, 2027-01-02, production: *Where the jar money is* on the Jars page |
| Approved | 2027-01-02, by the owner in chat: "Fix B-056", to the root cause and the proposed fix |

## Steps to reproduce
1. Have a taxed dollar account that gets nearly all the taxed income.
2. Have a hryvnia account that is marked as taxed too, or that got any income in a taxed category.
3. Open the Jars page.

## Expected
The Taxes jar's money lies on the dollar account, where the taxed income came.

## Actual
It lies on the hryvnia account. When that one has less than the taxes, it warns "… of jar money spent", though nothing was spent.

## Root cause
`TaxReserve.PlaceOf` (ADR 0046, B-050) looks for a hryvnia account first: one marked as taxed, whatever came to it; else one that got
any taxed income. Only then does it look at other currencies. How much came to each doesn't matter between currencies.
Found by reading the code. Which of the two cases the owner has isn't checked.

## Fix
The account that got the most taxed income holds the money, whatever its currency. Hryvnias go first only when two got
the same, or when none got any yet. On a dollar account the part is counted at today's NBU rate, as since B-050.

The incomes are compared in hryvnias at today's rate, all of them since the start, as before. No new data, no migration. The
Taxes jar's own sum stays the same.

## Tests
- [x] Unit: the account with the most taxed income, whatever its currency; the same income; no income yet.
- [x] E2E: a dollar account with a big taxed income and a hryvnia one with a small one: all the money lies on the dollar
      one, and the Jars page has no "of jar money spent".

## Notes
- The place follows where the taxed income came, not where the money is now. After an exchange of most of the dollars to
  hryvnias the tax money still counts on the dollar account, which can then warn of jar money spent.
