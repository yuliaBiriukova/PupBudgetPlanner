# B-036 · Accounts with the same name can't be told apart in the tax settings

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (owner, 2026-12-19) |
| Status | Done |
| Branch | `bugfix/B-035-budget-taxes-row-opens-nothing` (with [B-035](../B-035-budget-taxes-row-opens-nothing/B-035-budget-taxes-row-opens-nothing.md)) |
| Found in | 2026-12-19, after F-039 |
| Approved | 2026-12-19, the root cause and the planned fix (Approve on the canvas `b035-budget-taxes`, round 2) |

## Steps to reproduce
1. Have two accounts with the same name in different currencies, e.g. "Mono" in hryvnias and "Mono" in dollars.
2. Open the Taxes page: the accounts are pills in *What is taxed*.

## Expected
You can tell which account is which.

## Actual
Both are called "Mono".

## Root cause
The pills (`TaxedPills` in `TaxesPage.tsx`) show only the account's name. The app's account pickers also show the
currency's code, so accounts of one name are told apart (I-024); F-039's pills didn't follow that.

## Fix
Each account's pill has its currency's code after the name, in the quieter text color: "Mono UAH", "Mono USD". Shown on
the canvas `fafytib://canvas/pup-budget-planner/b035-budget-taxes`. No backend change.

## Tests
- [x] `TaxesPage.test.tsx`: two accounts named "Mono" read "Mono UAH" and "Mono USD", and the right one is selected.
- [x] E2E `taxes.spec.ts`: the account's pill has its currency.
- [x] Screenshots at 375 and 1440 px, light and dark, looked at.

## Notes
- Two accounts with the same name and the same currency still look alike.
