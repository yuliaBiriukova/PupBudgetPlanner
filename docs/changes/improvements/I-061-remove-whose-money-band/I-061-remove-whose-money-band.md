# I-061 · No message over the page about whose money it is

| | |
|---|---|
| Type | Improvement |
| Milestone | M14 — Family budgeting (after the MVP) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-061-I-062-no-band-and-week-swipe` (with I-062) |
| Design | not needed: a part is removed, nothing new is drawn |
| Approved | 2026-12-25, by the owner's request in chat: "remove this kind of message from all pages" |

## Goal

On the phone the message over someone else's money ("Yuliashka's money. Only Yuliashka changes it. … Back to mine")
takes five lines before the page starts. The *Whose money* choice already says whose money it is.

## Acceptance criteria

- [x] The message is gone from Transactions, Accounts and Reports, for a member's money and for the family's.
- [x] The Budget page's one ("The family's plan. Anyone in the family can change it.") is gone too.
- [x] The *Whose money* choice (the sidebar's row, the phone's pill) still says whose money it is and goes back to
      your own with *Me*.
- [x] What can and can't be changed stays as it is: someone else's lines and cards open nothing.
- [x] A member who shares only totals still has "Only totals by category" in place of the receipts.

## Tasks

- [x] Remove the two bands, their texts and styles.
- [x] Update the unit tests, E2E tests and stories that looked for them.
- [x] DESIGN_RULES "Screen decisions" (F-024, F-030, F-036).

## Tests

- Unit: `FamilyViews`, `FamilyPrivacy`, `FamilyBudget`.
- E2E (Playwright): `family-views`, `family-budget`, `family-jars`.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): Transactions and Accounts of a member, Reports and
  Budget of the family.

## Notes

- These were said only in the message, so the app doesn't say them any more: that a member keeps some of their money
  private, that some of the family's money is private (on Budget: and isn't counted), and that the family's report
  counts categories of the same group and name as one. The rules themselves don't change.
- The API still sends `keepsPrivate` and `privateMoneyOf`; the app doesn't read them now.
