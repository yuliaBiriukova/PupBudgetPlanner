# F-038 · Pay an expense from a jar

| | |
|---|---|
| Type | Feature |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Dropped |
| Branch | `feature/F-038-pay-from-a-jar` |
| Design | 🎨 3 prototype stories required (the quick-add form's *From jar*, the Budget page's "Paid from jars" line, the jar's history) |
| Approved | — (dropped 2026-12-14, after its first design round) |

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
- [x] References (budgeting apps that spend from goals / pots / sinking funds), noted under Design.
- [x] 3 prototype stories in `frontend/src/prototypes/F-038-pay-from-a-jar/` (round 1, 2026-12-14; deleted when the change was dropped).
- [ ] Backend: an expense's jar (a jar move of a new kind tied to the transaction), the budget leaving it out, ADR.
- [ ] Frontend: the form's field, the Budget page's line, the jar's history, Transactions' mark.
- [ ] Tests (below); docs: PRODUCT.md business rule 8, ARCHITECTURE.md.

## Design

### References (2026-12-14)
- [Splitwise, add an expense](https://mobbin.com/screens/81d7df66-32f4-4cb9-abd5-9f3628f80371): a sentence under the
  amount ("Paid by you and split equally") says where the money came from and opens the choice: the line under our
  amount says what the jar has and what's left in it after this one.
- [Vipps, who paid for this expense](https://mobbin.com/screens/006a56d2-eb06-4dcc-b40f-5b1cfdada7c5): "who paid" picked
  from a sheet over the form, as variant 1's *From jar* list.
- [Buddy, new transaction](https://mobbin.com/screens/af2688b9-1429-4c0c-9bab-bb19b150aa3e): one switch on the form,
  "Exclude from budget", as variant 2's check box (and I-049's income box).
- [Copilot, a goal](https://mobbin.com/screens/6927d94c-c760-404d-9ed4-c4b640728ff5): the goal lists its contributions by
  account and the transactions that used it: the jar's history says "Paid: MacBook Air".
- [Monzo, spending target](https://mobbin.com/screens/b45d3c48-66e5-4c98-aaa1-fb18a54f2462): an "Excluded from target"
  list of its own under the breakdown: variant 1's *Paid from jars* under *Spent outside the plan*, variant 2's card.
- [Up, monthly insights](https://mobbin.com/screens/33f4f3d8-8d73-4c74-b2b2-848ecdf83370): "Changes in Savers" as one quiet
  line among the month's figures: variant 3's line on the slip.

### Round 1 (2026-12-14)
Prototype stories in *Prototypes / F-038 Pay from a jar* (deleted when the change was dropped), the real app
as Olena with a fake API: her December (85 000 ₴, four jars); on the 3rd a MacBook Air, 34 000 ₴ on Mono black, 32 000 ₴
of it from the *New laptop* jar, 2 000 ₴ against the budget; *Summer in the Carpathians* has 12 000 ₴ on the Privat card
to try one. In all three: the expense's line under the amount counts only what the jar doesn't pay, the jar's history
says "Paid: MacBook Air" with its date, a Transactions row paid from a jar has a small jar (the Jars icon) after its
category, and changing or deleting the expense changes or gives back what the jar paid.

- *Variant 1: A field of its own*:
  *From jar* right under the account, the same field, shown only when the account has jar money, opening the app's list
  (*Not from a jar*, then each jar with what it has there). Under the amount the jar's line: "Summer in the Carpathians:
  12 000 ₴ in the jar, 0 ₴ after this", a bar in the jar's colour, "The other 2 000 ₴ counts against the budget." The
  slip says "32 000 ₴ paid from jars" beside *Spent*; *Spent outside the plan* ends with *Paid from jars* and its rows.
- *Variant 2: A check box under the amount*:
  no new field: right under the amount, as I-049's income box, "Pay from Summer in the Carpathians (12 000 ₴ → 0 ₴)";
  more jars on the account are pills under it. The Budget page has a *Paid from jars* card under the *Jars* card.
- *Variant 3: The jar in the account list*:
  the account list has each account's jars under it, a step in; one tap picks the account and the jar, and the field
  shows the jar ("From the jar, on Privat card"). The jar's window has *Pay*, opening the form with the jar picked. The
  slip has a quiet line in the description's words, "Paid from jars: 32 000 ₴ (New laptop)", the jars' names with a hint
  listing each expense.

Chosen variant: none, the change was dropped (see Notes).

## Tests
- Unit: the budget builder leaves jar-paid expenses out; the jar's balance after add, edit and delete.
- E2E (Playwright): save into a jar, pay an expense from it, the month stays within budget, the report shows the expense.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- From the budget flow review (2026-12-11), finding 4. Alternative not chosen: taking money out of a jar raises the
  month's budget by itself (cheaper, but the plan changes behind the person's back).
- Dropped 2026-12-14 after round 1: the owner didn't want a new way to pay ("I don't like the F-038") and chose a small
  fix instead, [I-053](../../improvements/I-053-spending-jar-money/I-053-spending-jar-money.md): *Take out* can add the
  money to the month's budget, and any expense can be left out of the budget.
