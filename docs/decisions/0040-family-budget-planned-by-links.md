# 0040. Family budget: one plan per family, kept by category links

- Status: Accepted
- Date: 2026-12-09

## Context

F-036 lets a family plan its month together: a total, groups and categories like a person's own plan (F-033), made of
Family categories (F-035), with *Spent* being every member's expenses. Each member has their own copies of a Family
group or category, linked by `family_link` (ADR 0039), so "the family's Food" is not one row: it is every member's
Food. A Family category can also have a budget in a person's own plan (Q-017 point 5), so one expense may count twice:
in the family's plan and in the person's own.

## Decision

**Where a category is planned.** Two plans, kept apart:

- A person's own plan (`budget_months`, F-033) stays as it is, by their own category ids. It counts only their own
  expenses, Family categories included.
- The family's plan is a new `family_budget_months` row per family and month (unique), owned by the family (deleted
  with it), with `family_group_budgets` and `family_category_budgets` keyed by the **link**, not by anyone's copy. So a
  member's rename, *Hide for me* or a new member's copy changes nothing in the plan.
- No check between the two (Q-017 point 8): a person's part may be bigger than the family's.

**Reading it.** `FamilyBudgetService` takes the viewer's own Family groups and categories (only links another current
member carries), maps every member's expenses in their copies to the link, converts them into the family currency at
the NBU rate of their day, and hands `BudgetBuilder` (F-033, I-037) the plan by link and the spending by the viewer's
own ids. The page and the quick-add form then work as for a person's plan; each line also gets a split by member.

- **Left out**: expenses from a Hidden account and in a private category or group (F-030). The page says whose money
  is private. Members who share only totals are counted (Q-017 points 3 and 4).
- **Joining and leaving** (point 6): a member counts from their join date. On leaving or being removed,
  `family_departures` keeps who left, when they joined and left, and which of their categories carried which link
  (`family_departure_categories`), since leaving clears their links (ADR 0039). Their expenses until the day they left
  still count, shown as "(left the family)".
- **Currency** (point 2): the family owner's report currency. A picker for a separate family currency was in Q-017
  but not in the approved prototype, so it isn't built; instead a category's budget can be kept in its own currency
  (Q-019, I-041: "rent in dollars"), as in a person's plan (ADR 0037). Since I-042 the total and a group's own budget
  can be too, and every line keeps its currency, so the owner changing their report currency changes no amount.

**Changing it.** Anyone in the family plans and changes it (point 1), through `api/budget/family` (start, total,
groups, categories), with F-033's rules on what may hold more than what, checked by links. The first change of a month
not planned yet plans it empty; *Start from* copies the family's last planned month. Whoever plans first plans it for
all; a second start meets the unique index and answers "already planned".

**Reminder.** The push on the 1st (F-033) also reminds a member whose own month is planned but whose family's isn't,
once the family has planned an earlier month.

## Consequences

- No change for people without a family: the family endpoints answer 404 and the page shows their own plan.
- A Family category made Mine again drops out of the family's plan for that person only; the others keep it.
- Family jars (F-037) can later join the family's plan the way jars join a person's (F-034).
- Rejected: storing the family's plan on the owner's category ids (a rename or the owner leaving would break it) and
  one plan with "my part" lines inside it (variant 2 of the design round).
