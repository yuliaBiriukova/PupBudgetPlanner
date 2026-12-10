# I-037 · A group without a budget of its own counts only its planned categories

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium (owner confirmed 2026-12-09) |
| Status | Done |
| Branch | `improvement/I-037-group-budget-planned-only` |
| Design | no prototype round: one small line in the group's card (question 2), shown to the owner in screenshots of the built page before the PR |
| Approved | 2026-12-09 (owner: "Approved, build it") |

## Goal

On the Budget page a group without a budget of its own shows the sum of its categories' budgets as its budget, but
counts the spending of **all** its categories against it, planned or not (F-033: "a group's: spending in all its
categories, with or without a budget of their own"). So a group reads as overspent when no plan was broken.

The owner's example (2026-12-09): in the Car group only Car insurance is planned, 1 638 ₴, and exactly 1 638 ₴ was
spent on it ("0 ₴ left"). The group's card still says **"9 955 ₴ over its categories' budgets"**, with a full red
bar and "11 593 ₴ of 1 638 ₴", because the spending in Car's other categories (fuel, repairs …) is counted too.

More of the owner's examples, the same month: *Home expenses* (Rent 25 050 ₴ of 25 050 ₴, Bills 1 750 ₴ of 3 000 ₴)
reads "927 ₴ over", "28 977 ₴ of 28 050 ₴"; *Daily living* (Salon/Barber 2 050 ₴ of 2 500 ₴, 450 ₴ left) reads
"1 248 ₴ over", "3 748 ₴ of 2 500 ₴". After the change they read 1 250 ₴ left (26 800 ₴ of 28 050 ₴) and 450 ₴ left
(2 050 ₴ of 2 500 ₴).

The group's summary should compare like with like: when the group has no budget of its own, it counts only the
categories that are planned. When the group **has** a budget of its own (a total for the whole group), it keeps
counting every category in it, as now: that budget is meant for the whole group.

## Acceptance criteria
- [x] A group **without** a budget of its own: its spent, left / over and bar count only the spending in its
      categories that have a budget this month. The owner's example reads "1 638 ₴ of 1 638 ₴", "0 ₴ left", not over.
- [x] A group **with** a budget of its own: unchanged, all its categories' spending counts against it.
- [x] A group with no budget and no planned category is unchanged (it shows under "nothing planned" as now).
- [x] A group without a budget of its own that has spending in its unplanned categories shows it in one quiet line
      under its categories, e.g. "+ 9 955 ₴ in categories without a budget" (not red, not counted in the group's bar);
      no line when there is none. A group with its own budget doesn't need it (all its spending is in its bar).
- [x] The month is unchanged (owner, 2026-12-09): the month's slip, with or without a total of its own, shows and
      counts what it does now.
- [x] The jars' "left of the budgets" (F-034, `LeftOfBudgets`: the month's saved money that can go into a jar) is
      unchanged: it still counts all the groups' spending (owner, 2026-12-09, question 4).
- [x] The same rule wherever a group's left is shown from the budget (the quick-add form's "left", the Transactions
      page's budget summary), checked case by case.
- [x] Past months are shown by the same rule (nothing is stored, it is worked out when shown).

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Priority? | Medium: the page shows a false "over" in red, but no data is wrong. **Owner confirmed, 2026-12-09** |
| 2 | The spending in a group's unplanned categories disappears from the group's line. Show it somewhere? | A quiet line under the group's categories, e.g. "+ 9 955 ₴ in categories without a budget", only when there is some, so the money spent is still visible. **Owner agreed, 2026-12-09** |
| 3 | The same for the month: when there is **no** total for the month, does the slip count only planned spending too? | Check what the slip shows today without a total; follow the same rule if it compares against the sum of the budgets. **Owner disagreed, 2026-12-09: the month stays as it is** |
| 4 | The jars' saved money "left of the budgets" adds up what is left in each group. Count it from the groups' new figures (only planned spending) or, as now, from all spending? | As now, from all spending: money spent in an unplanned category is not saved, so it shouldn't be offered for a jar. With the new figures, the owner's month would offer 1 700 ₴ more (Home expenses 1 250 ₴, Daily living 450 ₴) that was in fact spent. **Owner agreed, 2026-12-09: it stays as it is** |

## Tasks
- [x] Owner answered the questions (2026-12-09).
- [x] Owner approves the change; date recorded above (2026-12-09).
- [x] Backend: `BudgetBuilder` (`backend/src/PupBudgetPlanner.Application/Budgets/BudgetBuilder.cs`) sums a group's
      `Spent` from all its categories (`group.Categories.Sum(…)`); for a group without its own budget sum only the
      categories with a budget. `LeftOfBudgets` keeps counting all spending (question 4). Check the quick-add "left"
      and the Transactions summary for the same sum.
- [x] Frontend: `frontend/src/features/budget/` reads the group's spent from the API; check nothing re-sums it, and
      the "over its categories' budgets" text; the quiet line for the unplanned spending (an i18n key, theme's
      dimmed text). The API gives the group's unplanned spending (or the page sums its unplanned categories).
- [x] Unit tests: a group with no budget, one planned and one unplanned category with spending (the owner's example);
      a group with its own budget unchanged; `LeftOfBudgets` unchanged for both; the month's spent unchanged. A page
      test for the quiet line, shown and not shown.
- [x] E2E: the owner's example on the Budget page (spending in an unplanned category doesn't turn the group red).
- [x] Screenshots of the Budget page at 375 and 1440 px, light and dark.
- [x] F-036 (family budget) uses the same rule for the family's groups: noted in its description file when built.

## Notes
- This changes a rule F-033 set on purpose ("a group's: spending in all its categories"); the owner's request
  (2026-12-09) replaces it for groups without a budget of their own.
- Built 2026-12-09. The API's group line gets `unbudgeted` (what its categories without a budget spent, when the group
  has no budget of its own but planned categories; 0 otherwise); its `spent` is what its bar counts. `LeftOfBudgets`
  counts `spent + unbudgeted`, so it is unchanged. The quick-add form's `left` reads a group's only when the group has
  its own budget, and the Transactions page's budget box lists categories, so neither changes.
- Story: *Budget / Budget page / Spent Outside The Plan*.
