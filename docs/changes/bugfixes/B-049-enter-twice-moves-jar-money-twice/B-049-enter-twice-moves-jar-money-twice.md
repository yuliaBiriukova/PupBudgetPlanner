# B-049 · Enter pressed twice moves jar money twice

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: wrong money data; a put in can't be deleted) |
| Status | In progress |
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

## Fix (proposed)
`save` does nothing while a save is under way. Check the other forms that save on Enter for the same.

## Tests
- Unit: Enter twice sends one request. It fails before the fix.
