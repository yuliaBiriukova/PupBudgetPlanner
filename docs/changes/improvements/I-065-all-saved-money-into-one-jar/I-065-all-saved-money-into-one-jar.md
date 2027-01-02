# I-065 · All the saved money into one jar with one tap

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's jars too, M14) |
| Priority | Medium (typing the amount by hand works, but is slow and easy to mistype) |
| Status | Done |
| Branch | `plan/finished-month-rate`, in one PR with I-064's plan (owner, 2027-01-02) |
| Design | 3 variants on the design canvas required |
| Approved | 2027-01-02, by the owner on the canvas `i065-all-into-one-jar`, round 2 (Approve) |

## Goal

"Add an ability to put all money to some jar so that user doesn't need to enter it manually if he wants to put all leftover money
to one jar" (owner, 2027-01-02). The form *Put into jars* (*December's saved money into jars*) has an empty amount per jar. To put
all of it into one jar, a person must copy the whole amount by hand.

## Acceptance criteria
- [x] In the form, one tap fills one jar's amount with all the saved money that isn't given to another jar in the form.
- [x] With no other amount typed, that is all the saved money that can still go into jars (less what is in jars already).
- [x] The amount is filled in, not saved: the person sees it, can change it, and presses *Put … into jars*.
- [x] After the other way is selected (*left of the budgets* / *income minus expenses*), the tap uses that way's amount.
- [x] It is never more than the saved money, and it isn't offered when nothing is left to give.
- [x] Works for a jar in another currency (the amount is in the month's currency, "≈ … into the jar" under it as now).
- [x] Works in a person's month and in the family's month, on the phone and on the desktop, with the keyboard and a screen
      reader (the button's name says the jar).
- [x] *Fill by December's plan* works as now.

## Tasks
- [x] Owner selects a variant, then approves the final prototype.
- [x] Frontend: the control in the form (`BudgetJars.tsx`, `SplitDialog`), its texts. No change on the server.
- [x] Tests (below); docs: DESIGN_RULES "Screen decisions".

## Design
References (Mobbin):
- [Lightyear, transfer](https://mobbin.com/screens/ba1672c2-eb2a-440d-8ae4-30b2ccdfd024): "Transfer Max" as a quiet word next to
  what is available.
- [Fuse, enter amount](https://mobbin.com/screens/70e242b1-1ac5-4aab-8c40-f52f0e988b5e): "Max" inside the amount's own field.
- [Wealthfront, transfer](https://mobbin.com/screens/9df7cefd-3cdd-458f-b049-a5a5901b29d3): "Transfer entire balance", a full
  line of words under the form.

Design canvas: `fafytib://canvas/pup-budget-planner/i065-all-into-one-jar`.
- Round 1 (where to tap): the owner selected *Inside the amount*, 2027-01-02. The others: a line with the sum under each amount, one
  button above the jars, nothing (as before).
- Round 2: the final prototype on the phone and on the desktop. Approve, without notes.

Final prototype: an empty amount has the word *All* at its end, in place of the currency sign. A tap fills in all the saved money.
Once another jar has an amount, the word is *Rest* and fills in what stays free. A filled amount has the currency sign again. With
nothing left to give, the word isn't shown.

Final prototype approved: 2027-01-02, round 2

## Tests
- Unit: the tap fills all of it; with another jar's amount typed, the rest; after the other way is selected; nothing left to give.
- E2E (Playwright): a month's saved money, the rest beside another amount, then all of it into one jar with one tap
  (`jars.spec.ts`).
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the form, before and after the tap.

## Notes
- The form is from [F-034](../../features/F-034-saving-jars/F-034-saving-jars.md).
