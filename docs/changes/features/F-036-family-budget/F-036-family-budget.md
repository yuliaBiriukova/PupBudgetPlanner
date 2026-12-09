# F-036 · Family budget

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Done |
| Branch | `feature/F-036-family-budget` (planned on `plan/family-categories-budget-jars`) |
| Design | 🎨 3 prototype stories required (Me / Family on the Budget page, planning the family's month, "left" in the quick-add form for a Family category) |
| Approved | 2026-12-09 (final prototype: "F-036 prototype is approved, build it") |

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
- [x] The Budget page switches between Me and Family; the Family view plans the family's total, groups and Family
      categories and shows what was spent by everyone and what's left.
- [x] Any member can plan and change the family's month; a new month is prefilled from the last.
- [x] A Family category can have a budget in the family's plan and in a person's own; the family's counts everyone's
      expenses, the person's only theirs.
- [x] The quick-add form and Transactions show the "left" of each plan the category is in (point 7). Transactions
      shows the plan of the lens: the person's own in Me, the family's in Family.
- [x] Amounts are in the family currency; Hidden accounts' expenses are left out. The family currency is the family
      owner's report currency: a picker wasn't in the approved prototype, so it isn't built (Q-019).
- [x] People without a family see no change.

## Tasks
- [x] Answers to Q-017 (owner, 2026-12-05).
- [x] References and 3 prototype stories (round 1 built 2026-12-09) (`frontend/src/prototypes/F-036-family-budget/`); final prototype approved
      by the owner (I-003). The prototype stories are deleted; the Budget page's Family stories replace them.
- [x] Data: a family's budget month (owned by the family), its group and category budgets kept by category links;
      departures, so a member's expenses count until the day they left. Migration `AddFamilyBudgets`.
- [x] API: `api/budget/family` (read, start, total, groups, categories); "left" for the quick-add form from both plans.
- [x] UI: Me / Family on the Budget page (the lens), the family's planning, "left" in the quick-add form and on
      Transactions; the reminder (banner and push).
- [x] Storybook stories; [ADR 0040](../../../decisions/0040-family-budget-planned-by-links.md) (where a category is planned).

## Design
Owner, 2026-12-09: "start next feature, I approve": the description is approved; building waits for an approved
final prototype (I-003).

### References (Mobbin, open without sign-in)
- [Copilot, categories](https://mobbin.com/screens/8fcfa6a7-f247-4a53-ab29-bab4255199bd): spent and budget as aligned
  columns with a bar between them, read like a sheet (variant 3's two plans on one row).
- [Lloyds, net worth settings](https://mobbin.com/screens/19cb322f-ca62-4098-9833-2dbb336dcda1): a two-way switch at the
  top of the page (variant 2's Mine / The family's on the page itself).
- [Venmo, split](https://mobbin.com/screens/e7070ef5-de95-433b-8b33-d26e49471b20): each person's row with their part
  (who spent what in a family line).
- [Monzo, personal or joint](https://mobbin.com/screens/18c3f143-b541-4176-9ef5-f2ec138ff965): personal and joint as one
  choice of whose money (variant 1 follows the app's lens).

### Brief
- Who and when: the Kyiv couple; on the 1st one of them plans the family's month on the desktop; daily, each adds an
  expense on the phone and wants to see what's left of the family's Groceries and of their own.
- The one job: what's left of the family's plan, whoever spent it; first the month's left, then the tightest lines.
- The subject's world: the shared envelope of hryvnias on the kitchen shelf, the household ledger both write in.
- Feeling: "we're in it together, and I still see my part".

### Variants (round 1, 2026-12-09)
1. **"Follow the lens"**: the app's Whose money lens switches the Budget page; Family is the family's plan, each line's
   bar split by who spent it (shades of the text colour, initials); the quick-add form shows two lines, yours and the
   family's, each with its bar.
2. **"Switch on the page"**: Mine / The family's on the Budget page itself, the lens left alone (a plan isn't whose
   money); a category in both plans shows "your part" under the family's line; the quick-add form one line with both
   figures.
3. **"Two runs on one page"** (the risk, like F-035's approved "Two runs"): no switch; the family's month first, then
   "Only yours" after a dashed rule; a category in both plans has two bars, the family's thick and yours thin under it.

Build plan: `frontend/src/prototypes/F-036-family-budget/` with copies of the Budget page, the app shell and the
quick-add form (its `AmountLeft` replaced), the shell's lens on F-024's fake API (`familyViewsRoutes`), and family data
where Olena and Andriy share Rent, Bills, Groceries and Eating out, with Groceries in both plans.

Prototype stories (`frontend/src/prototypes/F-036-family-budget/`, the real app as Olena in a family with Andriy; the
quick-add form: Add transaction, Expense, Groceries is picked, type an amount):
- [Variant 1: Follow the lens](http://localhost:6006/?path=/story/prototypes-f-036-family-budget--variant-1&nav=false&panel=false&globals=viewport.value:!undefined)
- [Variant 2: Switch on the page](http://localhost:6006/?path=/story/prototypes-f-036-family-budget--variant-2&nav=false&panel=false&globals=viewport.value:!undefined)
- [Variant 3: Two runs on one page](http://localhost:6006/?path=/story/prototypes-f-036-family-budget--variant-3&nav=false&panel=false&globals=viewport.value:!undefined)

Chosen variant: **variant 1 "Follow the lens"**, without changes (owner, 2026-12-09).

### Final prototype (2026-12-09, approved)
[Final prototype](http://localhost:6006/?path=/story/prototypes-f-036-family-budget--final&nav=false&panel=false&globals=viewport.value:!undefined)

- The Budget page follows the app's Whose money lens (F-024): **Me** is the person's own plan as today; **Family** is the
  family's plan. Without a family nothing changes.
- In Family a band over the page says "The family's plan. Anyone in the family can change it.", and when a member keeps
  some money Hidden, "Some of <name>'s money is private and isn't counted.", with Back to mine.
- The family's plan looks like a personal one: the dark slip (‹ month ›, Change total, left and spent), the groups as
  cards with their planned Family categories, + to add one, each line opening its dialog; *Where the … goes* in the
  left column on the desktop, after the groups on the phone.
- Every bar is split by who spent it: you in the text colour, the other member in a lighter shade (red shades when
  over), and under "… of …" the amounts with the same shades ("You 2 140 ₴  Andriy 7 720 ₴"; on the phone under it on
  every line). A **Who spent it** panel sums the month by person (first in the left column, after the groups on the
  phone).
- The quick-add form, for a Family category in both plans, shows two lines with a bar each: "Groceries, yours: 860 ₴
  left" and "Groceries for the family: 4 140 ₴ left", each with "…, … after this one" once an amount is typed. A
  category in only one plan shows that one's line as today (the family's: "… for the family").

Final prototype approved: **2026-12-09** (owner: "F-036 prototype is approved, build it").

### Built (2026-12-09)
Stories (Budget / Budget page, the real page as Olena in a family with Andriy):
- [Family](http://localhost:6006/?path=/story/budget-budget-page--family&nav=false&panel=false&globals=viewport.value:!undefined) ·
  [Family, desktop](http://localhost:6006/?path=/story/budget-budget-page--family-desktop&nav=false&panel=false&globals=viewport.value:!undefined) ·
  [Family, private money](http://localhost:6006/?path=/story/budget-budget-page--family-private-money&nav=false&panel=false&globals=viewport.value:!undefined) ·
  [Family, not planned](http://localhost:6006/?path=/story/budget-budget-page--family-not-planned&nav=false&panel=false&globals=viewport.value:!undefined) ·
  [Family, loading](http://localhost:6006/?path=/story/budget-budget-page--family-loading&nav=false&panel=false&globals=viewport.value:!undefined)

Where it differs from the prototype or Q-017:
- **Family currency**: the family owner's report currency, with no picker (Q-017 point 2 said the owner picks one;
  the approved prototype had no picker). Asked as Q-019.
- The family's plan has no Delete the month and no jars (jars are F-037); its Transactions budget box and the reminder
  banner follow the lens, as the page does.

## Tests
- Unit (backend): spent by everyone in Family categories, a category in both plans (everyone's vs. the person's own),
  Hidden accounts left out, other currencies converted, joining
  / leaving mid-month, prefill.
- Unit (frontend): Me / Family switch, "left" in the quick-add form for Family and Mine categories.
- E2E (Playwright): two members; one plans Food for the family, the other adds a Food expense, both see what's left
  (`e2e/family-budget.spec.ts`).
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- I-037 (2026-12-09): a group without a budget of its own counts only its planned categories' spending, the rest
  shown apart (`BudgetBuilder`); the family's groups follow the same rule.
- **After F-035** (it plans Family categories).
- Family jars (F-037) can be planned in the family's month once both are built.
