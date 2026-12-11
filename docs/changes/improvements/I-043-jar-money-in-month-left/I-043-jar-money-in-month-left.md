# I-043 · Money put into jars comes out of what's left of the month

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-043-jar-money-in-month-left` |
| Design | not needed for a new screen: the slip's "left" and its bar count the jars; screenshots before the PR |
| Approved | — |

## Goal

"If I put 15 000 into a jar, but then spent 10 000 more, then I just overspent and went over the budget" (owner,
2026-12-11). Today the month's "left" on the Budget page is the total − what was spent: money planned for jars or put
into them from the month's saved money doesn't lower it. So on the 10th a person can put 15 000 of a 20 000 plan into
a jar, spend 10 000 more and the page still says they are within the month.

## Acceptance criteria
- [ ] The month's "left" (the slip, its bar, the Transactions box, quick-add's "This month: … left") is
      total − spent − the month's jar money, where the month's jar money is the larger of what the plan sets aside for
      jars and what went into jars from this month's saved money.
- [ ] Spending past that shows the month **over**, by how much, as any other over.
- [ ] The slip says what part of the total is jars ("Spent 12 000 ₴, 15 000 ₴ into jars").
- [ ] Putting the current month's saved money into jars lowers the month's left right away; taking it back out raises
      it.
- [ ] Works in the family's plan with family jars (F-037).

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Planned jar lines (e.g. Car jar 5 000 in the plan) not yet filled: do they lower "left" from the 1st? | Yes: the plan promised them, so they're not money to spend |
| 2 | Still offer *Put into jars* for the current month? | Yes, as now: with this change it can't make the month look better than it is |

## Tasks
- [ ] Owner answers the questions and approves the description.
- [ ] Backend: the month's jar money in `MonthBudget` (planned and put in from saved money, in the total's currency).
- [ ] Frontend: `linesOf` counts it in the total's left; the slip's line; the box and the quick-add line.
- [ ] Tests (below); docs: PRODUCT.md business rule 8.

## Tests
- Unit: `budget.test.ts` (left with planned jars and with saved money put in), builder tests.
- E2E (Playwright): put money into a jar mid-month, spend more, the month shows over.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the slip, the Transactions box.

## Notes
- From the budget flow review (2026-12-11), finding 3, and the owner's answer to it.
