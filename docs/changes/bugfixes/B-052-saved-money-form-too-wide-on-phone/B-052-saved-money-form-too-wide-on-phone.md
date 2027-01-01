# B-052 · The form "saved money into jars" moves sideways on a phone

| | |
|---|---|
| Type | Bugfix |
| Priority | Low (looks only) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | Claude's check by hand of PR 177, 2027-01-01 |
| Approved | 2027-01-01, in chat ("yes, fix both in the same PR") |

## Steps to reproduce
1. On a phone (375 px) open *Put into jars* on the Budget page.
2. Type an amount, or drag the form sideways.

## Expected
The form fits the phone’s width.

## Actual
It is 8 px wider than the phone, and moves sideways.

## Root cause
The two ways of counting the saved money stand in two equal columns, and no text in them may wrap (`.pillCaption`), so
"income minus expenses" makes its column wider than half of the phone.

## Fix
The label wraps to a second line when it must. Two amounts too long to stand side by side go one under the other.

## Tests
- [x] E2E at 375 and 320 px: nothing in the form is wider than the form. It failed before the fix.
