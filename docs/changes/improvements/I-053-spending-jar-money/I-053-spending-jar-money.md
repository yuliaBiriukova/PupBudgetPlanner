# I-053 · Spending jar money doesn't make the month look overspent

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-053-spending-jar-money` |
| Design | 🎨 3 prototype stories required (the *Take out* window's box, the expense form's box, what the Budget page shows of them) |
| Approved | 2026-12-14 (description, and the final prototype: "Approved, build it"); the owner's review of PR #148, 2026-12-14: a take-out raises both months, the person's own and the family's ("Raise both budgets at once"), and so does I-049's income box ("yes, make it in the scope of this branch") |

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
- [x] The jar's *Take out* window has **Add to December's budget** (the month of the take-out's day), with the budget
      and what it becomes in brackets, as I-049's income box. It is off on every take-out, and shown only when that
      month is planned.
- [x] On, the month's budget is raised by the amount taken out, in the budget's currency at the NBU rate of the day
      (I-042). That take-out then doesn't count in rule 8's "*Put in* less *Take out*", so the money isn't counted
      twice. Example: a month that put 12 000 ₴ into *New laptop* takes 32 000 ₴ out with the box on and spends
      34 000 ₴. Its left goes down by 2 000 ₴.
- [x] A take-out can't be changed or deleted (F-034), so the raise stays. Putting the money back counts as any
      *Put in*, and deleting the month's plan clears the raise (as I-049).
- [x] ~~A person's jar raises that person's month. A family jar (F-037) raises the family's month, if it is planned.~~
      Changed in the owner's review (2026-12-14): one take-out raises both months, the person's own and the family's,
      each if it is planned, whichever jar it comes from. With both planned the box says "Add to December's budgets"
      with *Yours (2 990 ₴ → 3 890 ₴)* and *The family's (1 000 ₴ → 1 900 ₴)* on lines of their own. In the family's
      month another member's own jar isn't named ("Taken out of Andriy's jar"), as the family doesn't see it.
- [x] The slip's budget hint (I-049) lists each take-out added, next to the incomes added:
      "Taken out of New laptop +32 000 ₴".
- [x] The jar's history line says so: "Taken out to Mono black, added to December's budget".

*Don't count in the budget*:
- [x] The expense form (quick-add and edit) has **Don't count in the budget**, off on every new expense.
- [x] On, the expense is left out of the Budget page: its category, its group, the month's *Spent*, the free money
      (rule 13), the quick-add "left" line and the Transactions page's budget box. This holds for a person's month and
      the family's.
- [x] It still counts everywhere else: the Transactions list, reports, the account's balance (rules 2–3) and the
      month's saved money "income minus expenses" (rule 11, as in the report).
- [x] The Budget page shows how much was left out of the month, in one quiet place (designed in the round), so the
      spending isn't hidden. The Transactions row has a small mark.

Both:
- [x] Kept simple: two boxes, no jar picked on the expense and no link between the expense and the jar.

## Questions (Claude's proposals; the owner approved them with the description, 2026-12-14)
| # | Question | Proposal |
|---|---|---|
| 1 | *Add to December's budget* on a take-out: on or off by default? | Off every time, as I-049's income box: the person decides |
| 2 | *Don't count in the budget*: only when paying with jar money, or on any expense? | Any expense: the form doesn't know where the money came from, and it also fits a purchase work pays back |
| 3 | Both boxes used for the same money (taken out with the budget raised, then the expense not counted) | Nothing stops it; each box's line says what it does to the month |
| 4 | The month's saved money "income minus expenses" (rule 11) after a big jar purchase | Unchanged, as in the report; it can go below zero, and "left of the budgets" is the other way to save |

## Tasks
- [x] Owner approves the description, with the answers above (2026-12-14: "Approved as written").
- [x] References; 3 prototype stories in `frontend/src/prototypes/I-053-spending-jar-money/` (round 1, 2026-12-14).
- [x] Final prototype; owner approves it (2026-12-14: "Approved, build it").
- [x] Backend: a take-out added to the budget (the month's budget with it, rule 8's sum without it); an expense's
      "not in the budget" flag left out of the person's and the family's month; migration `LeaveExpenseOutOfBudget`;
      [ADR 0043](../../../decisions/0043-jar-money-spent-in-the-budget.md).
- [x] Frontend: the *Take out* window's box, the expense form's box, the slip's hint, the Budget page's line, the
      Transactions row's mark, the jar's history line.
- [x] Tests (below); docs: PRODUCT.md business rules 8 and 14 and a new rule 15, the glossary, ARCHITECTURE.md.
- [x] Prototype stories deleted; new stories *Jars page › Take out to budget*, *Budget page › Jar money spent* and
      *Transactions › Not counted* (phone and desktop each).

## Design

### References (2026-12-14)
| Reference | What we take |
|---|---|
| [KOHO, withdraw from a goal](https://mobbin.com/screens/64c01b2b-f97a-4573-8c14-9b5ae8ad2394) | One sentence under the title says what taking money out does: each variant's line under the choice |
| [YNAB, move money](https://mobbin.com/screens/4b36c835-5285-4ae7-a4d6-d4ebb24d8eb5) | Money moved from one place to another with "+30" on the receiving side: the budget's "(97 000 ₴ → 102 000 ₴)" |
| [Buddy, new transaction](https://mobbin.com/screens/6890ea73-c6bc-48d8-8a5f-4084405b01f9) | "Exclude from budget" as one quiet row of the form: variant 1's check box |
| [Quicken, add transaction](https://mobbin.com/screens/87ea8f82-12fc-41bb-b826-5d10f6351ad0) | "Exclude from: Spending plan, affects Spending plan calculations": the box says what still counts |
| [Rocket Money, transaction](https://mobbin.com/screens/59d7913e-6915-4e8c-b956-baed514aa02a) | "Ignore: From budgets" as a choice with its value at the form's end: variant 2's pill switch |
| [Revolut, exclude from analytics](https://mobbin.com/screens/c3448a23-4e97-49b2-83bd-05eed8dd6d02) | "$4.78 excluded from analytics" said under the figure: variant 1's "34 000 ₴ not counted" beside *Spent* |

### Round 1 (2026-12-14)
Prototype stories in *Prototypes / I-053 Spending jar money* (`frontend/src/prototypes/I-053-spending-jar-money/`), the
real app as Olena with a fake API: her December (85 000 ₴, four jars). On the 3rd she took the 12 000 ₴ of *Summer in
the Carpathians* out with the budget raised (97 000 ₴) and paid a hotel in Yaremche, 8 000 ₴ in Vacation; the same day
she took the 32 000 ₴ of *New laptop* out and bought a MacBook Air, 34 000 ₴, not counted. In all three: the slip's
budget figure is dotted with a hint ("Planned 85 000 ₴, Taken out of Summer in the Carpathians + 12 000 ₴, Budget
97 000 ₴"); the jar's history says "Taken out to Privat card, added to December's budget"; a Transactions row not
counted has a small crossed-out calculator after its category; the expense form's budget line goes away while the
expense isn't counted.

- [Variant 1: Two check boxes](http://localhost:6006/?path=/story/prototypes-i-053-spending-jar-money--variant-1&nav=false&panel=false&globals=viewport.value:!undefined): *Take out* has "Add to December's budget (97 000 ₴ → 102 000 ₴)" under the account,
  as I-049's income box; the expense form has "Don't count in December's budget" under the budget's line, then "Still
  in reports and in Mono black's balance." The slip says "34 000 ₴ not counted" beside *Spent*, with a hint listing them.
- [Variant 2: A choice to make](http://localhost:6006/?path=/story/prototypes-i-053-spending-jar-money--variant-2&nav=false&panel=false&globals=viewport.value:!undefined): the app's pill switch. *Take out* asks "The money becomes: Free money /
  December's budget" and says what each does; the expense form ends with "In December's budget: Counted / Not
  counted". *Spent outside the plan* ends with *Not counted in the budget*, each expense opening its form.
- [Variant 3: Where it is needed](http://localhost:6006/?path=/story/prototypes-i-053-spending-jar-money--variant-3&nav=false&panel=false&globals=viewport.value:!undefined): the jar's window has a kind of its own, *To spend*, beside *Take out*: "Adds to
  December's budget (97 000 ₴ → 102 000 ₴), to spend this month." The expense's budget line has a quiet *Don't count
  it*; then the line reads "Not counted in December's budget" with *Count it*. The slip has a line under the income,
  "34 000 ₴ not counted in the budget: MacBook Air".

Found while checking: money added to the month's budget raises the month, not a group. Spent in a category whose group
has its own budget (Vacation, in Entertainment's 2 000 ₴), it still turns that group red ("Entertainment 6 696 ₴
over"), though the month is within budget.

Chosen variant (2026-12-14): variant 1, "but do not add any text after the checkbox is ticked in all places".

### Final prototype (2026-12-14)
- [Final prototype](http://localhost:6006/?path=/story/prototypes-i-053-spending-jar-money--final&nav=false&panel=false&globals=viewport.value:!undefined): variant 1 with nothing said under the boxes. *Take out*
  has "Add to December's budget (97 000 ₴ → 102 000 ₴)" under the account; ticked, it adds no line (the window's own
  line about the account's balance stays, as on every take-out). The expense form has "Don't count in December's
  budget" under the amount, above the budget's line "In Daily living: 9 714 ₴ left" (owner, 2026-12-14), with the form's own gap above and under it (16 px on a
  phone, 20 px wider); ticked, the
  budget line goes away and nothing takes its place. The slip says
  "34 000 ₴ not counted" beside *Spent*, with a hint listing them; the budget figure's hint lists the take-outs added;
  the jar's history line and the Transactions row's mark are as in round 1.

Final prototype approved: 2026-12-14 ("Approved, build it").

### The owner's review of PR #148 (2026-12-14)
The owner asked why the box said "2 990 ₴" while the family's Budget page said "1 000 ₴": *Car service* was her own
jar, so it raised her own month only. She asked for it to raise both, "same as excluding from the budget and income
addition to budget", and picked *Raise both budgets at once* over a *Mine / Family* switch. Built so: the take-out raises
each of the two months that is planned; with both planned the label reads "Add to December's budgets" and each budget
has a line of its own, *Yours (… → …)* and *The family's (… → …)*; with one, the box is as approved. Deleting one month's
plan takes the raise off that month only. Story: *Jars page › Take out to both budgets* (phone, desktop).

Asked whether an income added to the budget (I-049) should work the same way, the owner said "yes, make it in the scope
of this branch". So I-049's *Mine / Family* switch is gone: the income box raises every month that is planned, with
the same two lines as the take-out when both are (one label, `RaisesLabel`, for both boxes). The income's
`added_to` gets a third value, `Both`, kept when both months are planned as it is saved; deleting one month's plan
turns `Both` into the other month's value. Incomes saved earlier as *Mine* or *Family* keep raising that month only.
Story: *Transactions › Income to both budgets*.

## Tests
- Unit (xUnit): rule 8's sum without a take-out added to the budget (the example above: 12 000 ₴ in, 32 000 ₴ out
  with the box on → 12 000 ₴ still the month's jar money) and with a plain take-out; only *Out* can be added to the
  budget; only an expense can be left out (the Domain and the validator); the month's budget raised by a take-out,
  listed with its jar's name; an expense not counted left out of *Spent* and every line but in the saved money's
  income − expenses, for a person's month and the family's.
- Unit (Vitest): the *Take out* window's box (off, its amounts, sent as `toBudget`; both budgets in a family) and the
  jar's history line; the family's hint naming a family jar and the reader's own, and only whose another member's is; the
  expense form's box (shown only for a planned month, hides the budget line, sent as `notCounted`, ticked when
  changing an expense left out); the Transactions row's mark; the budget hint's "Taken out of …"; the slip's
  "34 500 ₴ not counted" and its hint, nothing while every expense counts.
- E2E (`family-budget.spec.ts`, desktop and phone): with both months planned, the box names both budgets; taking out
  of her own jar raises her month and the family's, which names the jar to her and not to Andriy; deleting her own plan
  leaves the family's raise.
- E2E (`budget.spec.ts`, desktop and phone): put 10 000 ₴ into a jar, take 4 000 ₴ out with the box on → the history
  line, the budget 24 000 ₴ with "Taken out of Trip" in its hint, the month's jar money still 10 000 ₴; an expense with
  *Don't count* → its budget line goes, the Transactions row has the mark, the month's left is as it was and the slip
  says "3 000 ₴ not counted".
- Screens checked in Playwright screenshots (375 / 1440 px, light / dark): the *Take out* window, the expense form,
  the slip's hints, the Transactions row, the jar's history.

## Notes
- Known, kept as approved: money added to the month's budget raises the month, not a group. Spent in a category whose
  group has its own budget, it still turns that group red, though the month is within budget (found in round 1).
- Replaces [F-038](../../features/F-038-pay-from-a-jar/F-038-pay-from-a-jar.md), dropped 2026-12-14 after its first
  design round.
- [F-039](../../features/F-039-fop-taxes/F-039-fop-taxes.md)'s tax reserve is paid with it instead of F-038's *From jar*.
- Ideas from F-038's round that may come back in the design round: the jar's history naming what the money paid for,
  and a jar that reached its goal offering *Close jar* rather than reading "0% of 32 000 ₴".
