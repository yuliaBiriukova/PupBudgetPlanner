# I-056 · Drag the jars to change their order

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-056-reorder-jars` |
| Design | 🎨 3 variants on the design canvas required (how a jar is picked up and dropped, on the phone and the desktop) |
| Approved | 2026-12-22, canvas `i056-reorder-jars`, round 2, with one change: no line on the phone either |

## Goal

"It should be possible to drag the jars and change the order" (owner, 2026-12-18). Today the Jars page's shelf shows
the family's jars first, then the person's own, each oldest first (`JarService.ListAsync`). A person can't put the jar
that matters most to them first.

## Acceptance criteria
- [x] On the Jars page a jar can be dragged to another place on the shelf; the new order is kept (after a reload, on
      another device).
- [x] It works with the mouse, by touch on the phone (without fighting the page's scroll) and with the keyboard.
- [x] The same order is used wherever jars are listed: the Jars page, the Budget page's Jars card, the jar pickers
      (Put in, Take out, Paid from).
- [x] A new jar goes to the end of the list.
- [x] Each person has their own order, family jars included: moving a family jar changes only the mover's order, not
      what the other members see (owner, 2026-12-18).
- [x] Family jars (F-037) and the person's own jars are one mixed list: a family jar can go between two own jars
      (owner, 2026-12-18). Today's order (family first, oldest first) is where everyone starts.
- [x] The Taxes jar (F-039) can be moved like the others.

## Questions (Claude's proposals; the owner answers on the canvas)
| # | Question | Proposal |
|---|---|---|
| 1 | Where can jars be dragged? | On the Jars page only; the Budget page's Jars card and the pickers follow that order |
| 2 | Whose order is it for a family jar? | Each person's own: Olena puts *Car* first, Andriy keeps *Vacation* first. Moving a family jar doesn't change the order the others see. **Owner, 2026-12-18: "each person has their own order".** |
| 3 | Can family jars and own jars mix? | Yes: one list, in the person's order. Today's order (family first, oldest first) is where everyone starts. **Owner, 2026-12-18: agreed.** |
| 4 | How is a jar picked up? | Three variants: a grip on each card (like F-029's categories), a *Reorder* mode with grips and Done, a long press on the card (phone) with drag anywhere (desktop) |

## Tasks
- [x] Owner answers the questions and confirms the priority.
- [x] References (Mobbin: "reorder", "drag to reorder", "edit order"; open product sites).
- [x] 3 variants on the canvas `i056-reorder-jars`, Playwright-checked; owner picks; final prototype approved.
- [x] Backend: a per-person order of the jars they see (`jar_positions`, migration, ADR 0047), an endpoint to save it,
      `ListAsync` sorted by it; tests.
- [x] Frontend: drag on the shelf (`useShelfDrag`; F-029's `useDragToSlot` moves rows in one column, so it didn't fit); the order used in the Budget page's
      Jars card and the pickers; TanStack Query hook with an optimistic update.
- [x] Tests: unit (the order, the hook), E2E (drag a jar, reload, the order stays), screenshots at 375 and 1440 px,
      light and dark.

## Design
Design canvas: `fafytib://canvas/pup-budget-planner/i056-reorder-jars` · Chosen variant: 3, the jar itself · Final prototype approved: 2026-12-22, round 2

References (Mobbin):
- [Shopify, Analytics](https://mobbin.com/screens/a7891048-191b-4b29-8700-34f80007aa44): a small grip in each card's
  corner, always there. Taken for the grip variant.
- [Evernote, Home](https://mobbin.com/screens/c3ebaee2-159b-4cb8-96ff-856640b7a041): a mode to move the cards, closed
  with *Done*. Taken for the *Reorder* variant.
- [Jira, Default dashboard](https://mobbin.com/screens/cd388882-e8d7-4976-bc18-a2e31085a015): grips in a grid of cards,
  with *Done* while the layout is changed.

Round 1 (2026-12-22), how a jar is picked up, asked for the phone and the desktop apart. In all three the jar follows
the pointer, the others move over to make its place, and the page scrolls near its edges:
1. *Reorder* next to *New jar* (recommended): any jar can be dragged, ← → under each in place of *Put in*, *Done* ends it.
2. A grip in each jar's top corner, always there; the arrow keys move a jar from its grip.
3. The jar itself: held for a moment on the phone, dragged at once with the mouse; Shift and an arrow key move it. A line
   above the shelf says so.

The owner chose 3 for the phone and the desktop, with the note on the desktop's line: "remove this note or move it
somewhere else". Removed there; the phone keeps "Hold a jar to move it."

Round 2 (2026-12-22): the final prototype and the plan, approved with one change: "Do not show the note on mobile too".
No line about moving on any width.

## Tests
- Unit: `JarOrderTests`, `JarValidatorTests`, `JarsControllerTests` (the server's order); `JarsPage.test.tsx` (Shift and
  an arrow key, the order sent, a failed save, the list changing while a jar is held); `jars.test.ts` (the saved money
  still fills the jar planned first).
- E2E (Playwright): `jars.spec.ts` (a jar dragged to the front stays there after a reload, and the Budget page follows;
  on the phone a held jar is dragged and a swipe scrolls), `family-jars.spec.ts` (each person has their own order).
- Screens checked in Playwright screenshots (phone / desktop, light / dark): 2026-12-22, at rest and with a jar held.

## Notes
- *Fill by this month's plan* still fills the jars in the order they were planned, not in the person's order: moving a
  jar doesn't change where money goes. *Split the saved money* keeps the planned jars above the others.
- Planned on `plan/jars-column-menu` (2026-12-18) with I-057, I-058 and I-059; built on its own branch after approval.
- F-029 already has drag with a grip, arrows and keys for categories (`PlaceList`, `useDragToSlot`): the same feel is
  the starting point.
