# I-040 · Default categories: new names and Gifts in Home expenses

| | |
|---|---|
| Type | Improvement |
| Milestone | M9 — Privacy & categories (the default set, F-032) |
| Priority | Low (owner, 2026-12-09) |
| Status | Done |
| Branch | `improvement/I-040-default-categories-update` |
| Design | not needed (the set is data; the screens don't change) |
| Approved | Owner, 2026-12-09 ("Approved, build it") |

## Goal
The owner wants a few names in the default set (the one new people get, F-032) changed, and the expense Gifts back
in Home expenses (owner, 2026-12-09).

## Requested (owner, 2026-12-09)

| Today | Group | After |
|-------|-------|-------|
| Fuel | Car | Gas |
| Services | Home expenses | Service & repair |
| Service & repairs | Car | Service & repair |
| Tax | Home expenses | Taxes |
| Gifts (expense) | Daily living | Gifts, moved to Home expenses |

The set today ([`DefaultCategories.cs`](../../../../backend/src/PupBudgetPlanner.Domain/Categories/DefaultCategories.cs),
written for a new account in `AccountCreator`; listed in [PRODUCT.md](../../../PRODUCT.md#default-categories)):

- Home expenses: Rent, Bills, Home supplies, Electronics, Bank fees, Tax, Delivery, Services, Other
- Daily living: Food, Toiletries, Clothing, Eating out, Transportation, Self-care, Sport, Gifts, Other
- Car: Fuel, Parking, Service & repairs, Insurance, Other

After (agreed with the owner, 2026-12-09):

- Home expenses: Rent, Bills, Home supplies, Electronics, Bank fees, Gifts, Taxes, Delivery, Service & repair, Other
- Daily living: Food, Toiletries, Clothing, Eating out, Transportation, Self-care, Sport, Other
- Car: Gas, Parking, Service & repair, Insurance, Other

Still 41 categories in 7 groups; Home expenses has 10, Daily living 8. The income Gifts stays in Income.

## Findings
- **No clash.** "Services" is in Home expenses and "Service & repairs" in Car, so the two "Service & repair" are in
  different groups. Names are unique inside a group only (ADR 0015), as with Gifts and Other today. In the reports
  and the quick-add form they show under their group, so the two read as Home's and Car's.
- **Gifts goes back.** F-032 review round 6 (2026-11-16) moved the expense Gifts from Home expenses to Daily living;
  this moves it back. The pre-F-032 spreadsheet set (people who signed up before F-032) has Gifts in Home expenses.
- **Family categories (F-035).** F-035 links family members' categories that have the same group and name: when a
  person joins a family, and in its migration for what members already had. Changing the set for new people only
  means a family with one member from before this change and one from after gets both "Fuel" and "Gas" (each "Only
  yours"), both "Tax" and "Taxes", and Gifts in two groups; they can rename one and Share it to link them. Changing
  existing people's categories too would avoid that for people who still have the F-032 names, but a rename of a
  Family category renames every member's copy (F-035), and moving Gifts moves its transactions to another group in
  the reports and budgets.

## Agreed with the owner (2026-12-09)
1. **Gifts' place:** in Home expenses after Bank fees, where it was in the spreadsheet's set (not before Other).
2. **Who gets it:** only people who sign up from now on, like F-032. Existing accounts keep their categories; no
   data migration. A family mixing members from before and after may have both Fuel and Gas (see Findings).
3. **"Service & repair" twice:** yes, the same name in Home expenses and in Car.
4. **Priority:** Low.

## Acceptance criteria
- [x] A person who signs up (email or Google) gets the set above, in the agreed order.
- [x] Existing people's categories, transactions and reports are unchanged.
- [x] PRODUCT.md "Default categories" lists the new set.

## Tasks
- [x] Agree Gifts' place, who gets it, the double name and the priority with the owner (2026-12-09).
- [x] The owner approves this description (2026-12-09).
- [x] Change the set in `DefaultCategories`; update `DefaultCategoriesTests` and `CategoriesOverviewTests`
      (and `FamilySetTests`, which counted Daily living's 9 categories).
- [x] Search the unit and E2E tests for the old names and counts and update them: `e2e/categories.spec.ts` ("Rent,
      Bills, Home supplies and 6 more" becomes "and 7 more"), `e2e/family-privacy.spec.ts` (finds the person's expense
      Gifts by name: still one, now in Home expenses), the F-035 family E2E specs; `FamilyCategoriesTests` and other
      tests that use "Fuel" as test data can stay.
- [x] Docs: PRODUCT.md, BACKLOG, PROGRESS (ADR 0015 doesn't name the set).

## Tests
- Unit: `DefaultCategoriesTests` — the new set in its order; `CategoriesOverviewTests` — the new set in the report
  order.
- E2E (Playwright): `categories.spec.ts` — a new person sees the new set (phone and desktop); specs that use a default
  category by name updated; run 3 times in a row.
- Screens: unchanged; a new person's Categories page checked in screenshots at 375 px and 1440 px, light and dark.

## Notes
- Added 2026-12-09 at the owner's request.
- Planned on `plan/i037-group-budget-planned-only` with I-037 – I-039 (owner, 2026-12-09). Built later on
  `improvement/I-040-default-categories-update` from `develop`, after F-035 (PR #123) is merged, as F-035 changes
  the categories code and tests.
