# I-058 · A menu that's easier to find your way in

| | |
|---|---|
| Type | Improvement |
| Milestone | M1 — Authentication & app shell (the app shell) |
| Priority | Medium (proposed; owner to confirm) |
| Status | Todo |
| Branch | `improvement/I-058-menu-order` |
| Design | 🎨 3 variants on the design canvas required (the sidebar and the phone's tab bar and More; today's look is one option) |
| Approved | — |

## Goal

"Rearrange app menu to be user-friendly" (owner, 2026-12-18). The menu grew one item at a time: today the sidebar is
one flat list of nine (ten for the admin): Transactions, Budget, Jars, Accounts, Taxes, Reports, Categories, Family,
Settings, then People (`frontend/src/app/shell/sections.ts`). Things used every day sit among things set up once, and
on the phone Budget, Jars and Taxes hide under More while the tab bar has Transactions, Accounts and Reports.

## Acceptance criteria
- [ ] The sidebar's items are in an order the owner approved, grouped by what a person does (for example: day to day,
      planning, setting up), with what's used most at the top.
- [ ] The phone's tab bar and More follow the same idea: the most used places in the bar, the rest under More in the
      same groups.
- [ ] Every place stays reachable in one or two taps; no page is renamed or removed unless the owner decides so.
- [ ] The admin's People stays last, under its line.
- [ ] The sidebar folded to icons still reads well (groups by spacing or lines, no cut-off labels).

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | Groups | **Money:** Transactions, Accounts · **Plan:** Budget, Jars, Taxes · **See:** Reports · **Set up:** Categories, Family, Settings. Variants: with group titles, with lines only, a flat list in a new order |
| 2 | The phone's tab bar | Transactions, Budget, Accounts + More (Budget is used daily since F-033); Reports under More. A variant keeps today's bar |
| 3 | Settings and Family | Down at the bottom, next to the person's name, as many apps do |
| 4 | Names and icons | Unchanged, unless a variant shows a clearer name |

## Tasks
- [ ] Owner answers the questions and confirms the priority.
- [ ] References (Mobbin: "sidebar", "navigation", "tab bar", "more menu"; budgeting and banking apps' open sites and
      store screenshots).
- [ ] 3 variants on the canvas `i058-menu-order`, Playwright-checked; owner picks; final prototype approved.
- [ ] Frontend: `sections.ts` order and groups, the sidebar (open and folded), `PhoneBars` and More; i18n texts for any
      group titles; DESIGN_RULES' navigation part updated.
- [ ] Tests: unit and E2E that rely on the menu's order or the tab bar's places updated; screenshots at 375 and
      1440 px, light and dark, sidebar open and folded, admin and not.

## Design
References: — · Design canvas: `fafytib://canvas/pup-budget-planner/i058-menu-order` · Chosen variant: — ·
Final prototype approved: —

## Tests
- Unit: —
- E2E (Playwright): —
- Screens checked in Playwright screenshots (phone / desktop, light / dark): —

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056 and I-057; built on its own branch after approval.
- Earlier choices it revisits: F-010 (the app shell), I-030 (the phone's + and More), F-033 (Budget under More so
  "Transactions" isn't cut at 375 px: a variant with Budget in the bar must check this).
