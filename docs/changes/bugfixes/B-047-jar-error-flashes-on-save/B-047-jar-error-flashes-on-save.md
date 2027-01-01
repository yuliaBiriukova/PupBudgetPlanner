# B-047 · Saving a jar's put in or take out shows an error for a moment

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (the money is saved right, but it looks like a failure) |
| Status | Done |
| Branch | `bugfix/B-047-jar-error-flashes-on-save`; merged from `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | Owner, 2027-01-01, production, phone |
| Approved | 2027-01-01, by the owner in chat ("Approve, build it") |

## Steps to reproduce
1. Put $200 into a jar from an account that has enough free, or take money out.
2. Press Save.

## Expected
The button shows that it is working, then the form closes.

## Actual
For a couple of seconds, while the button is working, the form says "Wallet has $100 free. The rest would be money
already spent."

## Root cause
The money is saved already when the message shows. After the server's answer the form stays open until the jars, the
accounts and the budgets are loaded again (`useRefresh` in `jarsApi.ts`, awaited by `onSettled`). The accounts often come
first. Then the form (`MoveDialog` in `JarParts.tsx`) checks the typed amount against what is free **after** the move:
$300 was free, $200 went in, $100 is left, and $200 is more than $100. Taking out checks the jar's money the same
way ("Only … on …").

Seen in a throwaway test with the jars' answer held back: before Save "30 000 ₴ free" and no message; while saving 20 000 ₴
"10 000 ₴ free. The rest would be money already spent."; then the form closed by itself.

*Put into jars* on the Budget page (`SplitDialog`) flashed the same way: "6 000 ₴ more than the 2 000 ₴ saved".

## Fix
From Save until the form closes, it keeps the figures it had when Save was pressed: no new message, and the account's
"free" doesn't change under the button. The same in `SplitDialog`. If saving fails, it checks again with fresh figures.
No screen gets a new look.

Built: `useHeld` (`shared/ui/useHeld.ts`) keeps a value as it was while the form saves. `MoveDialog` holds the accounts and the
jars with it, `SplitDialog` the accounts and the month, and *Take out*'s "Add to December's budget" its amounts in brackets,
which would have counted the money twice.

## Tests
- [x] Unit: with an answer held back after Save, *Put in*, *Take out* and *Put into jars* show no message and keep their
  figures. They failed before the fix.
- [x] Unit: when saving fails, *Put in* checks against the fresh figures again.

## Notes
- Found in the review, not fixed here:
  [B-049](../B-049-enter-twice-moves-jar-money-twice/B-049-enter-twice-moves-jar-money-twice.md).
