# B-041 · A swipe inside the transaction form closes it

| | |
|---|---|
| Type | Bugfix |
| Priority | High (proposed: it loses what was typed, on the main flow) |
| Status | Done |
| Branch | `bugfix/B-041-form-closes-on-a-swipe` |
| Approved | 2026-12-26, by the owner in chat ("Approved, build it"): the cause and the fix, for every phone sheet |

## Problem
On the phone the owner fills in the transaction form, writes the note and swipes from the bottom to the top. The form
closes and what was typed is lost. It has happened about 10 times. Reported by the owner on 2026-12-25 with a screenshot
of the expense form.

## Expected
A swipe closes the form only when it starts at the very top of the form. A swipe anywhere else never closes it.

## Cause
Every phone sheet closes with a swipe down on its content when the content is scrolled to its top (I-015, approved on
2026-11-01). In the form that is easy to do by accident. After the note, at the end of the form, a person swipes to get
back to the top:
1. The first swipe scrolls the form to its top.
2. The next one, or the first one when the whole form fits on the screen, takes hold of the sheet and closes it. Nothing
   asks before what was typed is lost.

Tried with real touch events on the *Add phone* story, with the note filled in:

| Swipe inside the form | 600 px high screen (the form scrolls) | 780 px (it all fits) |
|---|---|---|
| Finger up from the bottom | stays open | stays open |
| Finger down, form at its top | **closes** | **closes** |
| To the end, then finger down again and again | first scrolls to the top, then **closes** | **closes** |
| Finger up, then down again and again | first scrolls to the top, then **closes** | not tried |

A swipe with the finger going up didn't close the form. Not tried on a real phone.

## Planned fix
- A swipe closes a sheet only when it starts on its very top: the grab handle's row or the title row. A swipe that starts
  on the content only scrolls it.
- For every phone sheet, not only the transaction form: they share one part (`BottomSheet`), and the account, jar and
  category forms lose what was typed in the same way.
- Stays as it is: the X, Back, Escape and a tap on the dimmed page close a sheet; a swipe down on the phone keys folds
  them (I-028); a swipe on the days changes the week (I-062).

## Tasks
- [x] The owner approves the cause and the fix.
- [x] `useSheetSwipe.ts`: the drag from the content removed, with what only it needs (the scroller in `BottomSheet.tsx`).
- [x] Without that drag the browser gets the swipe: check that pulling down in a sheet doesn't reload the page (the
      browser's pull to refresh), and stop it if it does. Result: the page's scroll lock stops most swipes, but one that
      starts on the field being typed (the note) went to the browser, so pull to refresh is off (`overscroll-behavior`)
      while a sheet is open.
- [x] DESIGN_RULES: the rule on closing sheets and I-015's row.

## Tests
- Unit: a swipe down on the content never closes the sheet; on the handle and the title it does. The I-062 test that
  expects the content to close it is replaced.
- E2E (Playwright, phone): with the note filled in, swipes down inside the transaction form leave it open with its note; a
  swipe from its handle closes it. The currency list test in `sheets.spec.ts` is changed: from its content it stays open.
- Not tried on a real phone. A test browser can't show pull to refresh itself, so the test checks the setting that stops it.
