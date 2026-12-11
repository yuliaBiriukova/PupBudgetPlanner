# I-042 · The month's budget in its own currency, kept with the plan

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | High (wrong money data: a report currency change rewrites every plan) |
| Status | Done |
| Branch | `improvement/I-042-month-budget-currency` |
| Design | no prototype round (owner, 2026-12-11), as I-041: a currency beside the total's and a group's amount, the slip's "≈ … ₴"; screenshots sent to the owner before the PR |
| Approved | 2026-12-11 — the description (owner: "Approved, build it") |

## Goal

"I get my salary in dollars but spend hryvnias" (owner, 2026-12-11). The month's total can be planned in another
currency than the report currency, as a category's budget can since I-041.

It also fixes a gap found in the budget flow review (2026-12-11): a month's plan keeps its amounts but not their
currency (`BudgetMonth` and the family's month have no currency field). The total, the groups and the categories
without a currency of their own are read in whatever the report currency is **today**, so changing it in Settings
(UAH → USD) turns a 30 000 ₴ plan into $30 000, past months included, with no warning. The family's plan follows the
family owner's report currency the same way.

## Acceptance criteria
- [x] The month's total dialog has a currency beside the amount, the report currency by default; any currency the NBU
      has a rate for can be picked.
- [x] A group's own budget gets a currency beside its amount too, the report currency by default, as a category's.
- [x] Changing the month's currency **doesn't** change the default for groups and categories: a new one still starts
      in the report currency (owner, 2026-12-11).
- [x] The total keeps its amount in its currency ($2 000). The slip shows it with the report currency at today's NBU
      rate ("$2 000 ≈ 82 700 ₴"); spending counts against it converted at the NBU rate of each expense's day.
- [x] The rule "the groups and jars fit within the total" compares them in the total's currency at today's rate,
      refused only for what a change makes worse (as I-041).
- [x] The month's saved money (F-034), the Transactions box and the quick-add line ("This month: … left") are in the
      **report currency**, the total counted at today's NBU rate (owner, 2026-12-11).
- [x] Every amount of a plan is kept with its currency. Changing the report currency in Settings changes no plan's
      amounts, in past or future months.
- [x] *Start from last month* copies the total's and the groups' currencies.
- [x] Works in a person's own plan and in the family's plan.

## Answers (owner, 2026-12-11)
| # | Question | Answer |
|---|---|---|
| 1 | Does a group's own budget get a currency picker too? | Yes, like a category's, the report currency by default |
| 2 | The month's saved money with a total in dollars: in which currency? | The report currency |
| 3 | The Transactions box and the quick-add line with a total in dollars | The report currency |
| 4 | A prototype round? | No, as I-041 |
| 5 | Plans made before this change | No special case: there are none to keep (the owner has no budgets yet). The migration gives every existing plan the person's report currency (the family owner's for a family's plan) and the rules apply to them as to new ones |

## Tasks
- [x] Owner approves the description.
- [x] Backend: the plan's currencies kept (migration filling the report currency), the total's and a group's currency,
      rules at today's rate, Start copies them; family month too; ADR update (0037 / 0040).
- [x] Frontend: the currency beside the total's and a group's amount, the slip's "≈ … ₴", the box and the quick-add line
      in the report currency.
- [x] Tests (below); docs: PRODUCT.md business rules, ARCHITECTURE.md.

## Decided while building
- **Every line stores its currency**, not only the ones in another currency: `budget_months.total_currency`,
  `group_budgets.currency`, `category_budgets.currency` (now required; I-041's "none: the month's" is gone) and the
  family's tables the same. The API still takes no currency as the report currency (the family's for its plan).
- **The rules count in the report currency** of the day, every line at today's NBU rate. All NBU rates go through the
  hryvnia, so this gives the same answer as comparing in the total's currency; a refusal of a level kept in another
  currency is said in it ("… more than the month's $1 000"), on the page and in the API's text.
- **A group's own budget in dollars** counts all its categories' spending in dollars, each at the NBU rate of its day,
  as the total does; its categories keep their own currencies.
- **The slip** (owner's review of the PR): what's left of a dollar total big in the report currency (the total at
  today's rate − what was spent) with "≈ $…" beside it (under it on a slip 560 px wide or less), what's left in dollars, and *Spent* in the report currency.
- **The family's month**: who spent what on a group or category kept in another currency is split in it too;
  *Who spent it* for the month stays in the report currency, as *Spent*.
- **Where the total goes** (the desktop's split bar) and the Jars card's room stay in the report currency.

## Tests
- Unit: builder and rules with a dollar total and a dollar group; a report currency change leaves a plan's amounts as
  they were. Backend: `BudgetMonthTests`, `BudgetBuilderTests`, `FamilyBudgetBuilderTests`, `BudgetControllerTests`;
  frontend: `budget.test.ts`, `BudgetPage.test.tsx`, `FamilyBudget.test.tsx`.
- E2E (Playwright): plan the month in dollars, add hryvnia expenses, change the report currency, the plan still reads
  the same (`budget.spec.ts`).
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the total's and a group's dialog, the slip.
  Story: *Budget/Budget page / Salary in dollars* (phone, desktop).

## Notes
- From the budget flow review (2026-12-11), finding 1, and the owner's answer to it.
- Builds on I-041 (category budgets in another currency). Built first: I-044 and B-032 rely on the total.
