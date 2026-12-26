# B-042 · The desktop's category list has no room on a low window

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (proposed: a category can't be picked from the list, but only on a low window; it also fails an E2E test) |
| Status | Todo |
| Branch | `bugfix/B-042-category-list-without-room` |
| Found in | The E2E run for B-041, 2026-12-26; `develop` without B-041 has it too |
| Approved | — |

## Steps to reproduce
1. On the desktop, in a window 720 px high, open *Add transaction* as a person in a family, with a category picked that
   has a budget of their own and one of the family's (the form then shows a line for each).
2. Type an amount, open *All categories* and search for a category.

## Expected
The list shows its rows, and one can be clicked.

## Actual
Only the search shows, at the bottom of the window. The rows under it have no height, so none can be clicked.

It fails "one plans the family's month, both spend in it, and both see what is left" (`e2e/family-budget.spec.ts`) on the
desktop size: 2 of 3 runs on `develop`, 4 of 4 plain runs with B-041. The run stops at the click on Food until its 30
seconds are over.

## Cause
The dropdown always opens under its button and is as tall as the room left there (`flip` is off in `Picker.tsx`, its
size follows the window). With the two budget lines the button is near the window's bottom, so there is only room for the
search. Not looked into: why some runs pass.

## Planned fix
To be proposed to the owner: the list opens above its button when there is too little room under it, as the calendar does.

## Tasks
- [ ] Find why some runs pass.
- [ ] The owner approves the cause and the fix.
- [ ] The fix, with an E2E test on a low window; the family's month test passes 3 times in a row.
