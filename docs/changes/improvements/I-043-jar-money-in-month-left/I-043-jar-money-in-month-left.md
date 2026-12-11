# I-043 · Money put into jars comes out of what's left of the month

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-043-jar-money-in-month-left` |
| Design | no prototype round (the slip's "left" counts the jars; the family's month gets the same saved money card as a person's); screenshots before the PR |
| Approved | 2026-12-11 ("Approved, build it") |

## Goal

"If I put 15 000 into a jar, but then spent 10 000 more, then I just overspent and went over the budget" (owner,
2026-12-11). Today the month's "left" on the Budget page is the total − what was spent: money planned for jars or put
into them doesn't lower it. So on the 10th a person can put 15 000 of a 20 000 plan into a jar, spend 10 000 more and
the page still says they are within the month.

## Acceptance criteria
- [x] The month's "left" (the slip, its bar, the Transactions box, quick-add's "This month: … left") is
      total − spent − the month's jar money.
- [x] The month's jar money is what the person put into jars by hand this month (*Put in*, *Put into jars*); money
      moved between jars doesn't count, and a jar line planned but not filled yet doesn't lower "left" (owner,
      2026-12-11, point 3, replacing point 1).
- [x] Spending past that shows the month **over**, by how much, as any other over.
- [x] The slip says what part of the total is jars ("Spent 12 000 ₴, 15 000 ₴ into jars").
- [x] Putting money into a jar lowers the month's left right away; taking it back out raises it.
- [x] The family's month gets the saved money card with *Put into jars* too, as a person's: the family's saved money
      (its total − all its spending) goes into family jars (owner, 2026-12-11).

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | Planned jar lines not yet filled: do they lower "left" from the 1st? | ~~Yes~~ No: replaced by point 3, only money put in by hand counts |
| 2 | Still offer *Put into jars* for the current month? | Yes, in a person's plan and in the family's |
| 3 | What counts as the month's jar money? | What the person put in by hand this month (*Put in* or *Put into jars*) |
| 4 | Money put into a **family** jar by hand: whose month's left does it lower? | The family's month. A person's month counts only their own jars; *Put into jars* from a person's saved money card counts in their month, whichever jar it goes to (owner, while approving) |
| 5 | Taking out more than was put in this month (old savings): does the month's left go up? | No, the month's jar money stops at zero (owner, while approving) |

## Tasks
- [x] Owner approves the description (2026-12-11).
- [x] Backend: the month's jar money in `MonthBudget` and the family's month; the family's saved money.
- [x] Frontend: `linesOf` counts it in the total's left; the slip's line; the box and the quick-add line; the saved
      money card in the family's month.
- [x] Tests (below); docs: PRODUCT.md business rule 8.

## Tests
- Unit: `budget.test.ts` (left with planned jars and with money put in), builder tests, the family's saved money.
- E2E (Playwright): put money into a jar mid-month, spend more, the month shows over; the family's saved money into a
  family jar.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the slip, the Transactions box, the
  family's saved money card.

## How it was built
- **The month's jar money** (`JarMoney.PutInDuring`, `MonthJarMoney`): *Put in* less *Take out* dated in the month,
  plus the month's own saved money put into jars (whenever it went in), never below zero; moves between jars left
  out. In the month's currency, a jar and an account both in another one at the NBU rate of the move's day (as I-039).
  A person's month counts their own jars and their own saved money; the family's month counts the family's jars and
  the family's saved money (a new `for_family` column on jar moves marks the latter).
- **The API** sends it as the saved money's `intoJars` (it was only what went in from the saved money card). So the
  card's "… of it is in jars already" and what can still go into jars count hand put-ins too: the card never offers
  money the month's left no longer has. When it is all in jars the card says "Nothing more to put into jars: what was
  saved is in jars already."
- **The page**: the total's left (slip, slim bar, Transactions box, quick-add) is budget − spent − jar money, a total
  kept in dollars too (at today's rate); the slip's bar counts it, and under *Spent* reads "15 000 ₴ into jars". The
  split dialog's hint now says the money "comes out of what's left of December, not its spending".
- **The family's month** gets the saved money card: only "left of the budgets" (no income), only the family's jars,
  each part from the person's own account (`family: true` on `POST /api/jars/saved-money`).

## Notes
- From the budget flow review (2026-12-11), finding 3, and the owner's answer to it.
