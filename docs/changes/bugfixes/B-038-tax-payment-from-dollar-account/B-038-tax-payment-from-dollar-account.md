# B-038 · A tax payment from a dollar account is compared with the reserve as if it were hryvnias

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (owner, 2026-12-24) |
| Status | Done |
| Branch | `bugfix/B-038-tax-payment-from-dollar-account` |
| Found in | 2026-12-24, in the code, while fixing B-037; reproduced by the new unit tests |
| Approved | 2026-12-24, the root cause and the planned fix (owner, in chat) |

## Steps to reproduce
The figures are an example, at a rate of $1 = 45 ₴.
1. Have a tax reserve with 5 000 ₴ in an open quarter.
2. Add an expense in the tax category from a dollar account: $100, *Paid from* the tax reserve.
3. Read the text under *Paid from*. Then change the amount to $200.

## Expected
The payment is counted in hryvnias at the NBU rate of its day, as the server counts it:
- $100 is 4 500 ₴: "500 ₴ stays for the quarter’s other payments."
- $200 is 9 000 ₴: "4 000 ₴ more than the tax reserve counts in December’s budget."

## Actual
The dollars are taken as hryvnias:
- $100: "4 900 ₴ stays for the quarter’s other payments."
- $200: "4 800 ₴ stays for the quarter’s other payments." It doesn't say that the payment is more than the reserve.

## Root cause
`TaxPay` in `FormTaxes.tsx` compares the typed amount, which is in the account's currency, with the quarter's money,
which is in hryvnias. `TransactionDialog` gives it neither the account's currency nor a rate. All three texts are
affected: what stays, *It uses up the quarter's money and closes it* and what is more than the reserve.

The saved payment is right: the server converts it at the NBU rate of its day and rounds it to whole hryvnias
(`TaxBook.PaymentsAsync`, `InUahAsync`).

## Fix
`TransactionDialog` works out the payment in hryvnias and gives that to `TaxPay`. It uses the parts an exchange already
has: `ratesQuery` for the payment's day and `suggestedToAmount`, which rounds to whole hryvnias. The rates load only for
a tax payment from an account that isn't in hryvnias.

While the rate loads, or when there is none, the line shows only what the reserve has, without the sentence that
compares. The texts themselves don't change, and a hryvnia account looks as before. No backend change.

## Tests
- [x] `TransactionsPage.test.tsx`: a payment from a dollar account, for each of the three texts; without a rate there is
      no comparing sentence; a hryvnia account reads as before. The four dollar cases failed before the fix.
- [x] `taxes.spec.ts` (E2E): what the form says stays is what the Taxes jar has left after the payment is saved.
- [x] A story of the line without a rate (*Taxes / Tax parts / Paid from no rate*).
- [x] Screenshots at 375 and 1440 px, light and dark, looked at.

## Notes
- Related: B-037, the tax under an income (its own PR). Both change the same test and story files, so the one merged
  second needs its conflicts solved by keeping both sides.
- Near it, older and not part of this fix: when a saved tax payment is opened to be changed, the reserve's "left"
  already has that payment taken out, and the text takes it off again. It happens with hryvnia accounts too. The saved
  money is right. Seen in the code by the reviewer, not reproduced in the app.
- The form and the server can differ by 1 ₴ when the converted sum is exactly half a hryvnia, as in an exchange.
