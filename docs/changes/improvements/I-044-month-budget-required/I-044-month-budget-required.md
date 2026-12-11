# I-044 · The month's budget is required: what you expect to earn

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-044-month-budget-required` |
| Design | 🎨 3 prototype stories required (starting a month with its budget, the slip's income line) |
| Approved | 2026-12-11 — the final prototype below (owner: "Approved, build it") |

## Goal

"The budget of the month is technically the income that I'll receive this month, maybe the month total budget should
be mandatory?" (owner, 2026-12-11). Today the total is optional and income never meets the plan: a person can plan to
spend more than they earn and learn it only afterwards, from "income − expenses" in the saved money card.

## Acceptance criteria
- [x] Every planned month has a total. *Start from last month* copies it; *Start empty* asks for it first, its field
      empty, no hint (owner: "all should be empty").
- [x] The total can be changed but not removed.
- [x] Its name says what it is: *Month’s budget*, with "What you expect to earn this month." under the field (the whole
      name in the label wrapped on a phone; the owner approved this in the final prototype).
- [x] Under it a quiet line: "Income so far: 32 000 of 45 000 ₴", in the report currency (I-042).
- [x] No special case for months planned before this change (owner: there are none).
- [x] Income above the budget doesn't change it: the line says so ("Income 48 000 ₴, 3 000 ₴ more than planned"), and
      the extra shows in saved money.
- [x] The family's plan too: its total is what the family expects to earn together.

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | Income above the planned budget: does the month's budget grow by itself? | No: the line shows it; the extra shows in saved money |
| 2 | *Start empty*: a hint for the budget? | No: all fields empty |
| 3 | Can the total be removed? | No, it is mandatory: it can only be changed |
| 4 | Its name | "Month's budget (what you expect to earn)"; the family's: what the family expects to earn together |

## Tasks
- [x] References, 3 prototype stories in `frontend/src/prototypes/I-044-month-budget-required/`; final prototype;
      approval.
- [x] Backend: a total required to start (or keep) a month, can't be removed; API and validation.
- [x] Frontend: the start flow asking for the budget, the dialog without *Remove*, the income line.
- [x] Tests (below); docs: PRODUCT.md, F-033's rules.

## Design
References (Mobbin, open without sign-in):
- [GoPay, Create monthly budget](https://mobbin.com/screens/4422dbff-20da-4dcd-a340-57ce294d5f2c): one step of its own, a
  single big amount for the month; taken for variant 2's sheet and variant 3's big figure.
- [Origin, monthly income − budget = savings](https://mobbin.com/screens/244be2a8-bbe6-44f8-9088-11fdc12e8800): income
  stated first, the rest worked out from it; taken for variant 3 (earn first).
- [YNAB, Edit plan](https://mobbin.com/screens/8b51bd26-80e2-44bb-843d-184f98915d29): "Enter your monthly income" on the
  plan itself, not in a wizard; taken for variant 1 (asked on the page).
- [Monarch, budget summary](https://mobbin.com/screens/b00a6ecc-5e8e-4d63-968e-279012067c1c): income as its own bar with
  "earned" against its budget; taken for variant 2's second bar.
- [Buddy, income step](https://mobbin.com/screens/56957b4d-87fc-43ba-ac5e-19015fd0b2f6): "an estimation, you can
  update it later"; taken for the line under the question.

Prototype stories: *Prototypes / I-044 Month’s budget required* in Storybook
(`frontend/src/prototypes/I-044-month-budget-required/`). This month isn't planned, last month is (50 000 ₴ expected,
52 000 ₴ came in); the story's *income* control sets this month's income so far (32 000 ₴).
- [Variant 1: Asked on the page](http://localhost:6006/?path=/story/prototypes-i-044-month-s-budget-required--variant-1&nav=false&panel=false&globals=viewport.value:!undefined): *Start empty* turns the empty state into "How much do you expect
  to earn in December?" with the field and *Start December* in place. On the slip a quiet line under the bar.
- [Variant 2: A sheet of its own](http://localhost:6006/?path=/story/prototypes-i-044-month-s-budget-required--variant-2&nav=false&panel=false&globals=viewport.value:!undefined): *Start empty* opens *Plan December* (a sheet on the phone) with the
  field. On the slip the income is a second, thin green bar under the spending's, with the line under it.
- [Variant 3: Earn first](http://localhost:6006/?path=/story/prototypes-i-044-month-s-budget-required--variant-3&nav=false&panel=false&globals=viewport.value:!undefined): the page asks what you expect to earn before anything else, big. *Start from
  November* keeps last month's budget with nothing typed, or its groups under the typed one; *Start empty* needs the
  figure. The slip leads with "Expect to earn" and "In so far" over a dashed rule.

In all three: *Start from November* copies its budget (the text says how much); the field is empty with no hint; *Change
budget* (was *Change total*) has no *Remove*; the field reads *Month’s budget* with "What you expect to earn this month."
under it (the whole name in the label wrapped on a phone and pushed the field out of line with *Currency*). Income above
the budget: "Income 52 000 ₴, 2 000 ₴ more than planned" (‹ to November).
Chosen variant: variant 2's sheet with variant 1's line (owner, 2026-12-11: "V2 sheet + V1 line").
- [Final prototype](http://localhost:6006/?path=/story/prototypes-i-044-month-s-budget-required--final&nav=false&panel=false&globals=viewport.value:!undefined): *Start from November* copies its budget (the text says how much); *Start empty* opens
  *Plan December* (a sheet on the phone): *Month’s budget* and its currency, empty, "What you expect to earn this
  month." under it, *Cancel* and *Start December*; without a figure, "Enter what you expect to earn this month." in red.
  The slip of a planned month: a quiet line under the bar, "Income so far: 32 000 ₴ of 45 000 ₴" (a past month
  "Income"), above the budget "Income 52 000 ₴, 2 000 ₴ more than planned" with the extra in the slip's green; no
  second bar. *Change budget* (was *Change total*) opens *December’s budget* with the same field and no *Remove*. The
  texts say budget, not total ("… of the budget isn’t in any group", "The budget can’t be smaller.").

Final prototype approved: 2026-12-11 ("Approved, build it").

## Tests
- Unit: start without a total refused; the income line.
- E2E (Playwright): start empty with a budget, add income, the line follows.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Built
- API: `POST /api/budget/start` (and `/family/start`) with `copyLast: false` takes the month's `total` (and its
  `currency`), required; with `copyLast: true` none (the copied month's). `PUT …/total` without an amount, or a
  group's, category's or jar's budget on a month not planned: 400 "Every planned month has its budget …". A month not
  planned says what *Start from* copies (`startFromTotal`, `startFromCurrency`). Overflows say "the month's budget".
- The total column stays nullable: no month was planned before this change without one (owner), and the rule lives
  in the services.
- Page: *Plan December* (`StartMonthDialog`), *Change budget* without *Remove*, the income line on the slip; texts
  say budget, not total. Stories *Plan month* and *Change budget* on the Budget page.

## Notes
- From the budget flow review (2026-12-11), finding 6, and the owner's answer to it.
- Built after I-042 (the total's currency); B-032 counts saved money against this total.
