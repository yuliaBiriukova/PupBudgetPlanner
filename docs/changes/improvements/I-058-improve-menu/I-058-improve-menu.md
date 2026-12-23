# I-058 · Improve the menu

| | |
|---|---|
| Type | Improvement |
| Milestone | M1 — Authentication & app shell (the app shell) |
| Priority | Medium (owner confirmed on the canvas, round 1, 2026-12-21) |
| Status | Done |
| Branch | `improvement/I-058-improve-menu` |
| Design | 🎨 3 variants on the design canvas required (today's look is one option) |
| Approved | 2026-12-21: final prototype approved on the canvas `i058-improve-menu`, round 8 (Approve) |

## Goal

"Rearrange app menu to be user-friendly" (owner, 2026-12-18). Make the app's menu easier to use: the sidebar on the
desktop, and the tab bar and More on the phone.

What exactly changes is not decided yet. The owner and Claude discuss it when work on this change starts (owner,
2026-12-18), then the variants go on the canvas.

What to change (owner, canvas `i058-improve-menu`, round 1, 2026-12-21):
- **Desktop sidebar:** the order of the pages, grouping them, and fewer pages in the list (some move elsewhere).
  How the list looks and the bottom row (name, theme, Sign out) stay.
- **Phone:** which pages sit in the tab bar, and the order of the pages under More. How More looks and the round
  add button stay.

Sidebar (owner, canvas round 2, 2026-12-21): **Setup pages under your name.** The list has the daily pages
(Transactions, Budget, Accounts, Jars, Reports, Taxes); Categories, Family, People and Settings open from your name,
with Settings last. Notes: it must be clear that the name opens a menu, and the theme switch moves out of the bottom row.

Round 3 (2026-12-21): the theme switch goes **into the name's menu** (a Dark theme switch at its top; the Settings
page keeps its Theme section). For what shows the name opens a menu, arrows after the name were picked for now, with
"propose other versions".

Round 4 (2026-12-21): **a card with your name and email** at the sidebar's bottom opens the menu, and **Sign out moves
into the menu**, at its end. Options for the card's menu toggle (its icon) come next.

Round 5 (2026-12-21): **an arrow that turns** (up, down while the menu is open). Notes on the card: no border, no
corners, no email; so the row is plain: your initial, your name and the arrow.

Round 6 (2026-12-21): the phone's tab bar shows **Transactions, Budget, Accounts** and More (Reports moves under
More). Note on the sidebar: "I don't like the hover for menu items and the new menu", so the name's menu gets new
versions next, its rows with the list's own look and hover.

Round 7 (2026-12-21): the name's menu is **a panel over the list**, as wide as the name's row, its rows in the list's
own look and hover (icons on the list's axis), the name's row with the list's round corners.

Round 8 (2026-12-21): the final prototype, the sidebar and the phone, **approved** with no notes.

## Acceptance criteria
Desktop sidebar:
- [x] The list holds the daily pages, in this order: Transactions, Budget, Accounts, Jars, Reports, Taxes.
- [x] The bottom row is your name's row: your initial, your name and an arrow pointing up, with the list's round
      corners and hover. It has no theme button and no Sign out button of its own.
- [x] Clicking the row opens a panel above it, as wide as the row, and the arrow turns down. The panel holds a
      *Dark theme* row with a switch, a line, Categories, Family, People (the admin only) and Settings, a line, and
      Sign out. Its rows look and hover like the list's, their icons on the list's axis.
- [x] *Dark theme* switches the theme and leaves the panel open; a page row opens its page and closes the panel;
      Sign out signs out. Escape or a click outside closes it. The keyboard moves through its rows.
- [x] On Categories, Family, People or Settings the name's row is marked as the open page (the edge bar).
- [x] In the rail the row is the initial alone (its name in a tooltip), and the panel opens to the right.
Phone:
- [x] The tab bar shows Transactions, Budget, Accounts and More.
- [x] More lists Jars, Reports and Taxes; a line; Categories, Family, People (the admin only) and Settings; a line;
      the *Dark theme* row with its switch and Sign out. *Install the app* stays first when shown. More's look, the top bar and the round
      add button stay as they are.
- [x] More is marked when the open page is one of its pages.

## Tasks
- [x] Discuss with the owner what to improve in the menu; owner confirms the priority (canvas round 1).
- [x] Write the acceptance criteria from the chosen drafts.
- [x] References (Mobbin and open sites).
- [x] 3 variants on the canvas `i058-improve-menu`, Playwright-checked; owner picks; final prototype approved.
- [x] Build, tests and screenshots (375 and 1440 px, light and dark).

## Design
References (Mobbin, 2026-12-21):
- Bonsai (web): the daily pages on top, Reports and Support kept at the bottom over the account. Taken: the setup
  pages at the bottom.
- Expensify (web): the list under short headings (Expense reports, Accounting, Insights). Taken: groups with headings.
- GitHub settings (web): small plain headings, no capitals. Taken: the heading style.
- N26, TradingView (iOS): four or five tabs, the last one opens the rest (TradingView's Menu). Taken: More stays last.

Design canvas: `fafytib://canvas/pup-budget-planner/i058-improve-menu` · Chosen variant: setup pages in a panel
over the list, opened from your name (rounds 2–7) · Final prototype approved: 2026-12-21 (round 8)

## Tests
- Unit: `AppLayout.test.tsx` (the daily list, your name marked on a setup page, the menu's rows, the theme switch
  keeping it open, a page closing it, Escape; the phone's tab bar, More's order with its two lines, More marked on a
  page under it); People, sign-out and install tests moved to the menu.
- E2E (Playwright): `e2e/nav.ts` opens a page as a person would (the list or your name's menu; the tab bar or More)
  and signs out; `shell.spec.ts` checks the panel over the list (as wide as the row, 40 px rows, icons on the list's
  axis, the arrow turning, the theme switch, Escape) and the rail's seven icons.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): the sidebar closed and open, a row under
  the mouse, Settings with your name marked, the rail's menu; the phone's tab bar and More.

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056, I-057 and I-059; built on its own branch after approval.
- The menu's pages are in `frontend/src/app/shell/sections.ts` (`DAILY_SECTIONS`, `setupSectionsFor`).
- Mantine gives every menu row the `menuitem` role, so the *Dark theme* row says "on" or "off" in words a screen
  reader reads. The panel's rows are 40 px, the list's height, not the app's 44 px menu rows (DESIGN_RULES §3).
- The owner's review of PR #158 (2026-12-22): the phone's theme row in More has the desktop's switch and its name,
  *Dark theme*, instead of *Dark mode* / *Light mode* (`shared/ui/SwitchMark`).
