# B-043 · The desktop's currency list has no room on a low window

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (proposed, as B-042: a currency can't be picked with the mouse, but only on a low window) |
| Status | Done |
| Branch | `bugfix/B-041-form-closes-on-a-swipe`, with B-041 and B-042 (the same rule as B-042) |
| Found in | The review of B-042, 2026-12-26 |
| Approved | 2026-12-26, by the owner in chat ("add to backlog and fix") |

## Steps to reproduce
1. On the desktop, in a window 720 px high, open *Accounts* and add an account.
2. Click the *Currency* field.

## Expected
The list shows its rows, and one can be clicked, wherever its field is in the window.

## Actual
Only the search shows, at the bottom of the window; the rows under it get 16 px.

## Cause
The list always opened under its field (`flip: false` in `CurrencyPicker.tsx`, F-016's rule) and got as short as the room
there. Room for the rows, measured on 2026-12-26 (1280 px wide, 1440 px at 900; 266 px is all of it):

| Window's height | Account form | Jar form | New budget | Settings | Reports |
|---|---|---|---|---|---|
| 600 px | 184 → 184 | 44 → 266 | 111 | 55 → 266 | 266 |
| 720 px | **16 → 266** | 158 → 266 | 171 | 175 → 266 | 266 |
| 800 px | 87 → 266 | 224 → 266 | 266 | 255 → 266 | 266 |
| 900 px | 182 → 266 | 266 | 261 | 266 | 266 |
| 1080 px | 266 | 266 | 266 | 266 | 266 |

Before → after the fix; one number: New budget was measured only after the fix, the others are the same before and after.

## Fix
- The same rule as B-042's lists: the list opens above its field when it doesn't fit under it; when it fits neither way,
  on the side with more room. In every place with a currency field: they share the part.
- A list opened above keeps its height while it is searched, so the search doesn't move.
- The phone is unchanged: there the list is a sheet.

## Tasks
- [x] Measure the list in every form that has it.
- [x] `CurrencyPicker.tsx`: open above when there is no room under the field; the height kept there.
- [x] DESIGN_RULES: the rule on currency fields.

## Tests
- E2E (Playwright, desktop): at 720 px the account form's currency list opens above its field with its rows in sight, the
  search stays put while typing and a currency is picked; at 1080 px it opens under the field.
