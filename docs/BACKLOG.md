# Backlog

Index of all changes. The details of each change live in its folder in [changes/](changes/).

- Statuses: `Todo` · `In progress` · `Review` · `Done` · `Blocked` · `Dropped` (the owner decided not to build it;
  the row and the folder stay, the ID isn't reused).
- IDs: `F-xxx` feature (incl. setup work), `I-xxx` improvement, `B-xxx` bugfix.
- 🎨 = screen work: 3 HTML design prototypes before implementation.
- Priority (improvements, bugfixes and features added after planning): `High` · `Medium` · `Low` — see
  [changes/README.md](changes/README.md#priority). Higher priority goes first.

## Features — MVP

### M0 — Foundation

| ID | Feature | Status |
|----|---------|--------|
| [F-001](changes/features/F-001-planning-docs/F-001-planning-docs.md) | Planning documents | Done |
| [F-002](changes/features/F-002-github-repository/F-002-github-repository.md) | GitHub repository | Done |
| [F-003](changes/features/F-003-backend-scaffold/F-003-backend-scaffold.md) | Backend scaffold | Done |
| [F-004](changes/features/F-004-frontend-scaffold/F-004-frontend-scaffold.md) | Frontend scaffold | Done |
| [F-005](changes/features/F-005-storybook/F-005-storybook.md) | Storybook | Done |
| [F-006](changes/features/F-006-playwright/F-006-playwright.md) | Playwright setup | Done |
| [F-007](changes/features/F-007-database/F-007-database.md) | Database and health check | Done |
| [F-008](changes/features/F-008-ci-pipeline/F-008-ci-pipeline.md) | CI pipeline | Done |
| [F-009](changes/features/F-009-render-deployment/F-009-render-deployment.md) | Deployment to Render | Done |

### M1 — Authentication & app shell

| ID | Feature | Status |
|----|---------|--------|
| [F-010](changes/features/F-010-app-shell/F-010-app-shell.md) | 🎨 App shell and navigation | Done |
| [F-011](changes/features/F-011-email-password-auth/F-011-email-password-auth.md) | 🎨 Sign up and sign in with email and password | Done |
| [F-012](changes/features/F-012-google-sign-in/F-012-google-sign-in.md) | Sign in with Google | Done |
| [F-013](changes/features/F-013-default-categories/F-013-default-categories.md) | Default categories | Done |
| [F-028](changes/features/F-028-invite-only-access/F-028-invite-only-access.md) | 🎨 Invite-only access (priority High, added 2026-10-29) | Done |

### M2 — Accounts & categories

| ID | Feature | Status |
|----|---------|--------|
| [F-014](changes/features/F-014-accounts/F-014-accounts.md) | 🎨 Accounts and balances | Done |
| [F-015](changes/features/F-015-categories-view/F-015-categories-view.md) | 🎨 Categories view | Done |
| [F-016](changes/features/F-016-user-settings/F-016-user-settings.md) | 🎨 User settings | Done |

### M3 — Transactions

| ID | Feature | Status |
|----|---------|--------|
| [F-017](changes/features/F-017-exchange-rates/F-017-exchange-rates.md) | NBU exchange rates | Done |
| [F-018](changes/features/F-018-quick-add-income-expense/F-018-quick-add-income-expense.md) | 🎨 Quick add: expense and income | Done |
| [F-019](changes/features/F-019-transfers-and-exchange/F-019-transfers-and-exchange.md) | 🎨 Transfers and currency exchange | Done |
| [F-020](changes/features/F-020-transactions-list/F-020-transactions-list.md) | 🎨 Transactions list | Done |

### M4 — Reports

| ID | Feature | Status |
|----|---------|--------|
| [F-021](changes/features/F-021-report-engine/F-021-report-engine.md) | Report engine | Done |
| [F-022](changes/features/F-022-reports-ui/F-022-reports-ui.md) | 🎨 Reports screen | Done |

### M5 — Categories & family

| ID | Feature | Status |
|----|---------|--------|
| [F-029](changes/features/F-029-manage-categories/F-029-manage-categories.md) | 🎨 Add, rename, reorder and remove categories and groups (priority High, added 2026-11-06) | Done |
| [F-023](changes/features/F-023-family-and-invitations/F-023-family-and-invitations.md) | 🎨 Family and invitations | Done |
| [F-024](changes/features/F-024-family-views/F-024-family-views.md) | 🎨 Family views | Done |
| [F-030](changes/features/F-030-family-privacy/F-030-family-privacy.md) | 🎨 Privacy in the family: each person decides what the other members see of their money (priority Medium, added 2026-11-12) | Done |

### M6 — MVP release

| ID | Feature | Status |
|----|---------|--------|
| [F-025](changes/features/F-025-pwa/F-025-pwa.md) | 🎨 Installable app (PWA): opens at once from the home screen, an install hint, an offline message and an update notice (planned 2026-11-14) | Done |
| [F-026](changes/features/F-026-mvp-launch/F-026-mvp-launch.md) | MVP launch | Done |

## After MVP

Milestones M7–M15 in [ROADMAP.md](ROADMAP.md). Their features get IDs and folders when we plan them, or when the
owner asks for one.

### M9 — Privacy & categories

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-027](changes/features/F-027-delete-account/F-027-delete-account.md) | 🎨 Delete my account | Low | Done |
| [F-031](changes/features/F-031-privacy-policy/F-031-privacy-policy.md) | 🎨 Privacy policy page (`/privacy`), so the Google app can be published for people outside the family (added 2026-11-14) | Medium | Done |
| [F-032](changes/features/F-032-generic-default-categories/F-032-generic-default-categories.md) | Generic default categories for new people instead of the owner's own (Q-011; added 2026-11-15) | Medium | Done |

### M7 — Budgets

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-033](changes/features/F-033-category-budgets/F-033-category-budgets.md) | 🎨 Monthly budget: a total for the month, budgets per group and category, each within the one above; plan each month (prefilled from the last), see what's left on a Budget page, when adding an expense and on Transactions; a reminder on the 1st, banner and push (Q-013; added 2026-11-16) | Medium | Done |
| [F-034](changes/features/F-034-saving-jars/F-034-saving-jars.md) | 🎨 Saving jars: symbolic jars for goals (car, apartment) that set money aside inside real accounts; planned in the month's budget; the month's saved money can go into a jar (Q-014; added 2026-11-16; after F-033) | Medium | Done |
| [F-038](changes/features/F-038-pay-from-a-jar/F-038-pay-from-a-jar.md) | 🎨 Pay an expense from a jar: *From jar* in the expense form takes it out of the jar, and the Budget page counts it in "Paid from jars", not against its category or the month (budget flow review; added 2026-12-11; dropped 2026-12-14 for I-053) | Medium | Dropped |
| [F-039](changes/features/F-039-fop-taxes/F-039-fop-taxes.md) | 🎨 Taxes worked out from taxed income (accounts and categories marked Taxed): percentages and fixed sums, a ready "Ukraine, ФОП group 3" preset (5% + 1% + ЄСВ); the month's Taxes line in a person's and the family's plan; paid quarterly from a tax reserve or monthly, the person chooses (Q-020; owner, added 2026-12-12) | Medium | Done |

### M14 — Family planning

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-035](changes/features/F-035-family-categories/F-035-family-categories.md) | 🎨 Family categories: a group or category is Family (every member has it, changes apply to all) or Mine; linked copies, joining adds the family's (Q-016; added 2026-12-03) | Medium | Done |
| [F-036](changes/features/F-036-family-budget/F-036-family-budget.md) | 🎨 Family budget: Me / Family on the Budget page; the family plans its month in Family categories and sees everyone's spending against it (Q-017; added 2026-12-03; after F-035) | Medium | Done |
| [F-037](changes/features/F-037-family-jars/F-037-family-jars.md) | 🎨 Family jars: a shared goal every member puts money into from their own accounts, with each one's part (Q-018; added 2026-12-03; planned in the family's month after F-036) | Medium | Done |

### M10 — Data import

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-040](changes/features/F-040-spreadsheet-import/F-040-spreadsheet-import.md) | 🎨 Spreadsheet import, January 2025 – October 2026: each person fills in or brings a simple template, one entry per category and month in reports only, with matching categories, a preview and undo (Q-021, Q-022 answered; owner, added 2026-12-23) | Medium | Done |

### M11 — Insights

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-043](changes/features/F-043-account-history/F-043-account-history.md) | 🎨 Account history: what changed an account's balance, each transaction with the balance after it, and each month's start and end; designed when it is started (owner, added 2027-01-01) | Medium | Todo |

### M15 — Onboarding

| ID | Feature | Priority | Status |
|----|---------|----------|--------|
| [F-041](changes/features/F-041-onboarding-guide/F-041-onboarding-guide.md) | 🎨 Onboarding guide: a few pages with one example for a new person (an account, a transaction, the month's budget, reports, what the family sees), then the first account (Q-023 answered; owner, added 2026-12-25) | Medium | Done |
| [F-042](changes/features/F-042-user-manual/F-042-user-manual.md) | 🎨 User manual: how each part of the app works, step by step; designed when it is started (owner, added 2026-12-31) | Low | Todo |

## Improvements

| ID | Improvement | Priority | Status |
|----|-------------|----------|--------|
| [I-001](changes/improvements/I-001-working-agreement-rules/I-001-working-agreement-rules.md) | Working agreement: PR hand-off, Playwright checks, change docs first, design references | High | Done |
| [I-003](changes/improvements/I-003-owner-approval-before-implementation/I-003-owner-approval-before-implementation.md) | Owner approval before implementation (backend or frontend) | High | Done |
| [I-004](changes/improvements/I-004-custom-scroll-bars/I-004-custom-scroll-bars.md) | 🎨 Custom scroll bars; a dialog scrolls inside itself | Medium | Done |
| [I-005](changes/improvements/I-005-people-pagination/I-005-people-pagination.md) | 🎨 Pages on the People list; "Select all" picks the current page | Low | Todo |
| [I-006](changes/improvements/I-006-delete-old-invite-links/I-006-delete-old-invite-links.md) | 🎨 Delete invite links (one or many, Select all per group; family owners on the Family page too); morning cron job deletes old ones after 30 days (raised to High 2026-11-12) | High | Done |
| [I-007](changes/improvements/I-007-remove-test-data-after-tests/I-007-remove-test-data-after-tests.md) | Remove test accounts and data after tests; E2E tests clean up after themselves | High | Done |
| [I-008](changes/improvements/I-008-instant-click-feedback/I-008-instant-click-feedback.md) | Instant response to clicks on check boxes and dialog buttons (closed: fine on production) | High | Done |
| [I-009](changes/improvements/I-009-planning-only-branches/I-009-planning-only-branches.md) | Planning-only branches (`plan/…`) for lists the owner only wants in the backlog | High | Done |
| [I-010](changes/improvements/I-010-storybook-tests-in-ci/I-010-storybook-tests-in-ci.md) | Run every Storybook story in CI (play function and axe scan); a failing story fails the build | High | Dropped |
| [I-011](changes/improvements/I-011-delete-account-permanently/I-011-delete-account-permanently.md) | 🎨 Delete an account (card, cash) permanently, not only archive it | Medium | Done |
| [I-012](changes/improvements/I-012-dialog-title-spacing/I-012-dialog-title-spacing.md) | Less space between a pop-up's title and its content (all pop-ups) | Medium | Done |
| [I-013](changes/improvements/I-013-banks-from-nbu/I-013-banks-from-nbu.md) | Suggest banks from the NBU's list instead of a list in the app (after F-017) | Low | Todo |
| [I-014](changes/improvements/I-014-faster-local-tests/I-014-faster-local-tests.md) | Faster, steadier tests on the owner's laptop: no timeouts in unit and cold-start E2E runs | High | Done |
| [I-015](changes/improvements/I-015-sheet-swipe-and-back/I-015-sheet-swipe-and-back.md) | Phone pop-ups close with a swipe down and with Back | Medium | Done |
| [I-016](changes/improvements/I-016-category-month-totals/I-016-category-month-totals.md) | 🎨 This month's total next to each category when adding a transaction (after F-018) | Low | Todo |
| [I-017](changes/improvements/I-017-note-suggestions/I-017-note-suggestions.md) | 🎨 Suggest notes already used while typing a note (after F-018) | Medium | Done |
| [I-018](changes/improvements/I-018-neon-skills-in-repo/I-018-neon-skills-in-repo.md) | Neon's Claude skills in the repo; `.claude/launch.json` ignored | Low | Done |
| [I-019](changes/improvements/I-019-ui-consistency/I-019-ui-consistency.md) | 🎨 One look for buttons and other UI elements across the app (the sidebar's Add transaction first) | Medium | Done |
| [I-020](changes/improvements/I-020-no-duplicate-accounts/I-020-no-duplicate-accounts.md) | No two accounts in use with the same name, currency, source and bank | Medium | Done |
| [I-021](changes/improvements/I-021-prototypes-in-storybook/I-021-prototypes-in-storybook.md) | Prototypes as Storybook stories built from the app's own parts, so they look like the real UI | High | Done |
| [I-022](changes/improvements/I-022-opening-balance-left-aligned/I-022-opening-balance-left-aligned.md) | Opening balance typed from the left, like the form's other fields | Low | Done |
| [I-023](changes/improvements/I-023-opening-balance-calculator/I-023-opening-balance-calculator.md) | 🎨 Opening balance works as a calculator (`8000+575`); the app's keys on the phone | Low | Todo |
| [I-024](changes/improvements/I-024-account-list-currency/I-024-account-list-currency.md) | 🎨 The quick-add form's account list shows each account's currency (and bank) | Medium | Done |
| [I-025](changes/improvements/I-025-add-on-picked-day/I-025-add-on-picked-day.md) | Add transaction opens on the day picked in the Transactions calendar | High | Done |
| [I-026](changes/improvements/I-026-prototype-viewing/I-026-prototype-viewing.md) | Prototypes in Storybook that open like a page: filling the window, one story per variant, the screen size from the toolbar | High | Done |
| [I-027](changes/improvements/I-027-calculator-key-order/I-027-calculator-key-order.md) | The phone keys in a phone's order: 1 2 3 on top, ⌫ above Save, `.` for cents | Medium | Done |
| [I-028](changes/improvements/I-028-fold-away-keys/I-028-fold-away-keys.md) | 🎨 The phone keys show on a tap on the amount and fold away with Back or a swipe down, not the whole form | Medium | Done |
| [I-029](changes/improvements/I-029-popup-height-and-keyboard/I-029-popup-height-and-keyboard.md) | 🎨 Phone pop-ups as tall as their content up to the whole screen, every one above the keyboard; a form opens without the keyboard (prototype approved 2026-11-11) | Medium | Done |
| [I-030](changes/improvements/I-030-findable-add-button/I-030-findable-add-button.md) | 🎨 An Add button people find on the phone: one + that opens Transfer, Income and Expense; a menu with every place named (design approved 2026-11-09) | High | Done |
| [I-031](changes/improvements/I-031-fewer-ci-minutes/I-031-fewer-ci-minutes.md) | CI checks each change once: no run on the push to `develop` or for docs-only PRs, the Docker image only for releases (90% of the month's Actions minutes used by 2026-11-12; approved 2026-11-12) | High | Done |
| [I-032](changes/improvements/I-032-invite-links-without-empty-groups/I-032-invite-links-without-empty-groups.md) | 🎨 Invite links: no empty groups on the Family page; one list with each link's status on the People page (added 2026-11-12) | Medium | Done |
| [I-033](changes/improvements/I-033-steady-test-checks/I-033-steady-test-checks.md) | Tests that can't pass by luck: rules for "nothing there" checks in the working agreement, and an audit of the existing ones (after B-019 and B-024 turned two releases red; added 2026-11-13) | High | Done |
| [I-034](changes/improvements/I-034-no-committed-screenshots/I-034-no-committed-screenshots.md) | Screenshots are looked at and sent in chat, never committed; the ones committed before are deleted (owner, 2026-11-14) | Medium | Done |
| [I-035](changes/improvements/I-035-calm-error-placeholders/I-035-calm-error-placeholders.md) | 🎨 One look for mistakes in every form (the account form's), and a field's placeholder stays grey instead of turning red and reading as a typed value; app-wide, in the theme (from F-034's UX review, added 2026-11-27; widened by the owner 2026-12-22) | Low | Done |
| [I-036](changes/improvements/I-036-calendar-next-month-days/I-036-calendar-next-month-days.md) | 🎨 The Transactions calendar shows the next month's days in the week (no empty cells at a month's end); a tap on one opens that month on that day (owner, added 2026-11-30) | Medium | Done |
| [I-037](changes/improvements/I-037-group-budget-planned-only/I-037-group-budget-planned-only.md) | Budget page: a group without a budget of its own counts only its planned categories' spending, so it isn't "over" when no plan was broken; a group with its own budget still counts all (owner, added 2026-12-09) | Medium | Done |
| [I-038](changes/improvements/I-038-transactions-budget-box-all-planned/I-038-transactions-budget-box-all-planned.md) | Transactions page's Budget box: the first few planned budgets tightest first (groups with their own budget among them) and a "+ X more" link to the Budget page, not only the two tightest (owner, added 2026-12-09) | Medium | Done |
| [I-039](changes/improvements/I-039-jars-in-other-currencies-in-budget/I-039-jars-in-other-currencies-in-budget.md) | Jars in another currency (a dollar *Pillow*) can be planned in the month's budget and get its saved money; today the Budget page shows only hryvnia jars, and no Jars card at all without one (owner, added 2026-12-09) | Medium | Done |
| [I-040](changes/improvements/I-040-default-categories-update/I-040-default-categories-update.md) | Default categories for new people: Fuel → Gas, Services and Service & repairs → Service & repair, Tax → Taxes, the expense Gifts back in Home expenses after Bank fees (owner, added 2026-12-09) | Low | Done |
| [I-041](changes/improvements/I-041-budget-lines-in-other-currencies/I-041-budget-lines-in-other-currencies.md) | A category's budget in another currency: the New budget dialog's amount gets a currency, the plan's by default (rent planned in dollars), in a person's plan and the family's; instead of a family-currency picker (owner, added 2026-12-09; Q-019) | Medium | Done |
| [I-042](changes/improvements/I-042-month-budget-currency/I-042-month-budget-currency.md) | The month's and a group's budget in their own currency (salary in dollars), categories still defaulting to the report currency; every plan keeps its currencies, so changing the report currency no longer rewrites plans (budget flow review; added 2026-12-11) | High | Done |
| [I-043](changes/improvements/I-043-jar-money-in-month-left/I-043-jar-money-in-month-left.md) | Money planned for or put into jars comes out of what's left of the month, so spending it again shows the month over; the family's month gets *Put into jars* too (budget flow review; added 2026-12-11) | Medium | Done |
| [I-044](changes/improvements/I-044-month-budget-required/I-044-month-budget-required.md) | 🎨 The month's budget is required, named as what you expect to earn, with "Income so far" under it (budget flow review; added 2026-12-11) | Medium | Done |
| [I-045](changes/improvements/I-045-delete-family-plan/I-045-delete-family-plan.md) | Delete the family's month plan, as a person's: anyone in the family can (owner, budget flow review; added 2026-12-11) | Low | Done |
| [I-046](changes/improvements/I-046-where-it-goes-spending/I-046-where-it-goes-spending.md) | 🎨 *Spent outside the plan* on the family's month too: there spending without a budget showed nowhere in the column, and *Where the … goes* read "Not in any group, 100 %" (owner, added 2026-12-11; scope changed 2026-12-12) | Medium | Done |
| [I-047](changes/improvements/I-047-month-column-halves/I-047-month-column-halves.md) | Budget page, desktop: *How the … is planned* and *Spent outside the plan* share the month column's height, half each, each scrolling (owner, added 2026-12-12) | Medium | Done |
| [I-048](changes/improvements/I-048-left-after-planned-jars/I-048-left-after-planned-jars.md) | 🎨 What's left of the month after the jar money planned but not put in yet ("3 885 ₴ after jars"), next to "left" (owner, added 2026-12-12; dropped the same day for I-051) | Medium | Dropped |
| [I-049](changes/improvements/I-049-income-adds-to-budget/I-049-income-adds-to-budget.md) | 🎨 *Add to December's budget* when adding income: unexpected income (gifts) raises the month's budget, tied to the transaction (owner, added 2026-12-12) | Medium | Done |
| [I-050](changes/improvements/I-050-over-plan-warns/I-050-over-plan-warns.md) | Planning over the month's (or a group's) budget warns instead of refusing; the page shows the plan is bigger than the budget (owner, added 2026-12-12; changes Q-013's rule) | High | Done |
| [I-051](changes/improvements/I-051-free-money/I-051-free-money.md) | 🎨 The month's free money: its budget − what's planned (jars too) − what was spent past the plan, in place of "… isn't planned in any group" (owner, added 2026-12-12) | Medium | Done |
| [I-052](changes/improvements/I-052-expand-scroll-blocks/I-052-expand-scroll-blocks.md) | 🎨 An expander on each scrolling block of the desktop month column (Budget's two lists, Transactions' *Where it went*) when it's too small (owner, added 2026-12-12; with I-047 in PR #144) | High | Done |
| [I-053](changes/improvements/I-053-spending-jar-money/I-053-spending-jar-money.md) | 🎨 Spending jar money doesn't make the month look overspent: *Take out* can add the money to the month's budget, and any expense can be marked *Don't count in the budget* (owner, added 2026-12-14; instead of F-038) | Medium | Done |
| [I-054](changes/improvements/I-054-repeat-only-changed-tests/I-054-repeat-only-changed-tests.md) | Only the changed tests are run 3 times before a push, not their whole files (the working agreement; added 2026-12-15) | Medium | Done |
| [I-055](changes/improvements/I-055-prototypes-on-canvas/I-055-prototypes-on-canvas.md) | Prototypes are rounds on the design canvas, drawn from the app's own parts, not Storybook stories; Approve on the canvas is approval to build; the design setup for the canvas (the working agreement; owner, added 2026-12-16) | High | Done |
| [I-056](changes/improvements/I-056-reorder-jars/I-056-reorder-jars.md) | 🎨 Drag the jars to change their order; the order is kept and used wherever jars are listed (owner, added 2026-12-18) | Medium | Done |
| [I-057](changes/improvements/I-057-month-column-own-height/I-057-month-column-own-height.md) | 🎨 Desktop, Budget and Transactions: the left column's blocks take the room they need and scroll with the page, not a sticky column of small scrolling boxes (owner, added 2026-12-18) | Medium | Done |
| [I-058](changes/improvements/I-058-improve-menu/I-058-improve-menu.md) | 🎨 Improve the menu (the sidebar, the phone's tab bar and More); what changes is discussed when the work starts (owner, added 2026-12-18) | Medium | Done |
| [I-059](changes/improvements/I-059-ai-look-and-words-check/I-059-ai-look-and-words-check.md) | 🎨 Check the UI and the texts for the made-by-AI look and wording, as I-055's first pass did; the owner rules on the findings on the canvas (owner, added 2026-12-18) | Medium | Done |
| [I-060](changes/improvements/I-060-added-income-in-report-currency/I-060-added-income-in-report-currency.md) | An income added to a budget in another currency is summed in the report currency: the form's brackets in it, the slip's hint lists each part in its own currency and the sum in the report currency (owner, asked 2026-12-14, added 2026-12-19; after I-049) | Medium | Done |
| [I-061](changes/improvements/I-061-remove-whose-money-band/I-061-remove-whose-money-band.md) | No message over the page about whose money it is, on any page; the *Whose money* choice says it (owner, 2026-12-25) | Medium | Done |
| [I-062](changes/improvements/I-062-swipe-the-days-row/I-062-swipe-the-days-row.md) | On the phone a swipe on the days of the transaction form changes the week (owner, 2026-12-25) | Medium | Done |
| [I-063](changes/improvements/I-063-shorter-jar-history-line/I-063-shorter-jar-history-line.md) | A jar's history line doesn't say that its money isn't counted in the month's budget; the box under the opened line says it (owner, 2027-01-02) | Low | Done |
| [I-064](changes/improvements/I-064-finished-month-keeps-its-rate/I-064-finished-month-keeps-its-rate.md) | A finished month's budget in another currency doesn't follow today's exchange rate: the rate of the month's last day, or of the days the income came in; the owner picks (owner, 2027-01-02) | Medium | Todo |
| [I-065](changes/improvements/I-065-all-saved-money-into-one-jar/I-065-all-saved-money-into-one-jar.md) | 🎨 One tap puts all the saved money, or the rest of it, into one jar in the *Put into jars* form (owner, 2027-01-02) | Medium | Done |

## Bugfixes

| ID | Bug | Priority | Status |
|----|-----|----------|--------|
| [B-001](changes/bugfixes/B-001-flaky-server-wake-test/B-001-flaky-server-wake-test.md) | Flaky "server answers quickly" unit test | High | Done |
| [B-002](changes/bugfixes/B-002-stale-tab-icon/B-002-stale-tab-icon.md) | Tab icon still shows the Vite template icon | Medium | Done |
| [B-003](changes/bugfixes/B-003-account-cards-too-big/B-003-account-cards-too-big.md) | Account cards bigger than in the prototype on the desktop | Medium | Done |
| [B-004](changes/bugfixes/B-004-currency-search-not-typing/B-004-currency-search-not-typing.md) | 🎨 Can't type in the currency search of the account form (3 variants of the picker) | Medium | Done |
| [B-005](changes/bugfixes/B-005-account-list-scroll-bar/B-005-account-list-scroll-bar.md) | The account list's scroll bar covers the balances | Medium | Done |
| [B-006](changes/bugfixes/B-006-currency-sign-overlaps-amount/B-006-currency-sign-overlaps-amount.md) | The currency sign overlaps the amount in the calculator display | High | Done |
| [B-007](changes/bugfixes/B-007-where-it-went-cut-off/B-007-where-it-went-cut-off.md) | "Where it went" is cut off and doesn't scroll (Transactions, desktop) | High | Done |
| [B-008](changes/bugfixes/B-008-calendar-cut-off-at-page-end/B-008-calendar-cut-off-at-page-end.md) | The calendar's top is cut off at the end of the Transactions page (desktop) | High | Done |
| [B-009](changes/bugfixes/B-009-gap-under-note/B-009-gap-under-note.md) | An empty gap under the Note while it is typed on the phone | Medium | Done |
| [B-010](changes/bugfixes/B-010-loose-toast-match-e2e/B-010-loose-toast-match-e2e.md) | The I-020 E2E test takes two "added" toasts for one (red CI on PR #75) | High | Done |
| [B-011](changes/bugfixes/B-011-calendar-picked-day-ring/B-011-calendar-picked-day-ring.md) | The picked day's black ring is broken in the Transactions calendar | Medium | Done |
| [B-012](changes/bugfixes/B-012-amount-hidden-under-keys/B-012-amount-hidden-under-keys.md) | The amount stays half hidden under the phone keys when tapped | High | Done |
| [B-013](changes/bugfixes/B-013-toast-hidden-on-phone/B-013-toast-hidden-on-phone.md) | The "saved" toast can't be seen on the phone | Medium | Done |
| [B-014](changes/bugfixes/B-014-gap-under-note-suggestions/B-014-gap-under-note-suggestions.md) | An empty gap under the Note's suggestions on the phone | Medium | Done |
| [B-015](changes/bugfixes/B-015-e2e-day-after-midnight-kyiv/B-015-e2e-day-after-midnight-kyiv.md) | Two E2E tests fail in CI between midnight and 02:00 in Kyiv (red CI on PR #78) | High | Done |
| [B-016](changes/bugfixes/B-016-e2e-browser-install-hangs/B-016-e2e-browser-install-hangs.md) | CI's E2E job hangs 10–20 minutes installing the browser when Ubuntu's package mirrors are down, then fails without a test | High | Done |
| [B-017](changes/bugfixes/B-017-flaky-ci-unit-tests/B-017-flaky-ci-unit-tests.md) | Two frontend unit tests fail on CI's `develop` runs that passed on their PRs (the Filters sheet drops its picks for a moment as it closes) | Medium | Done |
| [B-018](changes/bugfixes/B-018-e2e-cleanup-digit-tags/B-018-e2e-cleanup-digit-tags.md) | The E2E clean-up leaves test accounts whose tag has digits (`e2e-i024-shots-…`): 51 left in the `dev` database | Medium | Done |
| [B-019](changes/bugfixes/B-019-flaky-family-privacy-test/B-019-flaky-family-privacy-test.md) | A Family privacy unit test fails on CI's release run: it looks inside a fold that is still opening (fixed in the release PR #96) | High | Done |
| [B-020](changes/bugfixes/B-020-theme-switch-scroll-jump/B-020-theme-switch-scroll-jump.md) | Changing the theme scrolls the More page to the middle on the phone | Medium | Done |
| [B-021](changes/bugfixes/B-021-amount-digits-out-of-sight/B-021-amount-digits-out-of-sight.md) | The digits typed past the amount's width can't be seen (calculator) | High | Done |
| [B-022](changes/bugfixes/B-022-sidebar-user-row-misaligned/B-022-sidebar-user-row-misaligned.md) | The name and the icon buttons are not aligned at the bottom of the sidebar (desktop) | Medium | Done |
| [B-023](changes/bugfixes/B-023-fold-hover-corners/B-023-fold-hover-corners.md) | A fold's hover is rounded on every corner inside a card whose cells are square (Family privacy) | Low | Done |
| [B-024](changes/bugfixes/B-024-family-test-expects-used-link-gone/B-024-family-test-expects-used-link-gone.md) | A Family E2E test expects a used invite link to be gone, but I-032 lists it (fixed in the release PR #98) | High | Done |
| [B-025](changes/bugfixes/B-025-cleanup-timeout-after-big-runs/B-025-cleanup-timeout-after-big-runs.md) | The E2E clean-up times out after a big run and leaves test accounts in `dev` (found by I-033) | Medium | Done |
| [B-026](changes/bugfixes/B-026-family-privacy-test-fold-leftover/B-026-family-privacy-test-fold-leftover.md) | One more Family privacy unit test looks inside a fold that is still opening, missed by B-019 (found by I-033) | High | Done |
| [B-027](changes/bugfixes/B-027-invite-link-groups-on-people/B-027-invite-link-groups-on-people.md) | The People page's invite links lost their groups: only the Family page was meant to drop them (I-032) | Medium | Done |
| [B-028](changes/bugfixes/B-028-smoke-test-signed-out/B-028-smoke-test-signed-out.md) | The smoke test "the app opens on Transactions" can't pass on production: it runs signed out there (found by F-026) | Low | Done |
| [B-029](changes/bugfixes/B-029-settings-switch-height/B-029-settings-switch-height.md) | Settings: the Theme switch is taller than the app's pill switch (71 px, not 52): it stretches to its title's height (found in F-033's prototype, 2026-11-16) | Low | Done (in F-033) |
| [B-030](changes/bugfixes/B-030-date-dependent-unit-tests/B-030-date-dependent-unit-tests.md) | Unit tests that fail on some dates because they depend on today's date: two since December 2026 (the Jars page's monthly pace, the Reports link to Rent), more in January 2027 and later (Reports, Transactions, report), and a racy Accounts check (found in I-036's checks, 2026-12-02) | High | Done |
| [B-031](changes/bugfixes/B-031-aspnetcore-security-update/B-031-aspnetcore-security-update.md) | The backend doesn't build: ASP.NET Core Identity 10.0.14 has a known vulnerability (GHSA-47j5-f64q-w7xc), and NuGet's audit warning is an error; the packages move to 10.0.16 (found in I-041's CI, 2026-12-10) | High | Done |
| [B-032](changes/bugfixes/B-032-saved-money-ignores-overspending/B-032-saved-money-ignores-overspending.md) | The month's saved money "left of budgets" ignores overspending and spending outside the plan, so spent money can go into jars; it becomes the total − all spending (budget flow review, 2026-12-11) | High | Done |
| [B-033](changes/bugfixes/B-033-family-month-income/B-033-family-month-income.md) | The family's month shows "Income so far: 0 ₴" though the family received money, and its saved money has no "income − expenses": the family's month never reads income (owner, 2026-12-12) | High | Done |
| [B-034](changes/bugfixes/B-034-phone-budget-scroll-stuck/B-034-phone-budget-scroll-stuck.md) | On a phone the Budget page can't be scrolled back up from its bottom: a swipe on *How the … is planned* or *Spent outside the plan* doesn't reach the page since I-047 put them in a scroll area (owner, 2026-12-14) | High | Done |
| [B-035](changes/bugfixes/B-035-budget-taxes-row-opens-nothing/B-035-budget-taxes-row-opens-nothing.md) | Clicking *Taxes* on the Budget page opens nothing (owner, 2026-12-19) | High | Done |
| [B-036](changes/bugfixes/B-036-same-name-accounts-in-taxes/B-036-same-name-accounts-in-taxes.md) | Accounts with the same name in different currencies ("Mono" in ₴ and in $) can't be told apart in the tax settings (owner, 2026-12-19) | Medium | Done |
| [B-037](changes/bugfixes/B-037-income-tax-in-hryvnias/B-037-income-tax-in-hryvnias.md) | The tax under an income has the hryvna sign on a dollar account ("Tax 6%: 80 ₴" for $1 330); it should be in the account's currency (owner, 2026-12-24) | High | Done |
| [B-038](changes/bugfixes/B-038-tax-payment-from-dollar-account/B-038-tax-payment-from-dollar-account.md) | The text under *Paid from* for a tax payment from a dollar account compares the dollars with the hryvnia reserve without converting them; the saved payment is right (found while fixing B-037, 2026-12-24) | Medium | Done |
| [B-039](changes/bugfixes/B-039-changed-tax-payment-counted-twice/B-039-changed-tax-payment-counted-twice.md) | When a saved tax payment is opened to be changed, the text under *Paid from* takes it off the reserve a second time; the saved money is right (found by the reviewer of B-038, 2026-12-24) | Medium | Done |
| [B-040](changes/bugfixes/B-040-unsteady-jars-and-family-tests/B-040-unsteady-jars-and-family-tests.md) | Two tests sometimes fail: a jars timer still runs after its page is gone (it turned CI on `main` red), and the phone's + menu folds by itself when it is tapped right after the app opens (the family's month test) (2026-12-25) | High | Done |
| [B-041](changes/bugfixes/B-041-form-closes-on-a-swipe/B-041-form-closes-on-a-swipe.md) | On the phone a swipe inside the transaction form closes it and what was typed is lost; it should close only by a swipe from its very top (owner, 2026-12-25) | High | Done |
| [B-042](changes/bugfixes/B-042-category-list-without-room/B-042-category-list-without-room.md) | On a low desktop window the category list opens with no room for its rows, so none can be clicked; it also fails the family's month E2E test (found in B-041's run, 2026-12-26) | Medium | Done |
| [B-043](changes/bugfixes/B-043-currency-list-without-room/B-043-currency-list-without-room.md) | On a low desktop window the currency list opens under its field with little or no room for its rows, as the category list did in B-042 (found in B-042's review, 2026-12-26) | Medium | Done |
| [B-044](changes/bugfixes/B-044-sign-in-refused-after-sign-out/B-044-sign-in-refused-after-sign-out.md) | Signing in right after signing out can be refused ("Couldn’t sign you in"), every time on a slow connection: the app sends the old antiforgery token before the new one has come (found in F-041’s run, 2026-12-31) | Medium | Done |
| [B-045](changes/bugfixes/B-045-earlier-money-in-jars-over-budget/B-045-earlier-money-in-jars-over-budget.md) | 🎨 Money earned in earlier months and put into jars counts against this month, so the month looks far over its budget (owner, 2027-01-01) | High | Done |
| [B-046](changes/bugfixes/B-046-no-saved-money-into-jars/B-046-no-saved-money-into-jars.md) | A month that ended can't put its saved money into a jar after earlier money went into jars in it (owner, 2027-01-01; same cause as B-045, fixed with it) | High | Done |
| [B-047](changes/bugfixes/B-047-jar-error-flashes-on-save/B-047-jar-error-flashes-on-save.md) | Saving a jar's *Put in* or *Take out* shows an error for a moment, though the money is saved (owner, 2027-01-01) | Medium | Done |
| [B-048](changes/bugfixes/B-048-slip-figures-overlap-on-phone/B-048-slip-figures-overlap-on-phone.md) | On a phone the Budget slip's two big figures overlap and the line under *Spent* is cut off with six-digit amounts (found in the owner's screenshot, 2027-01-01) | Medium | Done |
| [B-049](changes/bugfixes/B-049-enter-twice-moves-jar-money-twice/B-049-enter-twice-moves-jar-money-twice.md) | Enter pressed twice in a jar's *Put in* or *Take out* moves the money twice; the transaction form saved twice too (found in B-047's review, 2027-01-01) | High | Done |
| [B-050](changes/bugfixes/B-050-taxes-jar-empty-with-dollar-account/B-050-taxes-jar-empty-with-dollar-account.md) | The Taxes jar is empty though the month set taxes aside, when the taxed account is in dollars; *Free to spend* is too big by the taxes (owner, 2027-01-01) | High | Done |
| [B-051](changes/bugfixes/B-051-taxes-jar-offered-for-saved-money/B-051-taxes-jar-offered-for-saved-money.md) | The Taxes jar is offered in *Put into jars*, *Plan a jar* and *To a jar*, though money can't go into it: an amount for it stops the whole save, and money moved into it is no longer set aside (found in the check of PR 177, 2027-01-01) | High | Done |
| [B-052](changes/bugfixes/B-052-saved-money-form-too-wide-on-phone/B-052-saved-money-form-too-wide-on-phone.md) | The form "saved money into jars" is 8 px wider than a phone and moves sideways (found in the check of PR 177, 2027-01-01) | Low | Done |
| [B-053](changes/bugfixes/B-053-saved-money-missing-in-its-months-plan/B-053-saved-money-missing-in-its-months-plan.md) | A finished month's plan doesn't count its saved money put into jars, so it is offered again, and the next month's plan counts it (found in the check of PR 177, 2027-01-01) | High | Done |
| [B-054](changes/bugfixes/B-054-taxes-counted-as-left/B-054-taxes-counted-as-left.md) | Money set aside for taxes counts as left of the month's budget and as money in jars in its saved money (owner, 2027-01-02) | High | Done |
| [B-055](changes/bugfixes/B-055-family-jar-icon-lost-in-fill/B-055-family-jar-icon-lost-in-fill.md) | 🎨 A family jar's icon is lost in your part of the jar when it is filled high (owner, 2027-01-02) | Medium | Done |
| [B-056](changes/bugfixes/B-056-tax-money-on-hryvnia-account/B-056-tax-money-on-hryvnia-account.md) | The tax money lies on a hryvnia account though most of the taxed income comes to a dollar one; the hryvnia account warns of jar money spent (owner, 2027-01-02) | High | Done |
