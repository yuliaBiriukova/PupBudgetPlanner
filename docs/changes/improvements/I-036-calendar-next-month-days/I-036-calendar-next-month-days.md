# I-036 · The calendar shows the next month's days and opens that month on a tap

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-036-calendar-next-month-days` |
| Design | 🎨 needed (how the other month's days look; 3 prototype stories, then a final one) |
| Approved | — |

## Goal

On the Transactions page, the closed calendar ("This week") shows only the days of the month on show. When the week
crosses into the next month, the rest of the row is empty: on Monday 30 November 2026 it shows Mon 30 and six blank
cells (owner, 2026-11-30). The person sees a broken week and has to find the month switcher to get to December.

The week (and the open month's last row) shows the next month's days in their cells, told apart from this month's,
and a tap on one opens that month on that day.

## Acceptance criteria
- [ ] Closed calendar: a week that crosses into the next month shows all seven days; the next month's days look
      different from this month's (e.g. muted), in light and dark.
- [ ] A tap on a next month's day switches the page to that month (as the month switcher does) with that day picked:
      its receipt shows and the calendar's week is that day's week.
- [ ] The open calendar's last row shows the next month's days the same way, and they work the same.
- [ ] The same for the previous month's days at the start of the first week (a week that begins in the month
      before), so the calendar behaves the same both ways — or the owner decides it's the next month only (see Notes).
- [ ] Future days stay as they are now (no amount, not red); a next month's day that is in the future can still be
      tapped to open the month.
- [ ] Screen readers: each other month's day says its full date and that it opens that month.

## Tasks
- [ ] References (Mobbin: calendars in finance and calendar apps showing the next / previous month's days).
- [ ] 3 prototype stories in `frontend/src/prototypes/I-036-calendar-next-month-days/` from the real
      `SpendingCalendar`; owner picks; final prototype; approval recorded here and in DESIGN_RULES "Screen decisions".
- [ ] `weekGrid` / `monthGrid` (`frontend/src/features/transactions/calendar.ts`) return the other month's days
      instead of blank cells; `SpendingCalendar` draws them and, on a tap, asks the page to switch the month and pick
      the day.
- [ ] Load the other month's day totals only if the chosen design shows them (an open point for the design round).
- [ ] Unit tests for the grids and the tap; an E2E test: a tap on a next month's day opens that month with the day
      picked.

## Design
References: —
Prototype stories: —

## Tests
- Unit:
- E2E (Playwright):
- Screens checked in Playwright screenshots (phone / desktop, light / dark):

## Notes
- Reported by the owner with a screenshot of the closed calendar on 2026-11-30 (Mon 30, the rest of the week empty).
- Open for the design round: do the other month's days show their amounts and red, or only the date; and does the
  previous month get the same treatment (most calendars do both).
