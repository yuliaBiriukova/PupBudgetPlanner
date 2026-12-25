# Architecture Decision Records

Short documents that explain **why** we made a significant decision. Never edit an accepted ADR's
decision — write a new ADR that supersedes it.

| # | Decision | Status |
|---|----------|--------|
| [0001](0001-tech-stack.md) | Tech stack: ASP.NET Core + React/TypeScript + Mantine + PostgreSQL | Accepted |
| [0002](0002-hosting-render-neon.md) | Hosting on Render (static site + API) with Neon PostgreSQL | Accepted |
| [0003](0003-auth-identity-google.md) | ASP.NET Core Identity with cookies and Google sign-in | Accepted |
| [0004](0004-exchange-rates-nbu.md) | NBU rate on the transaction date for reports | Accepted |
| [0005](0005-testing-strategy.md) | Testing strategy (integration tests after MVP) | Accepted |
| [0006](0006-libraries-licensing.md) | Avoid libraries with commercial licenses | Accepted |
| [0007](0007-test-runner-mtp.md) | Run backend tests on Microsoft.Testing.Platform | Accepted |
| [0008](0008-frontend-toolchain.md) | Frontend toolchain: Node 24 LTS and TypeScript 5.9 | Accepted |
| [0009](0009-database-conventions.md) | Database conventions: snake_case names, migrations in Infrastructure | Accepted |
| [0010](0010-docker-image.md) | Docker image and production hosting settings | Accepted |
| [0011](0011-self-hosted-fonts.md) | Self-hosted fonts with Fontsource | Accepted |
| [0012](0012-account-enumeration.md) | Not revealing which emails have an account | Accepted |
| [0013](0013-auth-api.md) | Auth API: endpoints, antiforgery, password rules and limits | Accepted |
| [0014](0014-google-sign-in.md) | Google sign-in: endpoints and linking to existing accounts | Accepted |
| [0015](0015-default-categories-seeding.md) | Default categories: created with the account, backfilled by the migration | Accepted |
| [0016](0016-invite-only-sign-up.md) | Invite-only sign-up: hashed invite links, the admin from configuration, blocking | Accepted |
| [0017](0017-accounts-sources-banks.md) | Accounts: built-in Cash and Bank, personal sources and banks, currency codes kept in the app | Accepted |
| [0018](0018-whole-amounts.md) | Whole amounts: no cents, rounded half away from zero | Accepted |
| [0019](0019-exchange-rate-cache.md) | Exchange rates: one NBU call per day, kept per date, fallback never kept | Accepted |
| [0020](0020-user-settings.md) | User settings: report currency on the account, theme on the device, rates in hryvnias | Accepted |
| [0021](0021-popup-swipe-and-back.md) | Pop-ups: own swipe code and one history step per open pop-up | Accepted |
| [0022](0022-transactions-and-balances.md) | Transactions: balances summed by the database, suggestions worked out in memory, no deleting a used account | Accepted |
| [0023](0023-transfers-one-row.md) | Transfers: one row with both accounts; the form's rate from the API, the amounts from the person | Accepted |
| [0024](0024-transactions-list-and-summary.md) | Transactions list: filters in the address, pages by offset, a separate summary at each day's rate | Accepted |
| [0025](0025-prototypes-in-storybook.md) | Prototypes are Storybook stories built from the app's own parts | Superseded by 0044 |
| [0026](0026-no-copies-of-accounts.md) | No two accounts in use alike: checked in the Domain, backed by a partial unique index | Accepted |
| [0027](0027-report-engine.md) | Reports: summed by the database, built in memory; real month-end balances with "Other changes" | Accepted |
| [0028](0028-changing-categories.md) | Changing categories: one rule set in the Domain, hide instead of delete, our own small drag | Accepted |
| [0029](0029-families.md) | Families: one per person, family links are invite links, the owner hands the family over | Accepted |
| [0030](0030-ci-runs-once-per-change.md) | CI checks each change once: on its pull request, and a release on `main` | Accepted |
| [0031](0031-family-views.md) | A family's money is read through `who`; only your own is ever changed | Accepted |
| [0032](0032-family-privacy.md) | What a member keeps from the family is left out by the database, from settings on the money itself | Accepted |
| [0033](0033-morning-clean-up.md) | A morning clean-up job, started by cron-job.org with a secret, deletes links 30 days after they stopped working | Accepted |
| [0034](0034-installable-app.md) | The installable app: a service worker keeps only the app's own files (never the API), and a release waits for the person's Reload | Accepted |
| [0035](0035-privacy-policy-page.md) | The privacy policy is part of the app (no API request); its contact address is the `VITE_CONTACT_EMAIL` build setting | Accepted |
| [0036](0036-delete-my-account.md) | Deleting one's own account: confirmed at once (password with the sign-in's lockout, or Google again through a 10-minute protected cookie), family handed over, all in one transaction | Accepted |
| [0037](0037-monthly-budget-and-web-push.md) | The monthly budget: a month's total, group and category budgets stored, each with its currency (I-042), spent worked out on each read, each level within the one above; the reminder on the 1st as web push encrypted and signed with .NET's own crypto, sent by a cron-job.org job | Accepted |
| [0038](0038-saving-jars.md) | Saving jars: money set aside inside real accounts as a history of moves (in the jar's currency and the account's), free money worked out on each read; jars planned in the month within its total, not spending; the month's saved money two ways | Accepted |
| [0039](0039-family-categories-linked-copies.md) | Family categories as linked copies in every member's set: a shared link on groups and categories, Family while another member carries it; changes to all copies in one save; Hide for me; joining links or adds; family views merge by the link | Accepted |
| [0040](0040-family-budget-planned-by-links.md) | Family budget: one plan per family and month, kept by category links; every member's expenses mapped to the link and converted to the owner's report currency (the total's, a group's or a category's budget may be in its own, I-041, I-042); Hidden and private left out; departures keep a leaver's expenses until they left | Accepted |
| [0041](0041-family-jars.md) | Family jars: a jar owned by the family (`family_id`), each move its account owner's, so each one's part is what lies on their accounts; another's Hidden account unnamed; Share with family / Make it mine; the family's month plans the family's jars; leaving keeps one's part as an own jar or frees it | Accepted |
| [0042](0042-income-added-to-the-budget.md) | An income added to the month's budget (I-049): a flag on the income (`transactions.added_to`, Mine / Family), the raise worked out on each read in the total's currency at the NBU rate of its day; only a planned month; the family's month counts its members' Family incomes, others' kept ones unnamed | Accepted |
| [0043](0043-jar-money-spent-in-the-budget.md) | Jar money spent (I-053): a *Take out* added to the month's budget is a jar move with its month (`jar_moves.month`), raising the person's month and the family's (`for_own_month`, `for_family`, both when both are planned), added to the total on each read and left out of rule 8's sum; an expense left out of the budget is `transactions.not_counted`, out of spending but in income − expenses, listed in `MonthBudget.notCounted` | Accepted |
| [0044](0044-prototypes-on-the-design-canvas.md) | Prototypes are rounds on the design canvas (I-055): drawn from the app's parts inside `.storybook/fafytib-stage.tsx`, kept in the canvas library, not the repo; Approve on a round is approval to build; the design check takes a round's prototype; the Storybook connector for Claude | Accepted |
| [0045](0045-design-checks.md) | Design checks (I-055): Fafytib Design's lint rules, odd sizes and typed colors refused in the style files (sizes stay typed, even), the words in `en.json` checked, every part a story; old finds counted, counts only go down; an edit hook and a reviewer agent; no guard on `main` | Accepted |
| [0046](0046-taxes-counted-and-reserved.md) | Taxes (F-039): the month's tax is counted on each read; the reserve is a jar whose money is worked out from its quarters | Accepted |
| [0047](0047-each-persons-jar-order.md) | Each person's own order of the jars (I-056): a row per person and jar, none until the first move, a jar without one last; the whole order is sent; the app's own drag hook | Accepted |
| [0048](0048-imported-entries-in-their-own-table.md) | Imported months (F-040) in tables of their own that only the reports read; a year once per person; the file is read again on import and never kept | Accepted |
| [0049](0049-reading-xlsx-files.md) | `.xlsx` files (F-040) are read and written with the Open XML SDK: limits on size and rows, nothing in the file is run | Accepted |

Template for new ADRs:

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context
## Decision
## Consequences
```
