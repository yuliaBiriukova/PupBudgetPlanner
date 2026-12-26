# B-042 · The desktop's category list has no room on a low window

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (proposed: a category can't be picked from the list, but only on a low window; it also fails an E2E test) |
| Status | Done |
| Branch | `bugfix/B-041-form-closes-on-a-swipe`, with B-041 (owner) |
| Found in | The E2E run for B-041, 2026-12-26; `develop` without B-041 has it too |
| Approved | 2026-12-26, by the owner in chat ("build on the same branch"): the cause and the fix, for every list made with `Picker` |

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
The dropdown always opens under its button and is as tall as the room left there (`flip` is off in `Picker.tsx`, its size
follows the window). The budget lines over the category push the button down, so little room is left. Measured on
2026-12-26 with two budget lines, 1280 px wide; the list is meant to be up to 272 px:

| Window's height | Room for the rows |
|---|---|
| 720 px | 16 to 42 px: less than one row |
| 720 px, the family's line comes after the list opens | **0 px** |
| 800 px | 74 px |
| 900 px | 169 px |
| 1080 px | 266 px |

**Why some runs pass:** the family's line loads a moment later than the person's own. When the list is opened before it
comes, the button moves 44 px down and takes the last of the room. When it comes first, 16 px are left, just enough for
the test's click.

## Planned fix
- A dropdown list of the form opens above its button when it doesn't fit under it; when it fits neither way, on the side
  with more room. For every list made with `Picker` (accounts, categories, the filters): they share the part.
- A list opened above keeps its height while it is searched. Otherwise the search box would move down as the rows
  get fewer. A list under its button works as today.
- The phone is unchanged: there the lists are sheets.

Tried in a test browser only, with the code swapped as it loads (nothing in the app is changed): at 720 px the list has
266 px, also when the family's line comes late, and Food can be clicked at 600, 720, 800 and 1080 px.

## Tasks
- [x] Find why some runs pass.
- [x] The owner approves the cause and the fix.
- [x] `Picker.tsx`: open above when there is no room under the button; the height kept while searching.
- [x] DESIGN_RULES: the rule on dropdown lists.

## Tests
- E2E (Playwright, desktop): at 720 px the category list opens above its button with its rows in sight, and one is picked;
  at 1080 px it opens under it.
- The family's month test passes 3 times in a row on the desktop size.

## Known limit
A list opened before its rows have loaded chooses its side by the few rows it has, and stays there until it is opened
again. Seen only in a test that clicked at once, in a window 420 px high.
