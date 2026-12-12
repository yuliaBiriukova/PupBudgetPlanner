# I-045 · Delete the family's month plan

| | |
|---|---|
| Type | Improvement |
| Milestone | M14 — Family planning |
| Priority | Low (owner confirmed 2026-12-11) |
| Status | Done |
| Branch | `improvement/I-045-delete-family-plan` |
| Design | not needed: the same *Delete …'s plan* button and confirm dialog as a person's plan |
| Approved | 2026-12-12 ("Approved, build it"), with the family dialog's wording below |

## Goal

The family's month plan can be deleted as a person's can (owner, 2026-12-11, answering the budget flow review). Today
only a person's own plan has *Delete November's plan*; a family month started by mistake can only be emptied line by
line.

## Acceptance criteria
- [x] The family's month on the Budget page (Whose money: Family) has *Delete November's plan*, in the same place as a
      person's, with the same confirm dialog saying it is the family's plan.
- [x] **Anyone in the family** can delete it (owner, 2026-12-11).
- [x] Deleting removes the family month's total, group, category and jar lines; the month is then not planned, as if
      never started. Transactions, jars and money put into jars stay.
- [x] Everyone in the family sees the month as not planned, with *Start from …* / *Start empty*.

## Tasks
- [x] Owner approves the description (2026-12-12).
- [x] Backend: `DELETE api/budget/family?month=` (as the person's), for anyone in the family.
- [x] Frontend: the button and the dialog in the family's month; i18n.
- [x] Tests (below).

## Tests
- Unit: the service and controller (a member deletes; someone outside the family can't); `FamilyBudget.test.tsx`.
- E2E (Playwright): a member deletes the family's month, another member sees it not planned.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the button and the dialog.

## Built

- `DELETE api/budget/family?month=` (`FamilyBudgetController.Delete`, `FamilyBudgetService.DeleteAsync`): the plan of
  the member's family for the month goes, its group, category and jar lines with it (cascade); 404 for someone not in
  a family or a month not planned. Jars, jar moves (saved money included) and transactions are untouched.
- The page: `useDeletePlan('family')`, the button shown in the family's month too, the dialog's texts by the plan's
  scope (i18n context `_family`): *Delete November's family plan?*, "The family's budget and every group, category and
  jar budget in it go, for everyone in the family. Transactions, jars and the money in them stay, and anyone in the
  family can plan November again.", and "The family's November plan is deleted.".

## Notes
- From the budget flow review (2026-12-11), finding 8: the owner kept "anyone can change the family's plan" as it is
  and asked for this.
