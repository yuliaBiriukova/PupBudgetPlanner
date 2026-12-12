# I-049 · Income can be added to the month's budget when it's saved

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-049-income-adds-to-budget` |
| Design | 🎨 3 prototype stories required (the income form's option, what the Budget page shows of it) |
| Approved | — |

## Goal

"When adding new income there should be an option to add this amount to the month's budget. This is for unexpected
income like gifts, etc." (owner, 2026-12-12). Today (I-044) the month's budget is what you expect to earn, typed by
hand; income above it only shows as "… more than planned" and in saved money. To plan unexpected money the person has
to open the budget and raise it by hand.

## Acceptance criteria
- [ ] The income form (quick-add and edit) has **Add to December's budget**, off by default, shown when the
      transaction's month is planned.
- [ ] On, saving the income raises that month's budget by its amount (in the budget's currency at the NBU rate of the
      income's day, I-042).
- [ ] The raise stays tied to the income: editing its amount or date changes it, deleting the income takes it back off.
- [ ] The Budget page says where the budget came from: "Month's budget 52 000 ₴ (50 000 ₴ + 2 000 ₴ added from
      income)".
- [ ] "Income so far" counts that income as any other.
- [ ] Kept simple (owner): one switch; when the family's month is planned too, a small *Mine / Family* choice under it.

## Answers (owner, 2026-12-12: agreed to the proposals; 2: "ok, but make it simple")
| # | Question | Answer |
|---|---|---|
| 1 | Tied to the income (undone when it is edited or deleted), or a one-off raise you then manage by hand? | Tied to the income |
| 2 | In a family with a family plan: add to my month's budget, the family's, or a choice? | A choice, kept simple: one switch; only when the family's month is planned too, a small *Mine / Family* under it, *Mine* first |
| 3 | Turned on by itself for some categories (Gifts, Side income)? | No, off every time; the person decides |
| 4 | A month not planned yet | The option isn't shown |

## Tasks
- [x] Owner answers the questions (2026-12-12).
- [ ] Owner approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/I-049-income-adds-to-budget/`; final prototype;
      approval.
- [ ] Backend: the raise tied to the transaction, the month's budget with it; migration.
- [ ] Frontend: the form's option, the Budget page's line.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules.

## Notes
- Owner's point of 2026-12-12 (second list, point 1), planned on `plan/budget-layout-jars-taxes`.
