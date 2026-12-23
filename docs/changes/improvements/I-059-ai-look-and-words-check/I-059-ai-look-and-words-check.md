# I-059 · Check the UI and the texts for the made-by-AI look and wording

| | |
|---|---|
| Type | Improvement |
| Milestone | — (the whole app) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-059-ai-look-and-words-check` |
| Design | 🎨 The findings and proposed fixes go on the design canvas for the owner's rulings (no new screens) |
| Approved | 2026-12-22: *Approve* on the canvas `i059-ai-look-and-words-check`, round 4 (the list of fixes approved in round 3) |

## Goal

"Plan the AI slop UI and wordings check" (owner, 2026-12-18). Go over the app's pages and texts again and find what
looks or reads as made by AI: generic, default-library looks, filler words, stiff or over-explained wording. Fix what
the owner rules on. I-055 did the first such pass (2026-12-16); pages and texts added since, such as F-039's Taxes
page, have not had one.

## Acceptance criteria
- [x] Every page and state (phone and desktop, light and dark) and every text in `en.json` and the server's messages
      shown on pages is checked against `docs/DESIGN_RULES.md` (its words rules and list of AI tells) and the
      Fafytib Design guidance.
- [x] The findings, each with a proposed fix, are shown on the canvas; the owner rules on each (fix, keep, or change).
- [x] The fixes the owner approved are made; tests that check the old texts or looks are updated.
- [x] New rulings go into `docs/DESIGN_RULES.md`, and where a check can catch them, into the lint checks (ADR 0045).
- [x] The counts of old finds (`eslint-suppressions.json`, `style-baseline.json`) go down where fixes allow.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | The whole app, or only what's new since I-055? | The whole app: the rules have grown, and a second look catches what the first missed |
| 2 | A recurring check? | Decide at the end: a check before each 🎨 change's PR (in the reviewer agent) may make this pass unneeded later |

## Tasks
- [x] Scope: the whole app; priority Medium, as proposed (the owner answered on the whole app's finds).
- [x] Look pass: every page and state looked at against the rules; the finds are in [look.md](look.md) (2026-12-22).
- [x] Words pass: every text read against the words rules; the finds are in [texts.md](texts.md) (2026-12-22).
- [x] Canvas `i059-ai-look-and-words-check`: the findings with before / after; owner's rulings; Approve for the fixes.
- [x] Fixes, tests updated, DESIGN_RULES and checks updated.
- [x] Screenshots of the changed screens at 375 and 1440 px, light and dark.

## Design
Design canvas: `fafytib://canvas/pup-budget-planner/i059-ai-look-and-words-check` · Round 1 (2026-12-22, answered):
the scrolled slip on the phone, load errors, the empty pages' words, the name of the money kept for taxes · Rulings: in
[look.md](look.md) and [texts.md](texts.md) · Round 2 (2026-12-22, answered): weekend days, where a typed
amount starts, the stiff messages, the odd lines · Round 3 (2026-12-22, answered: another round first): a month with no budget, a
mistake in the category forms, the spelling, and all the fixes together · Round 4 (2026-12-22, **approved**): every
empty page on the desktop, its words in the middle

## Tests
- Unit: the calendar has no weekend look, the income's note example, a list that couldn't load on People and Invite
  links; the old texts updated in the tests that check them
- E2E (Playwright): the scrolled slip's arrow is whole at 360, 375 and 412 px (`transactions.spec.ts`); old texts updated
- Screens checked in Playwright screenshots (phone / desktop, light / dark): 16 states, 2026-12-22

## Notes
- The counts of old finds stay: no fix touched a counted one.
- Found while building, not in the approved list: the jar, tax, family and Settings name forms still show a mistake in
  Mantine's own look (red typed text, no icon). Left for the owner to decide.
- The empty states of Categories, People's search and Invite links are in the middle too, by the owner's "all pages".
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056 – I-058; built on its own branch after approval.
- The first pass: I-055 (rounds 6–11 on the canvas *Prototypes on the canvas*; `look.md`, `texts.md` in its folder).
