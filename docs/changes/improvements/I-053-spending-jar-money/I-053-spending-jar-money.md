# I-053 · Spending jar money doesn't make the month look overspent

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | In progress |
| Branch | `improvement/I-053-spending-jar-money` |
| Design | 🎨 3 prototype stories required (the *Take out* window's box, the expense form's box, what the Budget page shows of them) |
| Approved | — (description approved 2026-12-14; the final prototype comes first) |

## Goal

Money saved in a jar was already taken out of earlier months' budgets (business rule 8). Today, when it is taken out
and spent, the expense counts against this month again, and the month goes red although the plan worked. The owner
didn't want [F-038](../../features/F-038-pay-from-a-jar/F-038-pay-from-a-jar.md)'s new way of paying and asked for a
small fix: "Maybe when user spends from the jar this money is added to the budget? Or there's some checkbox like 'Do not
count into budget'", then "Can we combine these two options?" (owner, 2026-12-14). So there are two boxes, each for its
own case:

- **Many expenses from one jar** (a vacation): take the money out once with *Add to December's budget*, then add the
  expenses as usual. They show in their categories; the month's budget is bigger by what came out of the jar.
- **One expense, or one not for the budget at all** (a laptop from its jar, a purchase work pays back): tick
  *Don't count in the budget* on the expense.

## Acceptance criteria

*Take out* adds to the budget:
- [ ] The jar's *Take out* window has **Add to December's budget** (the month of the take-out's day), with the budget
      and what it becomes in brackets, as I-049's income box. It is off on every take-out, and shown only when that
      month is planned.
- [ ] On, the month's budget is raised by the amount taken out, in the budget's currency at the NBU rate of the day
      (I-042). That take-out then doesn't count in rule 8's "*Put in* less *Take out*", so the money isn't counted
      twice. Example: a month that put 12 000 ₴ into *New laptop* takes 32 000 ₴ out with the box on and spends
      34 000 ₴. Its left goes down by 2 000 ₴.
- [ ] A take-out can't be changed or deleted (F-034), so the raise stays. Putting the money back counts as any
      *Put in*, and deleting the month's plan clears the raise (as I-049).
- [ ] A person's jar raises that person's month. A family jar (F-037) raises the family's month, if it is planned.
- [ ] The slip's budget hint (I-049) lists each take-out added, next to the incomes added:
      "Taken out of New laptop +32 000 ₴".
- [ ] The jar's history line says so: "Taken out to Mono black, added to December's budget".

*Don't count in the budget*:
- [ ] The expense form (quick-add and edit) has **Don't count in the budget**, off on every new expense.
- [ ] On, the expense is left out of the Budget page: its category, its group, the month's *Spent*, the free money
      (rule 13), the quick-add "left" line and the Transactions page's budget box. This holds for a person's month and
      the family's.
- [ ] It still counts everywhere else: the Transactions list, reports, the account's balance (rules 2–3) and the
      month's saved money "income minus expenses" (rule 11, as in the report).
- [ ] The Budget page shows how much was left out of the month, in one quiet place (designed in the round), so the
      spending isn't hidden. The Transactions row has a small mark.

Both:
- [ ] Kept simple: two boxes, no jar picked on the expense and no link between the expense and the jar.

## Questions (Claude's proposals; the owner approved them with the description, 2026-12-14)
| # | Question | Proposal |
|---|---|---|
| 1 | *Add to December's budget* on a take-out: on or off by default? | Off every time, as I-049's income box: the person decides |
| 2 | *Don't count in the budget*: only when paying with jar money, or on any expense? | Any expense: the form doesn't know where the money came from, and it also fits a purchase work pays back |
| 3 | Both boxes used for the same money (taken out with the budget raised, then the expense not counted) | Nothing stops it; each box's line says what it does to the month |
| 4 | The month's saved money "income minus expenses" (rule 11) after a big jar purchase | Unchanged, as in the report; it can go below zero, and "left of the budgets" is the other way to save |

## Tasks
- [x] Owner approves the description, with the answers above (2026-12-14: "Approved as written").
- [ ] References; 3 prototype stories in `frontend/src/prototypes/I-053-spending-jar-money/`; final prototype;
      owner approves it.
- [ ] Backend: a take-out added to the budget (the month's budget with it, rule 8's sum without it); an expense's
      "not in the budget" flag left out of the person's and the family's month; migration; ADR.
- [ ] Frontend: the *Take out* window's box, the expense form's box, the slip's hint, the Budget page's line, the
      Transactions row's mark, the jar's history line.
- [ ] Tests (below); docs: PRODUCT.md business rules 8 and 14 (or a new one), the glossary, ARCHITECTURE.md.

## Design
References (Mobbin, other apps, the internet): link — what we take from it.
Prototype stories: *Prototypes / I-053 Spending jar money* in Storybook (`frontend/src/prototypes/I-053-spending-jar-money/`).
Chosen variant: — · Final prototype approved: — (what it shows, in words)

## Tests
- Unit: the month's budget with a take-out added; rule 8's sum without it (the example above); a person's and a family
  jar; an expense not in the budget left out of category, group, month, free money and the family's month, still in
  the report.
- E2E (Playwright): put money into a jar, take it out with the box on, spend it, the month stays within budget; an
  expense with *Don't count in the budget* leaves the month's *Spent* as it was and shows in the report.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the *Take out* window, the expense form,
  the slip's hint, the Budget page's line, the Transactions row.

## Notes
- Replaces [F-038](../../features/F-038-pay-from-a-jar/F-038-pay-from-a-jar.md), dropped 2026-12-14 after its first
  design round.
- [F-039](../../features/F-039-fop-taxes/F-039-fop-taxes.md)'s tax reserve is paid with it instead of F-038's *From jar*.
- Ideas from F-038's round that may come back in the design round: the jar's history naming what the money paid for,
  and a jar that reached its goal offering *Close jar* rather than reading "0% of 32 000 ₴".
