# B-039 · A saved tax payment, opened to be changed, is taken off the reserve twice

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (owner, 2026-12-24) |
| Status | Todo |
| Branch | `bugfix/B-039-changed-tax-payment-counted-twice` |
| Found in | 2026-12-24, in the code, by the reviewer of B-038; reproduced the same day in a throwaway unit test of the form |
| Approved | 2026-12-24, the root cause and the planned fix (owner, in chat) |

## Steps to reproduce
The figures are an example. It happens with an account in any currency.
1. Have a tax reserve with 5 000 ₴ in an open quarter.
2. Add an expense of 2 000 ₴ in the tax category, *Paid from* the tax reserve. The reserve has 3 000 ₴ left.
3. Open the saved payment to change it. Change nothing, and read the text under *Paid from*.
4. Do the same with a payment of 5 000 ₴, which uses up the reserve.

## Expected
The form counts as if this payment weren't made yet, as when it was added:
- 2 000 ₴: "5 000 ₴ in the tax reserve. 3 000 ₴ stays for the quarter’s other payments."
- 5 000 ₴: "5 000 ₴ in the tax reserve. It uses up the quarter’s money and closes it."

## Actual
- 2 000 ₴: "3 000 ₴ in the tax reserve. 1 000 ₴ stays for the quarter’s other payments."
- 5 000 ₴: "0 ₴ in the tax reserve. 5 000 ₴ more than the tax reserve counts in December’s budget." The same when the
  quarter has closed since.

Only the text is wrong. The server works out the quarter again from all its payments, so the saved money is right.

## Root cause
`TaxPay` in `FormTaxes.tsx` takes the quarter's `left` as what the reserve has. The server has already taken the saved
payment out of it (`QuarterMoney.Left` is `SetAside - Paid`), and the form takes the typed amount off it again. `TaxPay`
doesn't know which payment is being changed. For a closed quarter it takes 0.

## Fix (planned)
- `TransactionDialog` gives `TaxPay` the id of the payment being changed. When the selected quarter has this payment in
  its `payments`, its `fromReserve` is added back to what the reserve has. Another quarter, or a new payment, counts as
  now.
- A quarter that has closed since: the reserve has what the quarter released plus this payment's `fromReserve`. The
  "stays for the quarter’s other payments" and "uses it up and closes it" sentences are left out there, because the
  quarter is closed and what's left is free money. "… more than the tax reserve counts in …’s budget" stays.
- No new texts and no backend change.

## Tests
- [ ] `TransactionsPage.test.tsx`: a saved payment opened unchanged, for a part of the reserve and for all of it; with a
      changed amount, also more than the reserve; another quarter selected; a closed quarter.
- [ ] `taxes.spec.ts` (E2E): a saved payment opened again says the same as when it was added.
- [ ] Screenshots at 375 and 1440 px, light and dark, looked at.

## Notes
- B-038 changes the same lines (it gives `TaxPay` the payment in hryvnias), so this is built after B-038 is merged.
