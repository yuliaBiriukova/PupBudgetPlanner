# F-038 · Pay an expense from a jar

| | |
|---|---|
| Type | Feature |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-038-pay-from-a-jar` |
| Design | 🎨 3 prototype stories required (the quick-add form's *From jar*, the Budget page's "Paid from jars" line, the jar's history) |
| Approved | — (questions answered 2026-12-11; the final prototype comes first) |

## Goal

Spending what a jar was saved for (the vacation, the car) shouldn't show the month as overspent. Today a transaction
can't be linked to a jar: the person takes the money out of the jar (it just becomes free) and the expense counts
against its category and the month's total, which go red although the plan worked. The owner agreed to Claude's
proposal on 2026-12-11.

## Acceptance criteria
- [ ] The expense form (quick-add and edit) has an optional **From jar** field, shown only when the chosen account has
      jar money; it offers the jars with money on that account.
- [ ] Saving the expense takes its amount out of the jar (at most what the jar has on that account); editing or deleting
      the expense changes or returns it.
- [ ] On the Budget page such an expense doesn't count against its category, group or the month's total; it shows in a
      line of its own, "Paid from jars: 12 000 ₴ (Vacation)".
- [ ] Reports don't change: it is still an expense in its category and lowers the account's balance (business rule 2).
- [ ] The jar's history says "Paid: Vacation in Turkey, 12 000 ₴" with the expense's date.
- [ ] Family jars (F-037): a member pays only from their own part (for now).
- [ ] An expense bigger than the jar's money on the account: the jar's part comes from the jar, the rest counts against
      the budget; the Transactions row has a small jar icon.

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | An expense bigger than what the jar holds on the account | The jar's part is taken from the jar, the rest counts against the budget as usual |
| 2 | Transactions list: mark such expenses? | Yes, a small jar icon on the row |
| 3 | Family jars | A member pays only from their own part, for now |

## Tasks
- [ ] References (budgeting apps that spend from goals / pots / sinking funds), noted under Design.
- [ ] 3 prototype stories in `frontend/src/prototypes/F-038-pay-from-a-jar/`; owner picks; final prototype; approval.
- [ ] Backend: an expense's jar (a jar move of a new kind tied to the transaction), the budget leaving it out, ADR.
- [ ] Frontend: the form's field, the Budget page's line, the jar's history, Transactions' mark.
- [ ] Tests (below); docs: PRODUCT.md business rule 8, ARCHITECTURE.md.

## Design
References: —
Prototype stories: *Prototypes / F-038 Pay from a jar* in Storybook (`frontend/src/prototypes/F-038-pay-from-a-jar/`).
Chosen variant: — · Final prototype approved: —

## Tests
- Unit: the budget builder leaves jar-paid expenses out; the jar's balance after add, edit and delete.
- E2E (Playwright): save into a jar, pay an expense from it, the month stays within budget, the report shows the expense.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- From the budget flow review (2026-12-11), finding 4. Alternative not chosen: taking money out of a jar raises the
  month's budget by itself (cheaper, but the plan changes behind the person's back).
