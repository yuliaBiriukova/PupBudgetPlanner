# I-043 · Money put into jars comes out of what's left of the month

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `improvement/I-043-jar-money-in-month-left` |
| Design | to agree with the owner: no prototype round (the slip's "left" counts the jars; the family's month gets the same saved money card as a person's); screenshots before the PR |
| Approved | — (questions answered 2026-12-11; point 3 to confirm) |

## Goal

"If I put 15 000 into a jar, but then spent 10 000 more, then I just overspent and went over the budget" (owner,
2026-12-11). Today the month's "left" on the Budget page is the total − what was spent: money planned for jars or put
into them doesn't lower it. So on the 10th a person can put 15 000 of a 20 000 plan into a jar, spend 10 000 more and
the page still says they are within the month.

## Acceptance criteria
- [ ] The month's "left" (the slip, its bar, the Transactions box, quick-add's "This month: … left") is
      total − spent − the month's jar money.
- [ ] The month's jar money, for each jar: the larger of what the plan sets aside for it and what the person put into it
      by hand this month (*Put in*, *Put into jars*); money moved between jars doesn't count. A planned line lowers
      "left" from the 1st, filled or not.
- [ ] Spending past that shows the month **over**, by how much, as any other over.
- [ ] The slip says what part of the total is jars ("Spent 12 000 ₴, 15 000 ₴ into jars").
- [ ] Putting money into a jar lowers the month's left right away; taking it back out raises it.
- [ ] The family's month gets the saved money card with *Put into jars* too, as a person's: the family's saved money
      (its total − all its spending) goes into family jars (owner, 2026-12-11).

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | Planned jar lines not yet filled: do they lower "left" from the 1st? | Yes |
| 2 | Still offer *Put into jars* for the current month? | Yes, in a person's plan and in the family's |
| 3 | What counts as the month's jar money? | "Money is counted as jar money if it was manually put by the user". Claude's reading, in the criteria above: what the person put in by hand this month, or what the plan sets aside if that is more; not money moved between jars. **To confirm** |

## Tasks
- [ ] Owner confirms point 3 and approves the description.
- [ ] Backend: the month's jar money in `MonthBudget` and the family's month; the family's saved money.
- [ ] Frontend: `linesOf` counts it in the total's left; the slip's line; the box and the quick-add line; the saved
      money card in the family's month.
- [ ] Tests (below); docs: PRODUCT.md business rule 8.

## Tests
- Unit: `budget.test.ts` (left with planned jars and with money put in), builder tests, the family's saved money.
- E2E (Playwright): put money into a jar mid-month, spend more, the month shows over; the family's saved money into a
  family jar.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the slip, the Transactions box, the
  family's saved money card.

## Notes
- From the budget flow review (2026-12-11), finding 3, and the owner's answer to it.
