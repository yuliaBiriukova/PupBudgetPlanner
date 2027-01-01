# Roadmap

MVP first, deployed and usable by our family; then expand. Each milestone ends with a working app.
Releases happen by merging `develop` into `main` (the only deployed branch).
Feature details are in [BACKLOG.md](BACKLOG.md) and [changes/](changes/).

## MVP

| # | Milestone | Features | Outcome | Status |
|---|-----------|----------|---------|--------|
| M0 | Foundation | F-001 – F-009 | Repo, docs, scaffolded backend + frontend, Storybook, Playwright, CI, hello world deployed to Render + Neon | Done |
| M1 | Authentication & app shell | F-010 – F-013, F-028 | Sign up / sign in (email + password, Google), app layout & navigation, default categories; invite-only sign-up while the app is for family and friends | Done |
| M2 | Accounts & categories | F-014 – F-016 | Accounts with opening balances and balances overview, categories view, settings | Done |
| M3 | Transactions | F-017 – F-020 | Quick add expense / income / transfer (incl. currency exchange), list, edit, delete; NBU rates | Done |
| M4 | Reports | F-021 – F-022 | Monthly and yearly reports like the spreadsheet, in the report currency | Done |
| M5 | Categories & family | F-029, F-023 – F-024, F-030 | Add / rename / reorder / remove categories and groups; create family, invite link, member and combined views; each person decides what the family sees of their money | Done (F-029, F-023, F-024, F-030, I-006) |
| M6 | MVP release | F-025 – F-026 | PWA, polish, launch | Done (released 2026-11-14) |

## After MVP

| # | Milestone | Outcome |
|---|-----------|---------|
| M7 | Budgets | A monthly budget (a total, groups and categories): plan each month, see what's left on a Budget page, when adding an expense and on Transactions; a reminder on the 1st (F-033, done); saving jars for goals, filled from the month's plan and its savings (F-034, done); follow-ups from the budget flow review: the month's budget in its own currency and required, jar money out of the month's left, spending jar money without overspending the month, honest saved money (I-042, I-044, B-032, I-043, I-053 done; F-038 dropped for I-053); the month column's layout and its lists' grab bars, what's left after planned jars, a ФОП's taxes, the family's month's income, income added to the budget, over-planning as a warning, free money (B-033, I-050, I-047, I-052, I-051, I-049, F-039 done; I-048 dropped); the desktop's left column at its own height, in the page's scroll, instead of the grab bars (I-057, done) |
| M8 | Email | Resend: email confirmation, password reset, invitations by email |
| M9 | Privacy & categories | Delete my account (F-027, done); a privacy policy page (F-031, done); a generic default set for new people (F-032, done; names updated in I-040, done) |
| M10 | Data import | Spreadsheet history 2025–2026 (F-040, done) |
| M11 | Insights | An account's history with the balance after each transaction (F-043), dashboard with charts, Excel export |
| M12 | Localization | Ukrainian UI |
| M13 | Automation | Monobank API auto-import of card transactions |
| M14 | Family planning | Family categories every member shares (F-035, done), a family budget for the month (F-036, done), family jars for shared goals (F-037, done); the family's spending outside the plan on its Budget page (I-046, done); deleting the family's month plan (I-045, done) |
| M15 | Onboarding | A short guide that shows a new person how the app works and where to start (F-041, done); a user manual (F-042) |

Order after the MVP will be agreed when we get there.
