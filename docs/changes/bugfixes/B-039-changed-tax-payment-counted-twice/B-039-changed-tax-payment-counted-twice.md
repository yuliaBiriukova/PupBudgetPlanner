# B-039 · A saved tax payment, opened to be changed, is taken off the reserve twice

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (owner, 2026-12-24) |
| Status | Done |
| Branch | `bugfix/B-038-tax-payment-from-dollar-account`, in one PR with B-037 and B-038 (owner, 2026-12-24) |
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

## Fix
- `TransactionDialog` gives `TaxPay` the id of the payment being changed. When the selected quarter has this payment in
  its `payments`, its `fromReserve` is added back to what the reserve has. Another quarter, or a new payment, counts as
  now.
- A quarter that has closed since: the reserve has what the quarter released plus this payment's `fromReserve`. The
  "stays for the quarter’s other payments" and "uses it up and closes it" sentences are left out there, because the
  quarter is closed and what's left is free money. "… more than the tax reserve counts in …’s budget" stays.
- No new texts and no backend change.

## Tests
- [x] `TransactionsPage.test.tsx`: a saved payment opened unchanged, for a part of the reserve and for all of it; with a
      changed amount, also more than the reserve; another quarter selected; a closed quarter. The
      three tests failed before the fix.
- [x] `taxes.spec.ts` (E2E): a saved payment opened again says the same as when it was added.
- [x] A story of a saved payment being changed (*Taxes / Tax parts / Paid from changed*).
- [x] Screenshots at 375 and 1440 px, light and dark, looked at.

## Notes
- Built on B-038's branch, which changes the same lines, and merged with B-037 and B-038 in one PR (owner, 2026-12-24).
- The app loads the open quarters and the one closed last. A payment from a quarter closed earlier still reads "0 ₴ in the
  tax reserve" when it's opened: its quarter isn't there to count from. That needs a backend change.
- Rare: several payments that together are more than the quarter had. When an earlier one is made smaller, the form says
  that the difference stays, but the server gives it to the later payment that was short. Only the text is wrong. Seen in
  the code by the reviewer, not reproduced.
