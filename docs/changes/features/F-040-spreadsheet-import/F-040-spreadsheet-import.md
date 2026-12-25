# F-040 · Spreadsheet import

| | |
|---|---|
| Type | Feature |
| Milestone | M10 — Data import |
| Priority | Medium |
| Status | Done |
| Branch | `feature/F-040-spreadsheet-import` (planned on `plan/f040-spreadsheet-import`) |
| Design | 🎨 3 variants on the design canvas required (the template, choosing the file, matching the categories, the preview, undoing an import) |
| Approved | 2026-12-23, on the canvas `f040-spreadsheet-import`, round 6: the final prototype and the plan |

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
- [x] A person downloads the template with their own categories in it.
- [x] A person chooses the filled `.xlsx` file and sees the years in it; a file in another shape is refused with a message
      that says what is wrong.
- [x] Every category in the file is matched by itself, selected by the person or created on their choice.
- [x] The preview shows each month's income and expenses, and they equal the sheet's rows, each in its own currency.
- [x] After saving, the monthly and yearly reports show the imported months, each category in its group.
- [x] Balances today, budgets, jars and the tax reserve are the same as before the import.
- [x] The same year can't be imported twice; months with entries by hand are pointed out first.
- [x] An import can be removed as a whole, with nothing else changed.
- [x] One person's import changes nothing on another member's accounts.

### Answered by the owner on the canvas
Round 1, 2026-12-23 (questions 1–4, Claude's proposals chosen):
- An imported entry has the last day of its month.
- Imported entries count in reports only; account balances and opening balances don't change.
- *Balance at month end* shows nothing before an account's opening date.
  Built as empty cells, *Other changes* too, before the month of the first account's opening (the owner in chat,
  2026-12-25). The month's receipt has only income and expenses there, and the phone's year slip no balance line.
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
- [x] References, 3 variants, the final prototype approved.
- [x] ADR: how imported entries are kept, and how they relate to accounts and balances
      ([0048](../../../decisions/0048-imported-entries-in-their-own-table.md)).
- [x] ADR: the library that reads `.xlsx`, and the limits on an uploaded file (size, rows, no macros, formulas never run:
      the values saved in the file are read) ([0049](../../../decisions/0049-reading-xlsx-files.md)).
- [x] Domain and Application: reading the sheet, matching the categories, building the entries, checking for doubles.
- [x] Infrastructure: the migration, saving an import in one go, removing it.
- [x] Api: the template to download, the preview, the import and its removal.
- [x] Frontend: the import page with loading, empty and error states, its stories and i18n texts.
- [x] Reports, balances, taxes, budgets, jars and the family's views checked with imported entries.
- [x] PRODUCT.md business rules.

## Design
References (Mobbin, 2026-12-23):
- [Supabase, import a file](https://mobbin.com/flows/29a03902-356b-4af0-b982-da330f71e65a): the file first, then a table
  of what will be added.
- [Airtable, import](https://mobbin.com/flows/dce9a53c-788e-4821-bd15-08cd2b9c6529): matching done over the file's own
  table ("Inside your sheet").
- [ClickUp, import](https://mobbin.com/flows/d179f1f7-daf7-41e5-a750-df62db769f60): the file's value next to the app's,
  and a past import that can be removed.
- [Mailchimp, match](https://mobbin.com/screens/989e02c1-c081-4ec8-8405-7937ee27100a): only what didn't match by itself
  is asked about.
- [Klaviyo, upload](https://mobbin.com/screens/9cecff60-7c90-4246-9d84-c47bc3fb408a): the place for the file next to
  help with its format.
- [Copilot Money, categories](https://mobbin.com/screens/7ecdbf50-e381-40ac-a33c-0edcec8d4c54): a category list with
  search and a new category in it.

Design canvas: `fafytib://canvas/pup-budget-planner/f040-spreadsheet-import`

Round 5, 2026-12-23: how the import works on the desktop, and on the phone. The owner chose **All on one page** for
both. The variants:
- **All on one page** (Claude's proposal): sections as in Settings, for the template, the file, the categories and the
  months, with Import at the end.
- **Inside your sheet:** the file drawn as a report table; a row with an unknown category has its choice in it.
- **One question at a time:** the file, then each unknown category as a question, then a summary of each year.

Round 6, 2026-12-23, approved by the owner: the final prototype (All on one page, unchanged) and the plan.
- **Before a file:** *Template* with its download; *Your file* with a dashed place to select or drop the file. A file in
  another shape, or a year already imported, is refused there with the reason.
- **With a file:** its name and *Select another file*; *Categories* with a field for each one the person doesn't have (one
  of theirs, or a new one) and *Create all*; *Months* with a year switch, a warning for a skipped cell or for entries added
  by hand, and a table of each month's income and expenses, each currency on its own line, with the year's sums.
- **At the end:** how many entries are added, *Import* and *Cancel*. *Import* with a category left names what is missing.
- **After:** *Imported* on top with the years, the file and *Remove import*, which asks first.

Added on the owner's request (chat, 2026-12-25): in the report's year table an info button beside *Other changes* says what
they are and why an imported month's Net is in them.

Built differently from the prototype, after the review: what is skipped or already there is said for every year at once,
over the year switch. The prototype said it only for the open year, so a warning for the second year could be missed.

Chosen variant: All on one page (round 5) · Final prototype approved: 2026-12-23 (round 6)

## Tests
- Unit: the template with a person's categories, a wrong header or sheet name, an unknown currency, text or a formula in a
  cell, empty and zero cells, a category twice, matching, doubles, balances and taxes unchanged.
- E2E (Playwright): import a small made-up workbook, see it in the report, remove it.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): every step of the import.

## Notes
- Test workbooks are made up from the template. The real file is never committed.
- The Monefy CSV import is the other half of M10 and a change of its own. It has single expenses with dates, so it
  must not be imported for the same months as the spreadsheet.
