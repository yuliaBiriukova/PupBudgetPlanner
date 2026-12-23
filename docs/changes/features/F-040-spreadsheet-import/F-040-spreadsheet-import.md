# F-040 · Spreadsheet import

| | |
|---|---|
| Type | Feature |
| Milestone | M10 — Data import |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-040-spreadsheet-import` (planned on `plan/f040-spreadsheet-import`) |
| Design | 🎨 3 variants on the design canvas required (the template, choosing the file, matching the categories, the preview, undoing an import) |
| Approved | — |

## Goal
A person brings the months they kept in the budget spreadsheet into Pup Budget, so the reports go back to
January 2025. Asked by the owner on 2026-12-23.

## The template (Q-022, chosen on the canvas, round 3, 2026-12-23)
An Excel workbook (`.xlsx`) for one person, with a sheet per year named by the year ("2025").

| Group | Category | Currency | Jan | … | Dec |
|-------|----------|----------|-----|---|-----|
| Income | Salary | USD | 1500 | | |
| Daily living | Food | UAH | 9000 | | |

- Row 1 is the header; every other row is one category in one currency. No totals, summary or people: the app counts
  those itself.
- A cell is a **month's total** of the category, a plain number. Empty and zero cells mean nothing.
- The app gives it to download with the person's own categories filled in, so they match by themselves.
- There are **no currency exchanges** in it, which is why imported months don't count in balances.
- Only this template is read. The owner's spreadsheet had another layout (a sheet per person and year, a block per group
  with totals); its months, January 2025 – October 2026, were moved into the template on 2026-12-23 and every month's
  totals match. 2024 is left out: the owner found it invalid. The files stay with the owner, not in the repo.

## Categories, compared 2026-12-23
The sheet's groups and categories against the default set (F-032, I-040), ignoring capital letters:

| | Categories |
|---|---|
| Same as a default | Every one not named below |
| Same, once the currency is taken off the name | Gifts (UAH), Other (UAH) in Income |
| Another name for a default | Salon/Barber (Self-care): the family's own categories have Salon/Barber, so it matches there |
| No default | Emergency in Health; the Education group with English lessons, Piano lessons and Driving |

No category is added to the default set for this: the import creates what a person is missing in their own.
The person's own categories on production were not looked at; the matching step shows what is missing.

## Proposed
- **Each person imports their own file.** Transactions are personal, so an import never adds anything to another
  member's account.
- **One entry per category and month**, with the cell's total, in the row's currency.
- **Matching categories:** by group and name, ignoring capital letters. For the rest the
  person selects one of their categories or *Create*. Nothing is created without their choice.
- **Preview before saving:** each month's income and expenses next to the sheet's own rows, and what is skipped and why.
- **Undo:** an import is removed as a whole. Entries added by hand are never touched.
- **No doubles:** the same year can't be imported twice, and a month that already has entries by hand is pointed out
  before saving.
- **Whole units:** amounts are rounded as everywhere in the app (`Money`).

## Decided with the owner (Q-021, on the canvas)

| # | Question | Claude's proposal |
|---|----------|-------------------|
| 1 | Which day the entries get | The last day of the month, with the NBU rate of that day |
| 2 | Which account they are on, and what happens to balances | Imported entries count in the reports but **not in account balances**. The sheet has no exchanges, so counted in balances the hryvnia account would go far below zero and the dollar one far above what is there. Other ways: count them and move each account's opening balance back so today's balance stays; or separate archived "history" accounts |
| 3 | What the report's *Balance at month end* shows for imported months | Nothing before the accounts' opening dates, as now |
| 4 | Do imported salaries count as taxed income | No: past quarters are paid, and the tax reserve must not be filled for them |
| 5 | What the family sees of imported entries | What the person set on the Family page (F-030): private categories and "only totals" count. Not by account: imported entries change none (answer 2) |
| 6 | Where the import is in the app | In Settings, on a page of its own |
| 7 | Who has it | Everyone, for a file in this shape; other shapes are refused with a clear message |

## Acceptance criteria
- [ ] A person downloads the template with their own categories in it.
- [ ] A person chooses the filled `.xlsx` file and sees the years in it; a file in another shape is refused with a message
      that says what is wrong.
- [ ] Every category in the file is matched by itself, selected by the person or created on their choice.
- [ ] The preview shows each month's income and expenses, and they equal the sheet's rows, each in its own currency.
- [ ] After saving, the monthly and yearly reports show the imported months, each category in its group.
- [ ] Balances today, budgets, jars and the tax reserve are the same as before the import.
- [ ] The same year can't be imported twice; months with entries by hand are pointed out first.
- [ ] An import can be removed as a whole, with nothing else changed.
- [ ] One person's import changes nothing on another member's accounts.

### Answered by the owner on the canvas
Round 1, 2026-12-23 (questions 1–4, Claude's proposals chosen):
- An imported entry has the last day of its month.
- Imported entries count in reports only; account balances and opening balances don't change.
- *Balance at month end* shows nothing before an account's opening date.
- Imported salaries don't count for taxes.

Round 2, 2026-12-23 (questions 5–7, Claude's proposals chosen):
- The family sees imported months as set on the Family page: private categories and "only totals" count.
- The import opens from a row in Settings, before Privacy, on a page of its own.
- Everyone has it. The owner also asked for a simpler template: Q-022.

Round 3, 2026-12-23 (Q-022, Claude's proposals chosen):
- The template is one table per year, as in "The template" above.
- The owner's file is moved into it once; the app reads the template only.

## Tasks
- [x] Q-021 answered on the canvas; the plan updated with the answers.
- [x] Q-022 (the template) answered; the criteria and the tests updated to it; the owner's months moved into it.
- [ ] References, 3 variants, the final prototype approved.
- [ ] ADR: how imported entries are kept, and how they relate to accounts and balances.
- [ ] ADR: the library that reads `.xlsx`, and the limits on an uploaded file (size, rows, no macros, formulas never run:
      the values saved in the file are read).
- [ ] Domain and Application: reading the sheet, matching the categories, building the entries, checking for doubles.
- [ ] Infrastructure: the migration, saving an import in one go, removing it.
- [ ] Api: the template to download, the preview, the import and its removal.
- [ ] Frontend: the import page with loading, empty and error states, its stories and i18n texts.
- [ ] Reports, balances, taxes, budgets, jars and the family's views checked with imported entries.
- [ ] PRODUCT.md business rules.

## Design
References: —
Design canvas: `fafytib://canvas/pup-budget-planner/f040-spreadsheet-import`
Chosen variant: — · Final prototype approved: —

## Tests
- Unit: the template with a person's categories, a wrong header or sheet name, an unknown currency, text or a formula in a
  cell, empty and zero cells, a category twice, matching, doubles, balances and taxes unchanged.
- E2E (Playwright): import a small made-up workbook, see it in the report, remove it.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): every step of the import.

## Notes
- Test workbooks are made up from the template. The real file is never committed.
- The Monefy CSV import is the other half of M10 and a change of its own. It has single expenses with dates, so it
  must not be imported for the same months as the spreadsheet.
