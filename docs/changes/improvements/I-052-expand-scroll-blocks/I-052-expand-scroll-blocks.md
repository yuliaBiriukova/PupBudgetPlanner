# I-052 · Expand a scrolling block that's too small: Budget's and Transactions' month column

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (Transactions' column too, M3) |
| Priority | High (owner, 2026-12-12) |
| Status | Todo |
| Branch | `improvement/I-047-month-column-halves`: built with I-047 in [PR #144](https://github.com/yuliaBiriukova/PupBudgetPlanner/pull/144) (owner, 2026-12-12) |
| Design | 🎨 3 prototype stories required (a new control and what expanding does) |
| Approved | — |

## Goal

"Also add an expander to each scrollable block so that if it's too small it could be expanded, do it on budget and
transactions pages" (owner, 2026-12-12, on I-047's PR). On the desktop the month's column fits the window, so a list in
it can be left a few rows high: Budget's *How the … is planned* and *Spent outside the plan* (half each since I-047)
and Transactions' *Where it went* (under the Budget box and the calendar).

## Acceptance criteria (draft, until the questions below are answered)
- [ ] Each scrolling block in the desktop month column has an expander: Budget's *How the … is planned* and *Spent
      outside the plan*, Transactions' *Where it went*.
- [ ] Expanding shows more of the list (how: question 1); the block can be put back as it was.
- [ ] The expander shows only when the list has more rows than it shows (question 3).
- [ ] A person's and the family's month alike.
- [ ] The phone and tablet, where these lists are in the page's own scroll, don't change.

## Questions (Claude's proposals; answered by the owner 2026-12-12 where it says so)
| # | Question | Proposal / answer |
|---|---|---|
| 1 | What does expanding do? | The design round shows three ways: **in place** (the block takes the column's room, the blocks around it fold to their titles, one click back); **a sheet** (the whole list in a dialog over the page, the column unchanged); **a handle** (drag the line between Budget's two lists to share the room otherwise; on Transactions it moves the line above *Where it went*). **Owner: show the three as variants.** |
| 2 | Where | Desktop only: on the phone and tablet the lists are in the page's scroll and are never cut short |
| 3 | When it shows | Only when the list doesn't fit (rows hidden below); never on a list that shows all its rows |
| 4 | Remembered? | No: the page opens with the column as I-047 leaves it |
| 5 | Same change as I-047? | Proposed its own change after PR #144. **Owner: add it to PR #144**; I-047 waits for it |

## Tasks
- [x] Owner answers the questions and confirms the priority (High; 1 and 5 answered, 2 – 4 as proposed until the final prototype says otherwise).
- [x] References (Mobbin: "expand", "collapse", "sidebar section"; open product sites).
- [ ] 3 prototype stories, Playwright-checked; owner picks; final prototype approved.
- [ ] Frontend: the expander on Budget's two lists and Transactions' *Where it went*.
- [ ] Tests: unit (expands and goes back, shows only when rows are hidden), E2E where it can be checked, screenshots at
      1440 px (light, dark) and 375 px unchanged.

## Design
**References** (Mobbin, open without a sign-in):
- [Neon, project dashboard](https://mobbin.com/screens/57e883a3-2c9f-42aa-b776-c873201a6cdc): "View all" at the end of
  a panel's title, quiet and in the accent: variant 2's "See all 13".
- [Squarespace, home](https://mobbin.com/screens/56e91ea0-90b5-483d-b7d3-f1a8ad276f3f): a list cut short that opens where
  it is: variant 1.
- [Dropbox Dash, a stack](https://mobbin.com/screens/65ffe53d-cf7f-454b-9af8-0a4732e69048): sections that fold to their
  title line: variant 1's folded list.
- [AutoSend, template editor](https://mobbin.com/screens/536611cb-b9db-4df1-a541-467056311d1c): a grip on the line between
  two panes, dragged to share the room: variant 3.
- [Luma, a member's panel](https://mobbin.com/screens/1723605f-115e-4324-823b-7b8f5cb2102a): the whole thing over the
  page, the page left as it is: variant 2's sheet.

**Brief.** Who: Olena or Andriy at the desktop reading the month (what's planned, what went where), not entering
expenses. The one job: see a list whole when the column leaves it a few rows. The subject's world: the household
ledger's columns, read top to bottom. Feeling: in control, nothing hidden. The bold element: none; the control stays as
quiet as the titles, the list is what matters.

**Prototype stories** (round 1, 2026-12-12), *Prototypes / I-052 Expand scroll blocks*, in
`frontend/src/prototypes/I-052-expand-scroll-blocks/`: the app as Olena on the desktop, the Budget page's month with
long lists (thirteen rows planned, nine categories spent outside the plan); Sidebar → Transactions shows *Where it went*
under the Budget box and the calendar (scroll the page so the slip turns into the slim bar). The control shows only
while a list hides rows.
- [Variant 1: Open it where it is](http://localhost:6006/?path=/story/prototypes-i-052-expand-scroll-blocks--variant-1&nav=false&panel=false&globals=viewport.value:!undefined): the corner arrows at the end of a list's title. It takes the
  column; the other list folds to its title line (its arrows swap them); on Transactions the Budget box and the calendar
  fold into one line, *Budget and calendar*, that brings them back. The arrows again put it back to half.
- [Variant 2: The whole list in a sheet](http://localhost:6006/?path=/story/prototypes-i-052-expand-scroll-blocks--variant-2&nav=false&panel=false&globals=viewport.value:!undefined): "See all 13" at the end of the title opens the whole list
  in a dialog over the page; a row there does what it does in the column. The column doesn't change.
- [Variant 3: Drag the line](http://localhost:6006/?path=/story/prototypes-i-052-expand-scroll-blocks--variant-3&nav=false&panel=false&globals=viewport.value:!undefined): a grip on the rule between the two lists (on Transactions over *Where
  it went*). Dragging shares the column otherwise, never leaving a list less than its title and a row or more room than
  it fills; ↑ ↓ move it a row, Home or a double click puts it back. On Transactions the Budget box and the calendar
  scroll above it when it's dragged up into them. The risky one: a drag nobody expects in a budget app, but the most
  control.

**Round 2** (2026-12-12), variant 1 changed after the owner's comment (opening a list mustn't make the other
smaller): the open list grew to all its rows, the other kept its size, and the column stopped sticking and scrolled with
the page while a list was open. Not taken: the owner asked for an arrow to drag instead, with the page's scrolling as it
is.

**Round 3** (2026-12-13), the owner's own design: a ↕ arrow at each list's bottom, dragged. The owner asked for the
sheets' grab bar instead, clickable as well as draggable.

**Round 4** (2026-12-13): the sheets' grab bar (36 × 4 px) in a 24 px row under each list, clickable as well as
draggable; a column made longer than the window scrolled in itself. The owner: the bar too big, too much empty space
around it, and no scroll in the left column.

**Final prototype** (2026-12-13):
[Final: Drag or click the bar](http://localhost:6006/?path=/story/prototypes-i-052-expand-scroll-blocks--final&nav=false&panel=false&globals=viewport.value:!undefined).
A grab bar like the sheets', smaller (24 × 3 px, the rule colour), under each scrolling list (Budget's two, Transactions'
*Where it went*), shown while the list hides rows or has been moved; it darkens on hover. It sits in the gap under the
list (its 64 × 16 px place to take it is the first 16 px of the gap) and takes no room, so the lists keep every pixel
they had. Dragging it down makes the list taller, up to all its rows; up shorter, down to its title and a row. A click
shows all its rows, or puts the list back when they all show. What's under the list moves with it; the other lists keep
their size (Budget's two stop sharing the room half each once a bar moves). The column has no scroll of its own: as long
as it fits the window it sticks under the slim bar as before; made longer than the window, it moves with the page until
its end shows, 16 px above the window's bottom, and sticks there. Keyboard: ↑ ↓ move it a row, Enter or Space click it,
Home puts the list back. Not remembered: a new visit starts as it was.

Chosen variant: the owner's own (final prototype above) · Final prototype approved: —

## Tests
- Unit:
- E2E (Playwright):
- Screens checked in Playwright screenshots (phone / desktop, light / dark):

## Notes
- Found in the design check: with many parts (thirteen here) the plan's split bar runs past its end, because each part
  is its share of 100 % plus a 2 px gap; its last parts and the *Not planned in a group* outline are cut off. In the
  app since I-046, not this change: raised with the owner.
- Owner's request of 2026-12-12 on [PR #144](https://github.com/yuliaBiriukova/PupBudgetPlanner/pull/144) (I-047).
