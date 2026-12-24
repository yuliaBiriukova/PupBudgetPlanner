# B-037 · An income's tax has the hryvna sign on a dollar account

| | |
|---|---|
| Type | Bugfix |
| Priority | High (owner, 2026-12-24) |
| Status | Done |
| Branch | `bugfix/B-037-income-tax-in-hryvnias`, merged into `bugfix/B-038-tax-payment-from-dollar-account`: one PR with B-038 and B-039 (owner, 2026-12-24) |
| Found in | 2026-12-23, on the owner's phone, after F-039 |
| Approved | 2026-12-24, the root cause and the planned fix (owner, in chat) |

## Steps to reproduce
1. Have a taxed account in dollars and the taxes of the "Ukraine, ФОП group 3" preset (5% + 1%).
2. Add an income of $1 330 to it, or open one to change it.
3. Look at the tax under the amount, and tap its figure for the hint.

## Expected
The tax is in the currency of the account the income came to: "Tax 6%: $80", and in the hint $67, $13 and $80.

## Actual
"Tax 6%: 80 ₴", and in the hint 67 ₴, 13 ₴ and 80 ₴. The figures are the dollar ones (5% of 1 330 is 66,5 and 1% is
13,3), so only the sign is wrong.

## Root cause
`TaxHint` in `FormTaxes.tsx` works the tax out from the typed amount, which is in the account's currency, and writes it
with `uah()`, which always adds the hryvna sign. `TransactionDialog` doesn't tell it the account's currency. F-039 showed
and tested the line only with a hryvnia account.

Only this line is wrong. The month's taxes and the tax reserve are right: the server counts a dollar income in hryvnias
at the NBU rate of its day (`TaxBook.InUahAsync`).

## Fix
`TransactionDialog` gives `TaxHint` the account's currency, and the line, its hint and the screen reader's text use it:
"Tax 6%: $80", with $67, $13 and $80 in the hint. A hryvnia account looks as before. No backend change.

## Tests
- [x] `TransactionsPage.test.tsx`: an income of $1 330 on a taxed dollar account reads "Tax 6%: $80", with $67, $13 and
      $80 in the hint; a hryvnia account keeps ₴. It failed before the fix.
- [x] A story of the line on a dollar account (*Taxes / Tax parts / Income hint dollars*).
- [x] Screenshots at 375 and 1440 px, light and dark, looked at.

## Notes
- Near it, not part of this fix: `TaxPay` (*Paid from* under a tax payment) compares the typed amount with the reserve in
  hryvnias without converting it, so its text would be wrong for a payment from a dollar account. The server converts
  the payment itself. Fixed as B-038.
