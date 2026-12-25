# 0048. Imported months in their own table, read only by the reports

- Status: Accepted
- Date: 2026-12-23

## Context

F-040 (approved on the canvas `f040-spreadsheet-import`, round 6) brings the months a person kept in a spreadsheet into
the reports: one entry per category, currency and month, on the month's last day. The entries must change nothing else:
not the balances, budgets, jars or taxes. The spreadsheet has no accounts and no exchanges, and `transactions` needs an
account on every row (ADR 0023) and is read by the balances, budgets, jars, taxes, suggestions and the list.

## Decision

- **Three tables of their own.** `spreadsheet_imports` (the person, the file's name, when), `imported_years` (its years)
  and `imported_entries` (the day, the type, the category, the currency, the amount). `transactions` stays as it is, so
  what reads it can't count an imported entry by mistake.
- **Only `ReportService` reads them for money.** It adds them to the report's amounts by category and to the first day
  with data. The month-end balance leaves them out.
- **What the family sees** follows the category: an entry in a private category is left out for the others. Without an
  account, the account settings (F-030) say nothing about it. "Only totals" counts it, as a report is totals.
- **A year once per person** is a unique index on `imported_years (user_id, year)`, so two saves at once can't double it.
- **Removing an import** deletes its row; the years and entries go with it. The categories it created stay.
- **A category with imported entries can only be hidden**, not deleted, as with transactions.
- **Nothing is kept between the preview and the import.** The page sends the file twice and the API reads it again, so
  what is saved never depends on what the page says was in it. The file itself isn't stored.

## Consequences

- The report keeps its rule "start + NET + other changes = end". An imported month's NET never moved an account, so
  *Other changes* offsets it, and the note under the month's receipt names imported months. Before the month of the first
  account's opening there is no balance to keep the rule for: both rows are empty.
- The Transactions page doesn't list imported entries: a category's line in an imported month opens a list without them.
- A new feature that should count imported months has to read this table on purpose.
