---
name: design-screen
description: Design or review a screen or component for Pup Budget Planner — the 3 prototypes on the design canvas every 🎨 backlog item needs, a revision of a chosen variant, or a critique of an existing prototype or page. Use before writing any canvas prototype or UI component styles.
---

# Designing a screen for Pup Budget Planner

Models drift to the statistical average of the web: system/Inter type, indigo buttons, identical rounded
cards, all-caps labels, fade-up on everything. This skill exists to stop that and to make screens that feel
like *this* app. Follow the steps in order; don't write a prototype before step 3.

Prototypes are **rounds on the design canvas, drawn from the app's own parts** (I-055, ADR 0044), so the owner sees
the real UI with only the new part added, never a hand-drawn copy of it. How to ask on the canvas is in the
`canvas-first` skill and `show_round`'s description; this skill says what to draw.

## 1. Read first

- `docs/PRODUCT.md` (who, what, business rules), `docs/DESIGN_RULES.md` (section 1 "Custom rules" wins over
  everything, including this skill), the change's description file, and the "Screen decisions" table.
- Storybook's *Design system / Foundations* and *Components* (`frontend/src/shared/design-system/`), `theme.ts`,
  and the stories of the screen being changed (`frontend/src/**/*.stories.tsx`): what exists is reused as it is.

## 1a. Look at references

Before the brief, see how others solve this screen — don't invent from the average:

- **Mobbin** (mobbin.com): search the pattern ("add expense", "transaction list", "sign in", "bottom sheet")
  and well-made finance apps.
- Other examples open on the internet: design galleries, product sites, app store screenshots.
- Only what opens without the owner's sign-in. No banking apps, no Claude's UI, nothing that needs the
  owner's account — and don't ask the owner to sign in anywhere for references.
- Write down 3–6 references in the change's description file ("Design" section): link — what we take from it
  (a layout, an interaction, a detail). Take ideas, not a copy of someone's look.

## 2. Brief (write it down, 5 lines)

- **Who and when:** a Kyiv couple. Daily: entering an expense on the phone in a few seconds, often one-handed,
  replacing Monefy. Monthly: reading the yearly table on a desktop, replacing their Google Sheet.
- **The one job of this screen**, and what the user must see first.
- **The subject's world** — where distinctive choices come from: hryvnia notes and coins, receipts, bank
  cards (Monobank, PrivatBank), the spreadsheet they have kept for years, a household ledger. Not puppies:
  "Pup" is a nickname (пуп → пупик).
- **One feeling** the screen should leave (e.g. "calm and in control", "quick and done").
- If any of this is unclear, ask the user before designing.

## 3. Plan from the design system before any markup

The app's look is set: colors, type (Unbounded 300 + Manrope 400/500), radius, spacing, icons and every kind of
element are in `theme.ts` and *Design system* in Storybook. Write a compact plan and show it:

- **What is reused:** the screen, components and design-system elements the new part is made of.
- **What is new:** only the part this change adds, made from Mantine and the theme's tokens. Amounts keep their
  treatment: tabular figures, true minus sign (−), currency placement per DESIGN_RULES §5.
- **A new token** (a color, a size, an element kind) only when the change can't be built without it: name it,
  say why, and show it in the prototype with a theme override inside the prototype's folder.
- **Motion:** one moment that explains a change (e.g. a balance updating after save). Nothing else moves.
- **The bold element:** the one memorable thing on this screen. Spend boldness there; keep the rest quiet.

Then run the **slop check** (below) against the plan, revise, and say what you changed and why.

## 4. Three variants = three directions

The 3 prototypes differ in *direction* (layout, interaction, density, what comes first), all in the app's look.
Give each a one-line thesis, e.g. "a dropdown under the field" vs "pills by the keys" vs "from your receipts".
At least one variant takes a real, justified risk.

Build each as a **canvas prototype** and show the three in one round (`show_round`, project
`pup-budget-planner`, the change's canvas, e.g. `f039-fop-taxes`; `prototypeProject` is the `frontend/` folder),
as `Options` with a preview each, your recommendation first and preselected:

- One TSX file per variant with a default export: the **real screen** the change is on, the way its own stories
  render it (e.g. the Budget page with `MockFetch`, its routes and the test data in
  `src/features/budget/BudgetPage.stories.tsx`), plus the new part. Imports reach the app as `../../src/…`
  (the canvas builds the file in `frontend/.fafytib-stage/<id>/`). The stage file
  (`frontend/.storybook/fafytib-stage.tsx`) already gives the app's providers, fonts, i18n and light / dark.
- **Never edit the app's files** for a prototype. A component that needs to work differently is copied into the
  prototype's file and changed there. Shared fake data is imported from the stories' test data; data of the
  round's own goes in `prototypeShared`.
- Its states (a tab, an opened row, a form) are reached inside it by clicking, the way the app does it. A state it
  can't reach (loading, error) is its own prototype only when the question is about that state.
- Width: `phone` for what is used on the phone (most of Pup), `desktop` or `window` for the desktop month
  column, reports and tables; drafts wider than a phone go in `layout="switch"`.
- A part Pup doesn't have is drawn from `theme.ts` tokens in the file and listed in `proposed` with why.
- Plain English text is fine in a prototype (no i18n keys yet); the canvas lints it with the app's ESLint.
- The description file names the canvas (`fafytib://canvas/pup-budget-planner/<canvas>`) and each round's question.

The owner answers on the canvas and presses Send. Their note often says more than the pick and wins over it.
Earlier changes' prototypes stay as they are: HTML before I-021, Storybook stories from I-021 to I-055.

## 5. Verify by looking, not guessing

- Before the round goes on the canvas, build each prototype the way the canvas does and run the Playwright + axe
  design check on it, in `frontend/`: write the file outside the repo (the scratchpad), then
  `npm run canvas:build -- <prototype.tsx>` and `npm run design:check -- test-results/canvas/<name> …`. The check
  draws it in a page with no web origin, as the canvas does (no cookies or localStorage there; the stage gives it
  stand-ins), and lists any alert the prototype shows: a fake API that didn't answer shows "Couldn't load …".
  (it draws the prototype in light and dark through its stage and names the screenshots after it; Storybook stories,
  HTML files and pages of the running app work too: `http://localhost:5173/<page>`, with `--storage <state.json>` when
  signed in). It covers 360/375/768/1024/1440 px, light and dark, every page and state: overflow, touch targets ≥ 44 px on
  the phone, icon scale 16/20/24, clipped text, overlapping floating elements, WCAG AA contrast and other axe
  rules, visible focus, console errors. It exits with 1 when anything is found; the report with screenshots is
  `frontend/test-results/design-check/report.html`. Don't trust a clean run you haven't seen fail once.
- **Look at the screenshots** (375 and 1440 px, light and dark), and zoom into nav items, buttons and list rows
  to check icon/text alignment and type weight. Critique each against the slop check and the brief; fix and
  re-check. Watch CSS specificity: a reset can silently override component colors.
- Read every label on every button, in every state and scheme, and check that names and titles are whole at
  default sizes. The first F-010 build shipped a primary button whose text was invisible and an app name cut
  off in the sidebar — the owner found both by hand. Showing a variant means you have seen it is clean.
- For interaction patterns (collapsing a sidebar, sheets, menus), look at how well-made apps do it (Mobbin,
  open examples on the internet) before inventing one.
- The same look-check applies when the chosen design is built in the app: before every commit that changes
  UI, run the E2E tests and look at Playwright screenshots of the changed screens.

## 6. Present and record


Show the round on the canvas; send the screenshots in chat only when the owner asks for them.

When the owner picks a variant with changes, or a mix, build it as one **final prototype**, verify it as in
step 5, and show it in a round whose Send says **Approve** (`send.word: "approve"`). Repeat until they approve it,
on the canvas or in so many words. Picks sent with plain Send or comments on a round are **not** approval: never
start the implementation, backend or frontend, on them. Then record the approved prototype, the date and the canvas
round in the change file (`Approved` row) and in
DESIGN_RULES "Screen decisions"; add any new lasting rule to "Custom rules". Describe the final prototype in words in
the change file. Never commit screenshots (I-034): they go to the user in chat; the design check's own stay in the
git-ignored `frontend/test-results/`.

Nothing to delete when the change is built: the prototypes live in the canvas library. The real screen gets its
stories as every screen does.

## Slop check

Treat each item as a defect unless the brief clearly justifies it:

- Indigo / violet / purple as the primary color by default; purple-to-blue gradients; gradient washes.
- System font, Inter or Roboto chosen "because it's safe"; one weight and size for everything; heavy bold
  everywhere (the owner found 600–700 weights on most text too bold).
- The component library's default look: Mantine (or any kit) with stock spacing, radius, borders and
  components, only recolored. Plain and "too simple" is a defect too, not a safe choice.
- Icons and text not optically aligned (different center lines, uneven gaps) in nav items, buttons and rows —
  check this in zoomed screenshots, the automated check can't see it.
- Identical rounded cards with one radius and the same grey shadow; cards inside cards; a row of 3 stat cards
  by reflex.
- Tracked ALL-CAPS eyebrow labels, middle-dot meta strings ("Bank · Note"), monospace labels, arrows
  appended to links, one accented word in a heading, 01/02/03 on things that are not a sequence.
- An icon in a tinted circle on every list row; emoji as icons; paw or dog imagery.
- Fade-and-slide-up on every block, hover lift on every card, bounce or elastic easing.
- Grey text on colored backgrounds; pure #000 / #fff where a tinted neutral fits; low-contrast "muted" text.
- Copy tells: "Submit", "Something went wrong", apologetic or clever copy instead of clear copy.
- **The test:** would someone glance at it and say "an AI made this"? If yes, it is not done.

## Do instead

- Make the money the hero: big, well-set numbers with tabular figures, clear sign and currency.
- Respect the spreadsheet heritage: density and alignment where the user reads numbers (reports, lists).
- Let color carry meaning (income, expense, transfer, the active section), not decoration.
- Use structure (alignment, grouping, typographic hierarchy) before boxes, borders and shadows.
- Write copy from the user's side, in sentence case: "Add expense", "Couldn't save — check the amount".
