# I-062 · Swipe the days row to change the week

| | |
|---|---|
| Type | Improvement |
| Milestone | M3 — Transactions |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-061-I-062-no-band-and-week-swipe` (with I-061) |
| Design | not needed: the gesture of the Transactions page's totals (F-020), the row looks the same |
| Approved | 2026-12-25, by the owner's request in chat: "Allow swipe of the days row in calendar on mobile" |

## Goal

In the transaction form on the phone the week changes only with the small ‹ › arrows. A swipe on the days is what the
hand tries first.

## Acceptance criteria

- [x] A swipe right on the days shows the week before, a swipe left the week after, as ‹ › do.
- [x] The days follow the finger a little; at this week a swipe left only gives a little and nothing changes.
- [x] The picked day stays picked, and a swipe never picks a day.
- [x] It works from any day in the row, also one that can't be picked yet.
- [x] A swipe down from the days still closes the sheet (until B-041); a sideways one doesn't move the sheet.
- [x] The arrows, the calendar and the mouse work as before.

## Tasks

- [x] One hook for the sideways swipe, used by the totals and the days row.
- [x] The phone sheet lets a sideways swipe go.
- [x] Unit and E2E tests.

## Tests

- Unit: `WeekStrip.test.tsx`, `useSheetSwipe.test.tsx`.
- E2E (Playwright): `transactions.spec.ts`, real touch events on the phone size.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the form on the phone, before and
  during a swipe; the desktop is unchanged.

## Notes

- Same numbers as the totals' swipe: 56 px moves it, the row follows by half.
- Found on the way: after a swipe on the totals the next tap on them was ignored (checked on the old code). Fixed in
  the shared hook, with an E2E test.
