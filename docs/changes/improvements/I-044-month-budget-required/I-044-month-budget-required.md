# I-044 · The month's budget is required: what you expect to earn

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-044-month-budget-required` |
| Design | 🎨 3 prototype stories required (starting a month with its budget, the slip's income line) |
| Approved | — (questions answered 2026-12-11; the final prototype comes first) |

## Goal

"The budget of the month is technically the income that I'll receive this month, maybe the month total budget should
be mandatory?" (owner, 2026-12-11). Today the total is optional and income never meets the plan: a person can plan to
spend more than they earn and learn it only afterwards, from "income − expenses" in the saved money card.

## Acceptance criteria
- [ ] Every planned month has a total. *Start from last month* copies it; *Start empty* asks for it first, its field
      empty, no hint (owner: "all should be empty").
- [ ] The total can be changed but not removed.
- [ ] Its name says what it is: "Month's budget (what you expect to earn)".
- [ ] Under it a quiet line: "Income so far: 32 000 of 45 000 ₴", in the report currency (I-042).
- [ ] No special case for months planned before this change (owner: there are none).
- [ ] Income above the budget doesn't change it: the line says so ("Income 48 000 ₴, 3 000 ₴ more than planned"), and
      the extra shows in saved money.
- [ ] The family's plan too: its total is what the family expects to earn together.

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | Income above the planned budget: does the month's budget grow by itself? | No: the line shows it; the extra shows in saved money |
| 2 | *Start empty*: a hint for the budget? | No: all fields empty |
| 3 | Can the total be removed? | No, it is mandatory: it can only be changed |
| 4 | Its name | "Month's budget (what you expect to earn)"; the family's: what the family expects to earn together |

## Tasks
- [ ] References, 3 prototype stories in `frontend/src/prototypes/I-044-month-budget-required/`; final prototype;
      approval.
- [ ] Backend: a total required to start (or keep) a month, can't be removed; API and validation.
- [ ] Frontend: the start flow asking for the budget, the dialog without *Remove*, the income line.
- [ ] Tests (below); docs: PRODUCT.md, F-033's rules.

## Design
References: —
Prototype stories: *Prototypes / I-044 Month's budget required* in Storybook
(`frontend/src/prototypes/I-044-month-budget-required/`).
Chosen variant: — · Final prototype approved: —

## Tests
- Unit: start without a total refused; the income line.
- E2E (Playwright): start empty with a budget, add income, the line follows.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- From the budget flow review (2026-12-11), finding 6, and the owner's answer to it.
- Built after I-042 (the total's currency); B-032 counts saved money against this total.
