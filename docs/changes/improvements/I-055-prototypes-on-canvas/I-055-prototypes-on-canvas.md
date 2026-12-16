# I-055 · Prototypes on the design canvas, not in Storybook

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the working agreement, while M7 is built) |
| Priority | High |
| Status | In progress |
| Branch | `improvement/I-055-prototypes-on-canvas` |
| Design | not needed (the working agreement and the design tooling only) |
| Approved | 2026-12-16, the owner on the canvas (*Prototypes on the canvas*, round 2: "Approve with changes", note "Do the design setup now") |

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

## Acceptance criteria

- [ ] `CLAUDE.md`: prototypes are canvas rounds, not Storybook stories; Approve on the canvas counts as approval;
      the owner's questions on how something looks or works go on the canvas.
- [ ] `docs/DESIGN_RULES.md` §2 (Process) and the `design-screen` skill say the same.
- [ ] An ADR records the decision and supersedes ADR 0025's prototype part.
- [ ] The design setup is done: the canvas can draw prototypes from the app's own parts (Storybook stage file and
      what else the setup needs).
- [ ] BACKLOG, PROGRESS.

## Tasks

- [ ] `CLAUDE.md`
- [ ] `docs/DESIGN_RULES.md`, `.claude/skills/design-screen/SKILL.md`
- [ ] ADR
- [ ] Design setup (`/design-setup`)
- [ ] BACKLOG, PROGRESS

## Notes

- Earlier changes keep their prototypes as they are: HTML before I-021, stories after it (the stories of built
  changes were deleted when they were built).
- Moving F-039's prototypes to the canvas is done on F-039's own branch, after this change is merged.
