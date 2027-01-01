# F-043 · Account history

| | |
|---|---|
| Type | Feature |
| Milestone | M11 — Insights |
| Priority | Medium (proposed) |
| Status | Todo |
| Branch | `feature/F-043-account-history` |
| Design | 🎨 3 variants on the design canvas required, when it is started (owner, 2027-01-01: plan only, no design yet) |
| Approved | — |

## Goal
See how an account's amount changed and which transactions changed it: "so it's easier to track how the account amounts
changed (which transactions have been made)" (owner, 2027-01-01).

Today a tap on an account's card opens its edit form. The Transactions page can be filtered by account, but it doesn't say
what the account had after each transaction, and the way to it isn't on the Accounts page.

## Acceptance criteria
- [ ] From an account on the Accounts page you get to its history; editing the account stays within reach.
- [ ] The history lists all that changed the balance, newest first, by day: income, expenses, transfers and exchanges in
      and out. Each line has its category or the other account, its note, the amount with + or −, and **the balance after it**.
- [ ] The top line's balance is the balance on the account's card. The last line is the opening balance, on its day.
- [ ] Amounts are in the account's currency; an exchange shows what this account gave or got.
- [ ] Each month has its start, came in, went out and end: start + in − out = end.
- [ ] A tap on a line opens the transaction; after a change or a delete the balances are right again.
- [ ] A long history loads in parts as you scroll, and each part's balances are right.
- [ ] An archived account has its history too.
- [ ] In a family, another member's account has a history only when it is shared in full; one shared as *Balance only* or
      *Hidden* has none (F-030), and the server refuses it.

## Tasks
- [ ] Design: references, 3 variants, the final prototype.
- [ ] Server: the account's lines with the balance after each, in parts, and the months' sums
      (`GET /api/accounts/{id}/history`), worked out from the opening balance and the transactions. Nothing new is kept, so
      there is no migration.
- [ ] The history's screen, reusing the Transactions page's rows, with loading, empty and error states.
- [ ] The way in from the Accounts page, and back.
- [ ] Stories, unit and E2E tests, `PRODUCT.md`, `DESIGN_RULES.md`.

## How the balance after a line is worked out
The opening balance plus all up to that line, by date, then by the time it was added within a day. So an older expense added
today changes the balances after its day, as if it had been there all along.

## Open points (proposed answers)
1. **Money put into jars.** It doesn't change the balance, only what is free. Proposed: not in the history; the jar has its
   own. Could be a later switch.
2. **Changes of the opening balance.** The app doesn't keep them: a changed opening balance moves every balance after it.
   Proposed: the history shows only today's opening balance. Keeping its changes would be a change of its own.
3. **A chart of the balance over time.** Proposed: not in this feature; the yearly report has the balance by month.
4. **Filters and search.** Proposed: none at first, only a jump to a month; the Transactions page has the filters.

## Tests
- Unit: the balance after each line (the same day, exchanges, an older transaction added later), the months' sums.
- E2E: an income, an expense and an exchange on one account; the history's balances, a change from a line, paging; another
  member's *Balance only* account refuses.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- Spreadsheet entries (F-040) belong to no account, so they aren't in any history.
