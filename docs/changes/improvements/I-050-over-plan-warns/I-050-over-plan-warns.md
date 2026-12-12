# I-050 · Planning over the month's budget warns instead of refusing

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | High (the owner can't plan money already spent: Electronics' 19 000 ₴ can't get a budget) |
| Status | Done |
| Branch | `bugfix/B-033-I-050-family-income-over-plan` (with B-033, owner 2026-12-12) |
| Design | no prototype round proposed (the dialog's red error becomes a warning, *Save* stays on); screenshots before the PR |
| Approved | 2026-12-12, the description ("do B-033 and I-050 on one branch one after another", in chat) |

## Goal

"Why is it not possible to add over the plan? It should show a warning but not block the adding" (owner, 2026-12-12,
with a screenshot: *New budget in Home expenses*, Electronics 19 000 ₴, "The groups and jars add up to $3 462, $32 more
than the month's $3 430", *Save* refused). Since F-033 (Q-013) the plan is nested and the app refuses a line that
doesn't fit the one above: the groups and jars not more than the month's budget, a group's categories not more than
the group's budget. The page and the API both refuse.

## Acceptance criteria
- [x] A category, group or jar line that makes the plan bigger than the month's budget saves; the dialog shows a warning
      (orange, not red), "This makes December 32 $ over budget." (wording picked by the owner on the PR, 2026-12-12)
- [x] The same for a group's categories adding up to more than the group's own budget, and for lowering the month's or a
      group's budget under what's planned inside it.
- [x] The API accepts these plans (no refusal) in a person's plan and the family's.
- [x] The Budget page shows the plan is bigger than the budget: the slip's "isn't planned" line becomes "Over-planned
      by 32 $." (with I-051, the free money goes below zero).
- [x] Every other check stays (an amount above zero, a valid currency).

## Answers (owner, 2026-12-12: agreed to the proposals)
| # | Question | Answer |
|---|---|---|
| 1 | Also for a group's categories over the group's own budget? | Yes, the same warning |
| 2 | Also for lowering the month's budget under the plan? | Yes |
| 3 | How the page shows an over-planned month | The slip's line in red: "Over-planned by 32 $." |

## Tasks
- [x] Owner answers the questions (2026-12-12).
- [x] Owner approves the description (2026-12-12).
- [x] Backend: the plan's rules (`BudgetPlan`) no longer refuse these cases; tests.
- [x] Frontend: warnings in the budget, group and jar dialogs; the slip's line.
- [x] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules, F-033's rules, Q-013's note.

## What was built
- Backend: the person's and the family's plan no longer check the levels on a change. `BudgetPlan.Overflows` /
  `WorseThan`, `BudgetOverflow`, `BudgetOutcome.Overflow` and the API's "… add up to …" texts are gone (nothing used
  them any more). A budget in a currency without a rate today is still refused, and so is removing the month's budget.
- Dialogs (budget, new budget, jar plan): the overflow is said as the amount is typed, in orange with the warning
  triangle (`WarningText`, a new `--pup-color-warning-text` token, light and dark): "This makes Daily living 1 500 ₴
  over budget.", the month or the group by name, the overage in the level's currency. The field isn't red and *Save*
  saves. The owner picked this wording on the PR (2026-12-12: option C of three, without "That's fine, it saves.";
  the first build said "… add up to …, … more than … You can still save."). The facts under them no longer say "The
  budget can't be smaller".
- Slip: "Over-planned by 1 000 ₴." in red in place of "… isn't planned in any group".
  *How the … is planned* fills its bar with the parts when they add up to more than the budget (their shares stay of
  the budget).

## Notes
- Owner's point of 2026-12-12 (second list, point 2), planned on `plan/budget-layout-jars-taxes`.
- Changes an agreed rule (Q-013, 2026-11-16): the nested plan's sums become warnings.
