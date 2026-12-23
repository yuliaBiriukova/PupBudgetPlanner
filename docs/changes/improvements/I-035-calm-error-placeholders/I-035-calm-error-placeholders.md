# I-035 · One look for mistakes in every form, the placeholder grey

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Low |
| Status | Done |
| Branch | `improvement/I-035-calm-error-placeholders` |
| Design | 🎨 One before / after round on the canvas: the look itself was ruled on in I-059 (the account form's) |
| Approved | 2026-12-22: *Approve* on the canvas `i035-form-errors`, round 1 (both new looks) |

## Goal

When a required field is left empty and the form shows its error, the field's placeholder (e.g. "0", "Name") turns
red with the border and reads as a typed value. The person may think something is filled in when it isn't. Found in
Claude's UX review of the F-034 prototypes (2026-11-17); the owner agreed (2026-11-27) to fix it app-wide in its own
change, not inside F-034.

The owner widened it on 2026-12-22 ("work on I-035 and align form errors"): I-059 left the jar, tax, family and Settings
name forms with Mantine's own error look, for the owner to decide.

## Found in the code (2026-12-22)

| Where | Today |
|---|---|
| Account, category, group, sign-in and delete-account fields | The right look: red border, typed text not red, the alert circle before the words. The placeholder is red |
| New / edit jar, a jar's planned amount, tax, start a family, family name, Settings name | Mantine's look: typed text and currency sign red, a 1 px border, no icon |
| Budget dialogs' amounts | Red typed text and sign; the message is `IssueText`, a darker red and a lighter weight |
| "Couldn't save" lines in the account, category, group and delete-transaction dialogs | Red words with no icon, against DESIGN_RULES §5 |

## Acceptance criteria
- [x] In every form, a field with a mistake has a 2 px red border; what was typed, the placeholder and the sign at the
      field's edge keep their usual colours. The border is all red also while the field is selected (never half blue).
- [x] The words under it are the account form's: the alert circle, 13 px, medium weight, the error red.
- [x] A message that stops a save ("Couldn't save…", `IssueText`) has the same icon, size, weight and red.
- [x] In Settings, the name's mistake goes away when the person types, as in the other forms (today it stays until Save).
- [x] Light and dark both; the words of the messages don't change.
- [x] Not changed: the transaction form's amount and category mistakes (F-018), warnings (orange), the boxes for what
      couldn't load.

## Tasks
- [x] The border, the typed text, the placeholder, the sign and the message's text style once in the theme
      (`theme.ts`, `theme.module.css`); the per-form copies removed.
- [x] `FieldMistake` moves from categories to `src/shared/ui` with its story; every form uses it.
- [x] `IssueText` and the "Couldn't save" lines follow the same look.
- [x] DESIGN_RULES §5 says the one look; tests; screenshots.

## Design
References: none new; the look is the app's own account form, ruled on in I-059 (round 3).
Design canvas: `fafytib://canvas/pup-budget-planner/i035-form-errors` · Round 1 (2026-12-22, **approved**): the jar form with
two mistakes and a failed delete, each next to today's look. Picked: *Like the account form* and *Same look, with the icon*

## Tests
- Unit: the Settings name’s mistake goes when the person types (`SettingsPage.test.tsx`); a plan that couldn't be
  deleted says so after the alert icon (`BudgetPage.test.tsx`)
- E2E (Playwright): a jar’s mistakes are red in the border and the words, not in the placeholder or typed text, also in focus,
  after the alert icon (`jars.spec.ts`)
- Screens checked in Playwright screenshots (phone / desktop, light / dark): sign-in, account, category, group, jar, tax, family, budget, Settings and a failed save, 2026-12-22

## Notes
Seen in the F-034 prototype's jar form and move dialog, but it comes from the theme, so every form has it.
The same look also went to the failed save, block, delete and leave lines on People and Family, and to the limit under a
jar's amount: they are messages that stop a save too.
