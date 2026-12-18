# I-056 · Drag the jars to change their order

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium (proposed; owner to confirm) |
| Status | Todo |
| Branch | `improvement/I-056-reorder-jars` |
| Design | 🎨 3 variants on the design canvas required (how a jar is picked up and dropped, on the phone and the desktop) |
| Approved | — |

## Goal

"It should be possible to drag the jars and change the order" (owner, 2026-12-18). Today the Jars page's shelf shows
the family's jars first, then the person's own, each oldest first (`JarService.ListAsync`). A person can't put the jar
that matters most to them first.

## Acceptance criteria
- [ ] On the Jars page a jar can be dragged to another place on the shelf; the new order is kept (after a reload, on
      another device).
- [ ] It works with the mouse, by touch on the phone (without fighting the page's scroll) and with the keyboard.
- [ ] The same order is used wherever jars are listed: the Jars page, the Budget page's Jars card, the jar pickers
      (Put in, Take out, Paid from).
- [ ] A new jar goes to the end of the list.
- [ ] Each person has their own order, family jars included: moving a family jar changes only the mover's order, not
      what the other members see (owner, 2026-12-18).
- [ ] Family jars (F-037) and the person's own jars are one mixed list: a family jar can go between two own jars
      (owner, 2026-12-18). Today's order (family first, oldest first) is where everyone starts.
- [ ] The Taxes jar (F-039) can be moved like the others.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | Where can jars be dragged? | On the Jars page only; the Budget page's Jars card and the pickers follow that order |
| 2 | Whose order is it for a family jar? | Each person's own: Olena puts *Car* first, Andriy keeps *Vacation* first. Moving a family jar doesn't change the order the others see. **Owner, 2026-12-18: "each person has their own order".** |
| 3 | Can family jars and own jars mix? | Yes: one list, in the person's order. Today's order (family first, oldest first) is where everyone starts. **Owner, 2026-12-18: agreed.** |
| 4 | How is a jar picked up? | Three variants: a grip on each card (like F-029's categories), a *Reorder* mode with grips and Done, a long press on the card (phone) with drag anywhere (desktop) |

## Tasks
- [ ] Owner answers the questions and confirms the priority.
- [ ] References (Mobbin: "reorder", "drag to reorder", "edit order"; open product sites).
- [ ] 3 variants on the canvas `i056-reorder-jars`, Playwright-checked; owner picks; final prototype approved.
- [ ] Backend: a per-person order of the jars they see (a new table or column, migration), an endpoint to save it,
      `ListAsync` sorted by it; tests.
- [ ] Frontend: drag on the shelf, reusing F-029's `useDragToSlot` where it fits; the order used in the Budget page's
      Jars card and the pickers; TanStack Query hook with an optimistic update.
- [ ] Tests: unit (the order, the hook), E2E (drag a jar, reload, the order stays), screenshots at 375 and 1440 px,
      light and dark.

## Design
References: — · Design canvas: `fafytib://canvas/pup-budget-planner/i056-reorder-jars` · Chosen variant: — ·
Final prototype approved: —

## Tests
- Unit: —
- E2E (Playwright): —
- Screens checked in Playwright screenshots (phone / desktop, light / dark): —

## Notes
- Planned on `plan/jars-column-menu` (2026-12-18) with I-057, I-058 and I-059; built on its own branch after approval.
- F-029 already has drag with a grip, arrows and keys for categories (`PlaceList`, `useDragToSlot`): the same feel is
  the starting point.
