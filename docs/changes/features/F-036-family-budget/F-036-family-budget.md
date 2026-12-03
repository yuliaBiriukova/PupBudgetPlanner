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

## Proposal (Claude, 2026-12-03, Q-017)
- The Budget page gets **Me / Family**, as Reports and Transactions have.
- **The family's plan** has a total, groups and categories like a personal one, made of **Family categories**
  (F-035). Its *Spent* is every member's expenses in them; it is prefilled from last month, as F-033's is.
- **Each category is planned in one place:** Family categories in the family's plan, Mine ones in the person's own.
  An expense never counts in two budgets, and the quick-add form shows one "left": the family's for a Family
  category.
- The person's own plan keeps their Mine categories (and their jars, F-034).

### Open points (Q-017)

| # | Question | Proposal |
|---|----------|----------|
| 1 | Who plans the family's month | Anyone in the family; the reminder on the 1st goes to everyone, and whoever plans first plans it for all |
| 2 | Its currency (members can have different report currencies) | A family currency the owner picks, by default the owner's report currency; expenses converted at the NBU rate of their day (business rule 1) |
| 3 | Expenses from a **Hidden** account (F-030) | Not counted: Hidden means that money never reaches the others; the page says some money is private, as the family views do |
| 4 | A member who shares only totals (F-030) | Counted: the others already see their totals by category |
| 5 | One category planned in both places (a person wants their own limit on a Family category) | Not allowed; "Make it mine" (F-035) moves it to the person's plan |
| 6 | Someone joins or leaves mid-month | Their expenses count from the day they joined / until the day they left |

## Acceptance criteria
- [ ] The Budget page switches between Me and Family; the Family view plans the family's total, groups and Family
      categories and shows what was spent by everyone and what's left.
- [ ] Any member can plan and change the family's month; a new month is prefilled from the last.
- [ ] The quick-add form and Transactions show the family's "left" for a Family category, the person's own for a
      Mine one.
- [ ] Amounts are in the family currency; Hidden accounts' expenses are left out.
- [ ] People without a family see no change.

## Tasks
- [ ] Answers to Q-017.
- [ ] References and 3 prototype stories (`frontend/src/prototypes/F-036-family-budget/`); final prototype approved
      by the owner (I-003).
- [ ] Data: a family's budget month (owned by the family), its group and category budgets; the family currency.
- [ ] API: plan, read and prefill the family's month; "left" for the quick-add form by where the category is planned.
- [ ] UI: Me / Family on the Budget page, the family's planning, "left" in the quick-add form and on Transactions; the
      reminder.
- [ ] Storybook stories; ADR (where a category is planned).

## Design
References: — · Prototype stories: — · Chosen variant: — · Final prototype approved: —

## Tests
- Unit (backend): spent by everyone in Family categories, Hidden accounts left out, other currencies converted, joining
  / leaving mid-month, prefill.
- Unit (frontend): Me / Family switch, "left" in the quick-add form for Family and Mine categories.
- E2E (Playwright): two members; one plans Food for the family, the other adds a Food expense, both see what's left.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- **After F-035** (it plans Family categories).
- Family jars (F-037) can be planned in the family's month once both are built.
