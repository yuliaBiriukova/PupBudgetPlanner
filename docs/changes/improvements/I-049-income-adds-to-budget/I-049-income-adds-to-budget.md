# I-049 · Income can be added to the month's budget when it's saved

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-049-income-adds-to-budget` |
| Design | 🎨 3 prototype stories required (the income form's option, what the Budget page shows of it) |
| Approved | 2026-12-13 ("prototype for I-049 is approved and can be build") |
| Changed by | [I-053](../I-053-spending-jar-money/I-053-spending-jar-money.md) (2026-12-14): the box raises both months when both are planned, *Yours* and *The family's* on lines of their own; the *Mine / Family* switch below is gone |

## Goal

"When adding new income there should be an option to add this amount to the month's budget. This is for unexpected
income like gifts, etc." (owner, 2026-12-12). Today (I-044) the month's budget is what you expect to earn, typed by
hand; income above it only shows as "… more than planned" and in saved money. To plan unexpected money the person has
to open the budget and raise it by hand.

## Acceptance criteria
- [x] The income form (quick-add and edit) has **Add to December's budget**, off by default, shown when the
      transaction's month is planned.
- [x] On, saving the income raises that month's budget by its amount (in the budget's currency at the NBU rate of the
      income's day, I-042).
- [x] The raise stays tied to the income: editing its amount or date changes it, deleting the income takes it back off.
- [x] The Budget page says where the budget came from: "Month's budget 52 000 ₴ (50 000 ₴ + 2 000 ₴ added from
      income)" (built as the final prototype's hint on the slip's budget figure).
- [x] "Income so far" counts that income as any other.
- [x] Kept simple (owner): one switch; when the family's month is planned too, a small *Mine / Family* choice under it.

## Answers (owner, 2026-12-12: agreed to the proposals; 2: "ok, but make it simple")
| # | Question | Answer |
|---|---|---|
| 1 | Tied to the income (undone when it is edited or deleted), or a one-off raise you then manage by hand? | Tied to the income |
| 2 | In a family with a family plan: add to my month's budget, the family's, or a choice? | A choice, kept simple: one switch; only when the family's month is planned too, a small *Mine / Family* under it, *Mine* first |
| 3 | Turned on by itself for some categories (Gifts, Side income)? | No, off every time; the person decides |
| 4 | A month not planned yet | The option isn't shown |

## Tasks
- [x] Owner answers the questions (2026-12-12).
- [x] Owner approves the description (with the final prototype, 2026-12-13).
- [x] References; 3 prototype stories in `frontend/src/prototypes/I-049-income-adds-to-budget/` (2026-12-13).
- [x] Final prototype: variant 1's form, variant 3's Budget page, its sum simpler, "?" for the mouse (2026-12-13).
- [x] Owner approves the final prototype (2026-12-13).
- [x] Backend: the raise tied to the transaction, the month's budget with it; migration (2026-12-13).
- [x] Frontend: the form's option, the Budget page's line (2026-12-13).
- [x] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules (2026-12-13).

## Design

### References (2026-12-13)
| Reference | What we take |
|---|---|
| [YNAB, add transaction (inflow)](https://mobbin.com/screens/2f051a43-5a6f-45ae-9fc8-cb1382536aa2) | Where income goes is decided in the form, as it is saved ("Ready to Assign"), not later on the budget |
| [YNAB, plan](https://mobbin.com/screens/242acb5c-790e-478d-96c6-664d65653b88) | The money to plan is the sum of what came in, said in one place at the top |
| [Monarch, transaction](https://mobbin.com/screens/2cc1fbdf-66b7-479d-9db3-3bd4eefe3dae) | One quiet on/off row with its consequence, at the form's end (variant 2) |
| [Buddy, plan](https://mobbin.com/screens/78cebd3c-0057-4ffd-8de6-ec9f8534515e) | The total with a small line under it that says what it is made of (variants 1 and 2) |
| [Cleo, budget](https://mobbin.com/screens/207509eb-1252-49bc-bff4-4524dfc83da3) | The budget's figure quiet next to the big number, dotted rows for its parts (variant 3's sum) |
| [Rocket Money, manage budget](https://mobbin.com/screens/eaecfc68-9885-4209-8da4-b5d357e1a039) | Earnings as a row of its own with its history under it (variant 3's list of incomes added) |

### Design round (2026-12-13)
One story a variant, on the real app as Olena: December planned at 50 000 ₴, her mum's gift of 2 000 ₴ (Gifts, the
10th) already added, so the budget is 52 000 ₴. *Add transaction* (the phone's +, then *Add income*) opens the form;
saving an income with the option on raises the budget, and the Budget page says where it came from. A row on
Transactions (or, in variant 3, on the budget's sum) opens the gift's form: changing it changes the raise, deleting it
takes it off. An income on *Mono dollars* counts at the NBU rate. The *In a family* control adds Andriy and the
family's December, planned at 60 000 ₴: *Mine / Family* shows under the option, and the lens's *Family* shows the
family's month. The option is off on every new income and hidden for a month not planned (next month).

| Variant | Thesis | Story |
|---|---|---|
| 1. Under the amount | A check box right under the amount, where an expense says what's left: "December's budget 52 000 ₴ → 53 500 ₴" once on. The slip says the sum under its figures in the description's words, "December's budget 52 000 ₴ (50 000 ₴ + 2 000 ₴ added from income)" | [Variant 1](http://localhost:6006/?path=/story/prototypes-i-049-income-adds-to-budget--variant-1&nav=false&panel=false&globals=viewport.value:!undefined) |
| 2. The last line | The decision taken just before Save: the form's last line after a dashed rule, "Add 1 500 ₴ to December's budget", with what it makes and that the budget follows the income. The slip's income line says it, since the budget is what you expect to earn: "Income so far: 47 000 ₴ of 52 000 ₴. 2 000 ₴ of it added to the 50 000 ₴ you planned." | [Variant 2](http://localhost:6006/?path=/story/prototypes-i-049-income-adds-to-budget--variant-2&nav=false&panel=false&globals=viewport.value:!undefined) |
| 3. The budget as a receipt | A pill by the categories, *Add to the budget*, and once on the budget's sum as a small receipt in the form (you planned, added before, this income, the budget). On the slip the budget's figure in "Left of 52 000 ₴" is dotted and opens how it is made, each income added a row that opens its form | [Variant 3](http://localhost:6006/?path=/story/prototypes-i-049-income-adds-to-budget--variant-3&nav=false&panel=false&globals=viewport.value:!undefined) |

Nothing new in the design system: the themed check box, the pill switch (*Mine / Family*), the category pills and the
I-051 key's dotted hint.

### Final prototype (2026-12-13, approved 2026-12-13)
The owner's choice: "I like the variant 3 for budget page and variant 1 for transaction pop-up; simplify the budget
receipt and use "?" for mouse". The final prototype (its stories deleted once built; the real stories below show it):

- **The income form** (adding and changing; variant 1): right under the amount a check box *Add to December's budget*,
  off on every new income, on when the income changed was added. The amounts in brackets beside its label (owner,
  2026-12-13: "just put the amount in the brackets"): "Add to December's budget (52 000 ₴ → 53 500 ₴)", the budget now
  in grey and with this income in the income green ("(52 000 ₴)" while the amount is empty), on or off; the brackets
  wrap as one piece, under the label on a phone. An income in another currency adds, once on, a line "≈ 2 277 ₴ at the
  NBU rate of 13 December" under it. When the family's month is planned too, *Mine / Family* (the pill switch, *Mine*
  first) under the check box; *Family* makes the brackets the family's budget's ("(60 000 ₴ → 61 500 ₴)"). Not shown
  for a month not planned.
- **The Budget page** (variant 3, simpler): the slip's "Left of 52 000 ₴" has the budget's figure underlined with dots,
  as the I-051 key's items. Its hint opens on hover (the "?" pointer), on keyboard focus and on a tap, in the page's own
  colours: *Planned* 50 000 ₴, a row per income added ("Gifts, From mom" + 2 000 ₴ in green), and *Budget* 52 000 ₴
  under a dashed rule. Nothing more (no title, dates, links or note). A screen reader hears "50 000 ₴ planned + 2 000 ₴
  From mom = 52 000 ₴". Without an income added the figure is plain, as today. The family's month alike.

#### Tried and turned down: Planned and Income big (2026-12-13)
The owner asked to see it as a separate prototype ("What if we make Planned as a big number, and also Income?"): the
slip with four big figures two by two (*Left* and *Spent*, then *Planned* with the hint and *Income so far* with "… to
come" under it), "Left of …" as "Left" and no income line under the bar. Turned down on seeing it ("this looks awful");
its story was taken out. The slip stays as above.

## Implementation (2026-12-13)
- **Data** ([ADR 0042](../../../decisions/0042-income-added-to-the-budget.md)): `transactions.added_to` (`Mine` /
  `Family`, incomes only; migration `AddIncomeToBudget`). Saving keeps it only when the month is planned on that side.
  No amount is stored: each read of the month adds its incomes to the total, in the total's currency at the NBU rate of
  the income's day, rounded to whole units (`BudgetBuilder.AddedIn`), and lists them in `MonthBudget.added`. Deleting a
  month's plan clears its incomes' flags. The family's month counts its members' *Family* incomes while they are in it;
  another member's kept income (Hidden account, private category) is listed as "Andriy's income".
- **Form**: `ToBudget.tsx` (the check box with the amounts in brackets, *Mine / Family*, the NBU rate line) in
  `TransactionDialog`, with `useBudgetsToAdd` (`toBudgetData.ts`) reading the person's and the family's month.
- **Slip**: `BudgetMade.tsx`, the budget figure's hint, in `BudgetSlip`; the budget's editor shows and saves what was
  planned (the total less the incomes added).
- **Stories**: *Budget page › Income added* (phone) and *… desktop*; *Transactions › Income to budget phone* and
  *… desktop* (the form, the box turned on).
  - [Income added](http://localhost:6006/?path=/story/budget-budget-page--income-added&nav=false&panel=false&globals=viewport.value:!undefined)
  - [Income added, desktop](http://localhost:6006/?path=/story/budget-budget-page--income-added-desktop&nav=false&panel=false&globals=viewport.value:!undefined)
  - [Income to budget, phone](http://localhost:6006/?path=/story/transactions-transactions-page-and-quick-add--income-to-budget-phone&nav=false&panel=false&globals=viewport.value:!undefined)
  - [Income to budget, desktop](http://localhost:6006/?path=/story/transactions-transactions-page-and-quick-add--income-to-budget-desktop&nav=false&panel=false&globals=viewport.value:!undefined)
- **Tests**: backend (Domain, validator, `BudgetBuilder`, `FamilyBudgetBuilder`); Vitest `ToBudget.test.tsx`,
  `BudgetPage.test.tsx`, `FamilyBudget.test.tsx`, `TransactionsPage.test.tsx`; E2E `budget.spec.ts` (added, changed,
  deleted).

## Notes
- Owner's point of 2026-12-12 (second list, point 1), planned on `plan/budget-layout-jars-taxes`.
