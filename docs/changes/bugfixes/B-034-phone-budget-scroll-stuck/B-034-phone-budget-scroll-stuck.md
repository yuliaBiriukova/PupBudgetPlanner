# B-034 · On a phone the Budget page can't be scrolled back up from its bottom

| | |
|---|---|
| Type | Bugfix |
| Priority | High (a broken flow on a main screen: on a phone the top of the Budget page can't be reached again) |
| Status | Done |
| Branch | `bugfix/B-034-phone-budget-scroll-stuck` |
| Found in | owner, 2026-12-14, the phone (after I-047, PR #144) |
| Approved | 2026-12-19, the root cause and the planned fix (owner in chat: "build B-034") |

## Steps to reproduce
1. On a phone (or a window under 1024 px), open the Budget page of a planned month: its lists *How the … is planned*
   and *Spent outside the plan* are at the page's end.
2. Scroll down to the bottom of the page.
3. Swipe (or turn the mouse wheel) up with the finger on one of those two lists.

## Expected
The page scrolls back up.

## Actual
Nothing moves: the page stays at its bottom. Only a swipe that starts on something else (the groups above the lists)
moves it, and at the bottom the two lists fill the screen. Reproduced on 2026-12-14 in Storybook (*Budget page › With
jars*, 375 × 812, the wheel up over the lists: the page stays at its end).

## Root cause
I-047 (PR #144) put the two lists in a `FadingScrollArea` (Mantine's ScrollArea) through `ScrollingPanel` in
`MonthColumn.tsx`, so each can scroll in its half of the desktop column. The same component draws the lists on the
phone and tablet (`narrowOnly` in `BudgetPage.tsx`), where they shouldn't scroll at all. Their viewport is still a
scroll container (`overflow: scroll`) and `FadingScrollArea` sets `overscrollBehavior="contain"` (I-004, so a dialog
scrolls inside itself), so a swipe or wheel that starts on a list never passes on to the page, even though the list
has nothing to scroll. Turning the containment off on the lists in the browser made the page scroll again.

## Planned fix
- On a phone and a tablet (under 64em) the two lists aren't scroll areas, as before I-047: their rows are drawn in
  the page; only the desktop column's lists scroll in their halves, with their grab bars (I-052). The family's month
  alike.
- Check the other lists in a `FadingScrollArea` that sit in the page on a phone (Transactions' *Where it went*) for
  the same trap, and fix them the same way if they have it.
- An E2E test at phone width: the page scrolled to its bottom scrolls up again with the wheel over the lists.

## Tasks
- [x] Owner approves the root cause and the planned fix.
- [x] Fix; E2E and unit tests; screenshots at 375 and 1440 px, light and dark.

## What was built
- `HalfList` in `MonthColumn.tsx` (called `ScrollingPanel` in the root cause above) puts its rows in a
  `FadingScrollArea` only inside the desktop's column (`MonthHalves`); on the phone and tablet they are in the page. The
  family's month uses the same part.
- Two style rules that only the phone's scroll area needed are gone (`.planScroll` outside the desktop's query).
- The other lists in a `FadingScrollArea` checked: Transactions' *Where it went* has one only in the desktop's column;
  the rest are in sheets, dialogs and pickers. Nothing else to fix.

## Tests
- [x] E2E `budget.spec.ts`, phone: the page scrolls up and down with the wheel over each of the two lists; it failed
  before the fix (the page stayed at 1 221 px) and passes after it.
- [x] `BudgetPage.test.tsx`: no scroll area in the two lists on the phone and tablet, one in each on the desktop.
- [x] Story *Budget page › Long lists* (the phone).
- [x] By hand with touch events on a phone profile: a swipe on each list moves the page 165 px; on the old code 0 px,
  while a swipe on a group moved it on both.
- [x] Screenshots at 375, 768 and 1440 px, light and dark, looked at.
