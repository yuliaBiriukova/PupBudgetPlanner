# F-036 · Family budget

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-036-family-budget` (planned on `plan/family-categories-budget-jars`) |
| Design | 🎨 3 prototype stories required (Me / Family on the Budget page, planning the family's month, "left" in the quick-add form for a Family category) |
| Approved | — |

## Goal
The family plans its month together: "Food 8,000" for the whole family, and everyone sees what's left whoever spent
it. Asked by the owner on 2026-12-03; F-033 kept budgets personal "for now, a family budget later if needed".

## Today
Each person plans their own month (F-033): a total, groups and categories, "left" on the Budget page, in the quick-add
form and on Transactions, a reminder on the 1st. The family views (F-024) show the family's money but no plan.

## Agreed (Claude's proposal of 2026-12-03, accepted by the owner 2026-12-05, Q-017)
- The Budget page gets **Me / Family**, as Reports and Transactions have.
- **The family's plan** has a total, groups and categories like a personal one, made of **Family categories**
  (F-035). Its *Spent* is every member's expenses in them; it is prefilled from last month, as F-033's is.
- **A Family category can be in both plans** (owner, 2026-12-05): the family's plan counts everyone's expenses in it,
  a person's own plan counts only theirs ("Food: the family 8,000, my part 3,000"). So one expense can count in both
  budgets: the family's and the person's own.
- The person's own plan keeps their Mine categories, any Family ones they want their own limit on, and their jars
  (F-034).

### Q-017 (owner accepted Claude's proposals, 2026-12-05)

| # | Question | Answer |
|---|----------|----------|
| 1 | Who plans the family's month | Anyone in the family; the reminder on the 1st goes to everyone, and whoever plans first plans it for all |
| 2 | Its currency (members can have different report currencies) | A family currency the owner picks, by default the owner's report currency; expenses converted at the NBU rate of their day (business rule 1) |
| 3 | Expenses from a **Hidden** account (F-030) | Not counted: Hidden means that money never reaches the others; the page says some money is private, as the family views do |
| 4 | A member who shares only totals (F-030) | Counted: the others already see their totals by category |
| 5 | One category planned in both places (a person wants their own limit on a Family category) | ~~Not allowed~~ **Allowed** (owner, 2026-12-05): the family's plan counts everyone's expenses, the person's own counts only theirs |
| 6 | Someone joins or leaves mid-month | Their expenses count from the day they joined / until the day they left |
| 7 | What the quick-add form and Transactions show for a category in both plans | Both: "Food · 1,200 of yours left · 3,400 of the family's"; with only one plan, that one's "left" |
| 8 | Does a personal budget on a Family category have to fit within the family's one? | No check: the two are planned apart (a person's part may even be bigger, e.g. they buy most of the food) |

## Acceptance criteria
- [ ] The Budget page switches between Me and Family; the Family view plans the family's total, groups and Family
      categories and shows what was spent by everyone and what's left.
- [ ] Any member can plan and change the family's month; a new month is prefilled from the last.
- [ ] A Family category can have a budget in the family's plan and in a person's own; the family's counts everyone's
      expenses, the person's only theirs.
- [ ] The quick-add form and Transactions show the "left" of each plan the category is in (point 7).
- [ ] Amounts are in the family currency; Hidden accounts' expenses are left out.
- [ ] People without a family see no change.

## Tasks
- [x] Answers to Q-017 (owner, 2026-12-05).
- [ ] References and 3 prototype stories (`frontend/src/prototypes/F-036-family-budget/`); final prototype approved
      by the owner (I-003).
- [ ] Data: a family's budget month (owned by the family), its group and category budgets; the family currency.
- [ ] API: plan, read and prefill the family's month; "left" for the quick-add form from both plans.
- [ ] UI: Me / Family on the Budget page, the family's planning, "left" in the quick-add form and on Transactions; the
      reminder.
- [ ] Storybook stories; ADR (where a category is planned).

## Design
References: — · Prototype stories: — · Chosen variant: — · Final prototype approved: —

## Tests
- Unit (backend): spent by everyone in Family categories, a category in both plans (everyone's vs. the person's own),
  Hidden accounts left out, other currencies converted, joining
  / leaving mid-month, prefill.
- Unit (frontend): Me / Family switch, "left" in the quick-add form for Family and Mine categories.
- E2E (Playwright): two members; one plans Food for the family, the other adds a Food expense, both see what's left.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- I-037 (2026-12-09): a group without a budget of its own counts only its planned categories' spending, the rest
  shown apart (`BudgetBuilder`); the family's groups follow the same rule.
- **After F-035** (it plans Family categories).
- Family jars (F-037) can be planned in the family's month once both are built.
