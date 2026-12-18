# I-059 · Check the UI and the texts for the made-by-AI look and wording

| | |
|---|---|
| Type | Improvement |
| Milestone | — (the whole app) |
| Priority | Medium (proposed; owner to confirm) |
| Status | Todo |
| Branch | `improvement/I-059-ai-look-and-words-check` |
| Design | 🎨 The findings and proposed fixes go on the design canvas for the owner's rulings (no new screens) |
| Approved | — |

## Goal

"Plan the AI slop UI and wordings check" (owner, 2026-12-18). Go over the app's pages and texts again and find what
looks or reads as made by AI: generic, default-library looks, filler words, stiff or over-explained wording. Fix what
the owner rules on. I-055 did the first such pass (2026-12-16); pages and texts added since, such as F-039's Taxes
page, have not had one.

## Acceptance criteria
- [ ] Every page and state (phone and desktop, light and dark) and every text in `en.json` and the server's messages
      shown on pages is checked against `docs/DESIGN_RULES.md` (its words rules and list of AI tells) and the
      Fafytib Design guidance.
- [ ] The findings, each with a proposed fix, are shown on the canvas; the owner rules on each (fix, keep, or change).
- [ ] The fixes the owner approved are made; tests that check the old texts or looks are updated.
- [ ] New rulings go into `docs/DESIGN_RULES.md`, and where a check can catch them, into the lint checks (ADR 0045).
- [ ] The counts of old finds (`eslint-suppressions.json`, `style-baseline.json`) go down where fixes allow.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | The whole app, or only what's new since I-055? | The whole app: the rules have grown, and a second look catches what the first missed |
| 2 | A recurring check? | Decide at the end: a check before each 🎨 change's PR (in the reviewer agent) may make this pass unneeded later |

## Tasks
- [ ] Owner confirms the scope and the priority.
- [ ] Look pass: screenshots of every page and state, looked at against the rules; list of findings.
- [ ] Words pass: every text against the words rules; list of findings.
- [ ] Canvas `i059-ai-look-and-words-check`: the findings with before / after; owner's rulings; Approve for the fixes.
- [ ] Fixes, tests updated, DESIGN_RULES and checks updated.
- [ ] Screenshots of the changed screens at 375 and 1440 px, light and dark.

## Design
Design canvas: `fafytib://canvas/pup-budget-planner/i059-ai-look-and-words-check` · Rulings: —

## Tests
- Unit: —
- E2E (Playwright): —
- Screens checked in Playwright screenshots (phone / desktop, light / dark): —

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-056 – I-058; built on its own branch after approval.
- The first pass: I-055 (rounds 6–11 on the canvas *Prototypes on the canvas*; `look.md`, `texts.md` in its folder).
