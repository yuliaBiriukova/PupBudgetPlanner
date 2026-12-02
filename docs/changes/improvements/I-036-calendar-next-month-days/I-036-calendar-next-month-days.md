# I-036 · The calendar shows the next month's days and opens that month on a tap

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-036-calendar-next-month-days` |
| Design | 🎨 1 round of 3 prototype stories, then a final one with the owner's hover |
| Approved | 2026-12-02 ("Approved, build it"): the final prototype, Variant 2 "Dates only" with the hover |

## Goal

On the Transactions page, the closed calendar ("This week") shows only the days of the month on show. When the week
crosses into the next month, the rest of the row is empty: on Monday 30 November 2026 it shows Mon 30 and six blank
cells (owner, 2026-11-30). The person sees a broken week and has to find the month switcher to get to December.

The week (and the open month's first and last rows) shows the neighbour months' days, told apart from this month's,
and a tap on a past one opens that month on that day.

## Acceptance criteria
- [x] Closed calendar: a week that crosses into the next month shows all seven days; the next month's days look
      different from this month's (only their dimmed dates), in light and dark.
- [x] A tap on a next month's day switches the page to that month (as the month switcher does) with that day picked:
      its receipt shows and the calendar's week is that day's week.
- [x] The open calendar's last row shows the next month's days the same way, and they work the same.
- [x] The same for the previous month's days at the start of the first week (owner: both ways, 2026-12-01).
- [x] Future days stay as they are now (no amount, not red). A neighbour month's future day does nothing on a tap:
      the page never opens a future month (owner, 2026-12-01, replacing "can still be tapped to open the month").
- [x] Screen readers: each other month's past day says its full date and that it opens that month.

## Tasks
- [x] References (Mobbin wasn't available; open examples instead, see Design).
- [x] 3 prototype stories from the real `SpendingCalendar`; owner picked Variant 2; final prototype with a hover;
      approval recorded here and in DESIGN_RULES "Screen decisions". The prototype stories are deleted.
- [x] `monthGrid` (`frontend/src/features/transactions/calendar.ts`) returns whole weeks with the neighbour months'
      days (`weekGrid` gone: the closed week is `weekFrom`); `isOutside` tells them apart; `SpendingCalendar` draws
      them as dates only and, on a tap, asks the page (`onOpen`) to switch the month and pick the day.
- [x] Load the other month's day totals only if the chosen design shows them: it doesn't (Variant 2), so none are loaded.
- [x] Unit tests for the grids and the tap; an E2E test: a tap on the month before's day opens that month with the
      day picked.

## Design

### References
- Mobbin: not searched, its search needs a paid plan (2026-12-01).
- [Mantine DatePicker](https://mantine.dev/dates/date-picker/) (the app's own UI library): the days around the month
  are in the grid by default and can be reached with the arrow keys, which switch the month. Taken: whole weeks,
  the neighbour days in the grid, the month switching when you go to one.
- The app's own month switcher (‹ › on the slip): a neighbour day opens its month the same way, with the day picked.

### Round 1 (2026-12-01): three ways to draw the neighbour months' days
Each variant filled whole weeks; a past neighbour day opened its month on that day, a future one did nothing.
The stories (*Prototypes / I-036 Calendar next month days*) were deleted when the change was built.

| Variant | Thesis |
|---|---|
| 1: Faded | The neighbour day keeps its red and amount, washed out towards the card (30 %) with dimmed text. Loads the neighbour months' totals. |
| 2: Dates only | Only the dimmed date, no cell, no red, no amount: the quietest, nothing extra to load. **Picked.** |
| 3: Month seam | Full colour across months, as one strip; the 1st says its month ("1 Dec") and a dark rule stands before it. |

### Final prototype (approved 2026-12-02)
Variant 2 with the owner's one change, a hover. The calendar shows whole weeks, Monday to Sunday, closed and open;
the neighbour months' days are only their dates, dimmed, with no cell, red or amount, so their totals aren't loaded.
A past one opens its month with that day picked (its receipt shows, the closed week is its week); with a mouse its
hover is the days' ring with the date in full colour. A future one looks the same, has no hover and does nothing.
Screen readers hear the full date and "opens <month>" on a past one.

## Tests
- Unit: `calendar.test.ts` (whole weeks, a month with no neighbour days, `isOutside`); `TransactionsPage.test.tsx`
  (October shows 28 September and 1 November as dates that open their month; a tap on 28 September opens September
  with the day picked).
- E2E (Playwright): `transactions.spec.ts` "the calendar's weeks are whole: a tap on the month before's day opens that
  month on it (I-036)", desktop and phone: the neighbour day is only its date though money was spent that day; the
  tap opens its month, picks the day and shows its receipt.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the closed week (30 November and 1–6
  December around today), the open month with both neighbours, the hover, and the page right after a tap.

## Notes
- Reported by the owner with a screenshot of the closed calendar on 2026-11-30 (Mon 30, the rest of the week empty).
- **Decided by the owner (2026-12-01):**
  - The page still never opens a future month. A neighbour month's day in the future (1–6 December on 30 November)
    is drawn like the other neighbour days and does nothing on a tap; a neighbour month's past day opens its month
    on that day. This replaces the criterion "a next month's day in the future can still be tapped".
  - The previous month's days fill the first week the same way: both ways.
