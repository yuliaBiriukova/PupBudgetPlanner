# B-049 · Enter pressed twice moves jar money twice

| | |
|---|---|
| Type | Bugfix |
| Priority | High (wrong money data; a put in can't be deleted) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, in one PR with B-050 (owner, 2027-01-01) |
| Found in | The review of B-047, 2027-01-01, `develop` |
| Approved | 2027-01-01, in chat ("do in one PR", to the question whether the fixes for B-050 and B-049 are approved) |

## Steps to reproduce
1. On a computer open a jar's *Put in*, type 100.
2. Press Enter twice quickly.

## Expected
100 goes into the jar once.

## Actual
The app sends it twice, so 200 goes in. Seen in a throwaway test: two requests were sent.

## Root cause
The button can't be pressed while it is working, but Enter in the amount calls the same `save` (`MoveDialog` in
`JarParts.tsx`), which doesn't check that a save is under way.

## Fix
`save` does nothing while a save is under way, nor while the saved form is closing.

The other forms that save on Enter were checked. Three had the same bug and are fixed the same way:
- the transaction form (Enter in the amount or the note): **the expense or income was saved twice**;
- Settings, the name; and *Start empty* of a month on the Budget page.

In the transaction form, typing while it was being saved let go of that save: the form stayed open and could save again.
Now it waits for the save.

## Tests
- [x] Unit: Enter again while it is being saved sends one request, in all four forms; something typed in the transaction form
      meanwhile, too. They failed before the fix.
- [x] E2E: Enter pressed again and again until the jar's form is gone; the jar has the money once.
