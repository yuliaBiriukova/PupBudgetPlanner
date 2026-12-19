# I-055 · Prototypes on the design canvas, not in Storybook

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the working agreement, while M7 is built) |
| Priority | High |
| Status | Done |
| Branch | `improvement/I-055-prototypes-on-canvas` |
| Design | The design setup's first run: the look and words passes, rounds 6–11 on the canvas (no new screens); the checks, round 12 |
| Approved | 2026-12-16, the owner on the canvas (*Prototypes on the canvas*, round 2: "Approve with changes", note "Do the design setup now"); the look and word fixes 2026-12-16, round 11: Approve; the checks 2026-12-16, round 12: Approve |

## Goal

The owner asked: "when you create prototypes use canvas instead of storybook". Until now (I-021,
[ADR 0025](../../../decisions/0025-prototypes-in-storybook.md)) every design round was 3 prototype stories in
`frontend/src/prototypes/`, shown through Storybook links, and the owner answered in chat. From now on design rounds
go to the owner's **design canvas** (the Fafytib Design canvas): each round shows the drafts drawn live from the app's
own parts, and the owner picks, tunes and writes notes there, then presses Send.

The owner's rulings (canvas *Prototypes on the canvas*, 2026-12-16):

- Round 1: pressing **Approve** (or **Build**) on the canvas, on a round that shows the final prototype, is the
  owner's approval to build. The date is recorded as before.
- Round 1: the F-039 tax prototypes already made as Storybook stories move to the canvas.
- Round 2: the plan is approved, with the design setup done now, in this change, so canvas prototypes work in this
  project.
- Round 3: all of the setup in this change. Round 7: the made-by-AI look and words passes cover every page and text.
- Rounds 8–10: the rulings in [look.md](look.md) and [texts.md](texts.md). Round 11: **Approve** for all the fixes;
  the rulings are written into `docs/DESIGN_RULES.md`, not new rule files.
- Round 12: **Approve** for the checks ([ADR 0045](../../../decisions/0045-design-checks.md), `CLAUDE.md` → Checks); sizes
  stay typed by hand and odd ones are refused; no guard on `main`.

## Acceptance criteria

- [x] `CLAUDE.md`: prototypes are canvas rounds, not Storybook stories; Approve on the canvas counts as approval;
      the owner's questions on how something looks or works go on the canvas.
- [x] `docs/DESIGN_RULES.md` §2 (Process) and the `design-screen` skill say the same.
- [x] An ADR records the decision and supersedes ADR 0025's prototype part.
- [x] The design setup is done: the canvas can draw prototypes from the app's own parts (Storybook stage file and
      what else the setup needs).
- [x] The look fixes ([look.md](look.md)): one + on the phone's Transactions page (the slip's + only on the desktop);
      a disabled arrow on Reports fades; a long account name takes up to two lines.
- [x] The word fixes ([texts.md](texts.md)): errors say what failed (the account's save, archive and delete each
      its own text); Pup Budget, Delete, Select and "the connection" everywhere; six word fixes; two thoughts joined by a
      colon or semicolon become two sentences, the privacy policy too (its date moves).
- [x] `docs/DESIGN_RULES.md`: the words rules and the list of AI tells, with the round they came from.
- [x] Tests that check the old words or looks are updated.
- [x] The checks (round 12): lint, the style, words and stories scripts in `npm run lint`, the counts of old finds,
      the edit hook and the reviewer.
- [x] BACKLOG, PROGRESS.

## Tasks

- [x] `CLAUDE.md`
- [x] `docs/DESIGN_RULES.md`, `.claude/skills/design-screen/SKILL.md`
- [x] ADR
- [x] Design setup (`/design-setup`), the checks included
- [x] Look fixes, word fixes, tests
- [x] DESIGN_RULES: words and AI tells
- [x] BACKLOG, PROGRESS

## Notes

- Earlier changes keep their prototypes as they are: HTML before I-021, stories after it (the stories of built
  changes were deleted when they were built).
- Moving F-039's prototypes to the canvas is done on F-039's own branch, after this change is merged.
