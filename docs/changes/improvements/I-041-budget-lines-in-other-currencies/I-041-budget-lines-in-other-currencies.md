# I-041 · A category's budget in another currency

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium (owner confirmed 2026-12-10) |
| Status | Done |
| Branch | `improvement/I-041-budget-lines-in-other-currencies` |
| Design | no prototype round (owner, 2026-12-10), as I-039: the dialog gets a currency next to the amount, rows show "$1 000 ≈ 41 350 ₴"; screenshots sent to the owner before the PR |
| Approved | 2026-12-10 ("Approved, build it": the description and Claude's proposals to questions 1–6) |

## Goal

"We pay rent in dollars, so we plan it in dollars" (owner, 2026-12-09, after F-036's Q-019). Today every line of a
month's plan is in one currency: a person's report currency, and the family's plan in the family owner's report
currency (F-036). A rent of $1 000 has to be planned as a hryvnia amount that drifts with the rate.

In the **New budget in …** dialog (and a line's own dialog) the amount gets a currency: by default the person's report
currency (the plan's), and it can be changed, e.g. to dollars. The line keeps its amount in that currency, as a dollar
jar's plan does since I-039. This also answers Q-019: the family's plan stays in the owner's report currency and gets
no picker of its own; a line that needs another currency gets one.

## Acceptance criteria
- [x] The category's budget dialog has a currency beside the amount, the plan's currency by default; any currency the
      NBU has a rate for can be picked.
- [x] The line keeps its amount in that currency ($1 000). Its row shows the amount and what's left in it, with the
      plan's currency at today's NBU rate ("$1 000 ≈ 41 350 ₴").
- [x] What was spent counts in the line's currency: an expense in dollars as it is, one in hryvnias converted at the
      NBU rate of its day (business rule 1).
- [x] The group's and the total's rules count the line in the plan's currency at today's NBU rate, refused only for
      what a change makes worse, as I-039 does for jars (so the dollar rising never blocks other lines).
- [x] The quick-add form and the Transactions box show the line's left in its currency ("Rent for the family: $350
      left, $230 after this" for a 5 000 ₴ expense).
- [x] Works in a person's own plan and in the family's plan (F-036). *Start from last month* copies the currency.
- [x] Lines in the plan's currency work as now.

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Priority? | Medium: hryvnia amounts work meanwhile, they just drift with the rate **Owner agreed, 2026-12-10** |
| 2 | Only a category's budget, or a group's and the month's total too? | **Only a category's** (rent, a dollar subscription). A group or the total sums many lines; in another currency its rules and bars get hard to read **Owner agreed, 2026-12-10** |
| 3 | Both plans, the person's own and the family's? | **Both**: it is the same dialog **Owner agreed, 2026-12-10** |
| 4 | "Defaults to user's default currency": the plan's currency, i.e. the report currency? In the family's plan the owner's report currency (F-036), or the person's own? | **The plan's currency** in both: yours in your plan, the family's (the owner's report currency) in the family's. With one currency per plan its sums stay one currency **Owner agreed, 2026-12-10** |
| 5 | Should Q-019 (a picker for the family plan's own currency) be closed by this? | **Yes**: no picker for the whole plan; per line instead **Owner agreed, 2026-12-10** |
| 6 | Prototype round? | **No**, as I-039: the dialog and rows keep their look; screenshots of the built screens sent before the PR. A 🎨 round if you want to see variants of the currency control first **Owner agreed, 2026-12-10** |

## Tasks
- [x] Owner answers the questions and approves the change; date recorded above.
- [x] Backend: a category line's currency in `budget_months` and `family_budget_months` (migration); `BudgetBuilder`
      counts its spending in it and converts it for the group's and total's rules; ADR 0037 / 0040 updated.
- [x] Frontend: the currency beside the amount in the category dialog; rows, the quick-add form and the Transactions
      box show the line's currency with the "≈" figure.
- [x] Unit tests (backend and frontend); E2E: plan Rent in dollars, add a hryvnia expense, see what's left in dollars.
- [x] Screenshots of the Budget page and the dialog at 375 and 1440 px, light and dark, sent to the owner.

## Decided while building
1. **A currency without an NBU rate today** can't be picked for a budget: the dialog says so under the amount and Save
   stays blocked; the API refuses it too (409). A budget already kept in one counts as nothing in the group's and the
   total's rules until the rate comes, as a dollar jar does (I-039).
2. **The dialog's "≈ … at today's NBU rate"** uses the day's rates the app keeps (the same as the quick-add form's
   exchange); the page's rows and rules use the rates the month comes with.
3. **The month's currency is sent as no currency**: picking hryvnias again for Rent stores it in the month's currency.
4. **The quick-add form converts the typed amount** from the account's currency into the budget's at today's NBU rate
   (a 4 000 ₴ expense against Rent in dollars). Before, it added the typed number as it was, also from a dollar account
   to a hryvnia budget; that is converted now too.
5. **In the family's plan** a category in dollars has its split by member in dollars; its group and the month stay in
   the family's currency.
6. **The currency field beside the amount is narrow** and shows only the code ("USD"); its list opens 300 px wide under
   the field's right edge on the desktop, as the Reports page's pill does (owner's review of PR #129: the list had
   been squeezed to the field), and as the full sheet on the phone.

## Built (2026-12-10)
Stories (Budget / Budget page): [Rent in dollars](http://localhost:6006/?path=/story/budget-budget-page--rent-in-dollars&nav=false&panel=false&globals=viewport.value:!undefined) ·
[Rent in dollars, desktop](http://localhost:6006/?path=/story/budget-budget-page--rent-in-dollars-desktop&nav=false&panel=false&globals=viewport.value:!undefined) (tap Rent, or + in a group, for the dialog).

## Notes
- Built after F-036 (it changes the family's plan too).
- I-039 kept a dollar jar's plan line in the jar's currency with the same "≈" figure and rule; this follows it.
