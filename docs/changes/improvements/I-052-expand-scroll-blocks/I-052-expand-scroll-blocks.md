# I-052 · Expand a scrolling block that's too small: Budget's and Transactions' month column

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (Transactions' column too, M3) |
| Priority | High (owner, 2026-12-12) |
| Status | Done |
| Branch | `improvement/I-047-month-column-halves`: built with I-047 in [PR #144](https://github.com/yuliaBiriukova/PupBudgetPlanner/pull/144) (owner, 2026-12-12) |
| Design | 🎨 3 prototype stories required (a new control and what expanding does) |
| Approved | 2026-12-13 (owner: "Approved, build it", the final prototype below) |

## Goal

"Also add an expander to each scrollable block so that if it's too small it could be expanded, do it on budget and
transactions pages" (owner, 2026-12-12, on I-047's PR). On the desktop the month's column fits the window, so a list in
it can be left a few rows high: Budget's *How the … is planned* and *Spent outside the plan* (half each since I-047)
and Transactions' *Where it went* (under the Budget box and the calendar).

## Acceptance criteria (as approved with the final prototype, 2026-12-13)
- [x] Each scrolling list in the desktop month column has a grab bar like the sheets', smaller (24 × 3 px), in the gap
      under it: Budget's *How the … is planned* and *Spent outside the plan*, Transactions' *Where it went*.
- [x] Dragged, it makes the list taller (up to all its rows) or shorter (down to its title and a row); a click shows all
      its rows, or puts the list back when they all show. Keyboard: ↑ ↓ a row, Enter or Space click it, Home puts it back.
- [x] What's under the list moves with it; the other list keeps its size.
- [x] The column has no scroll of its own: made longer than the window, it moves with the page until its end shows and
      sticks there; put back, it fits the window as before.
- [x] The bar shows only while the list hides rows, or once it has been moved.
- [x] A person's and the family's month alike; not remembered (another month, period or filter starts as it was).
- [x] The phone and tablet, where these lists are in the page's own scroll, don't change.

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
- [x] 3 prototype stories, Playwright-checked; owner picks; final prototype approved (after 4 rounds, 2026-12-13).
- [x] Frontend: the grab bar on Budget's two lists and Transactions' *Where it went*; FitColumn's `grown`.
- [x] Tests: unit (the bar's click, drag and keys, its measuring), E2E on both pages, screenshots at 1440 px (light,
      dark) and 375 px unchanged.
- [x] Prototype stories deleted; the real stories replace them.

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

Chosen variant: the owner's own (final prototype above) · Final prototype approved: 2026-12-13

The prototype stories were deleted when the change was built, so the story links above no longer open; the real stories
show it: [Budget page: Long lists desktop](http://localhost:6006/?path=/story/budget-budget-page--long-lists-desktop&nav=false&panel=false&globals=viewport.value:!undefined),
[Transactions page: Long where it went desktop](http://localhost:6006/?path=/story/transactions-transactions-page-and-quick-add--long-where-it-went-desktop&nav=false&panel=false&globals=viewport.value:!undefined)
and [Shared / GrabBar](http://localhost:6006/?path=/story/shared-grabbar--under-a-list&nav=false&panel=false&globals=viewport.value:!undefined).

## How it's built
- `shared/ui/GrabBar.tsx` (+ `GrabBar.module.css`): the bar, a `separator` with its list's name ("Height of Spent
  outside the plan"), how much of the list shows for screen readers, and its title as a hint. It sits absolutely in the
  gap under its list's block (`host`), so it takes no room. A pointer that moves less than 3 px clicked it. It measures
  the block with `listRoomOf` (`shared/ui/listRoom.ts`): its height, the least (its title and a 44 px row) and the
  most (all its rows), and reports a height or `null` (as it was).
- `shared/ui/useHidesRows.ts`: whether a `FadingScrollArea` hides rows; the bar shows then, or once it has moved
  (kept, so a list put back by the keyboard keeps its focus before it's measured again).
- Budget (`MonthColumn.tsx`): the two lists share `HalfList`, a section with its scroll area and, only inside
  `MonthHalves` (the desktop's column), the bar. `MonthHalves` keeps their heights: when a bar first moves it measures
  both and keeps both, so only the one moved changes; back at the heights they had, they share the room again (I-047).
  `BudgetPage` keys it by the month and whose it is, so another month starts as it was.
- Transactions: `WhereItWent` takes `height`, `moved` and `onResize`; the page keeps its height with what it
  lists (period, type, account, whose money), so another one starts as it was.
- `FitColumn`'s `grown`: a list made taller, so the column isn't fitted; longer than the window it moves with the page
  until its end shows, 16 px above the window's bottom, and sticks there (its sticky `top`, kept as the column or the
  window changes size).

## Tests
- Unit: `GrabBar.test.tsx`: `listRoomOf` measures a list from a row to all its rows (and a short list as it is); a
  click shows all the rows, and puts the list back when they all show; a drag follows the pointer between a row and all
  the rows and isn't a click; a move of a pixel or two is a click; Enter and Space, ↑ ↓ and Home; no shorter than a row;
  screen readers hear how much shows.
- E2E (Playwright): `budget.spec.ts`, desktop at 1440 × 900: on Budget the bar under *Spent outside the plan* shows all
  of it with *How the … is planned* keeping its size, puts it back, ↑ makes it a row shorter, Home puts it back, a 60 px
  drag up makes it 60 px shorter; on Transactions the bar under *Where it went* shows all of it and puts it back.
- Stories: *Budget page / Long lists desktop* and *Transactions / Long where it went desktop* (spending in thirteen
  categories) check the bar is there; *Shared / GrabBar* opens and puts back a list with Enter.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): both pages at 1440 px light and dark with
  the bars in the gaps, a list opened, dragged and put back, a long column at the page's end; at 375 px no bar and
  nothing changed. Design check of the three stories: 0 issues.

## Notes
- Found in the design check: with many parts (thirteen here) the plan's split bar runs past its end, because each part
  is its share of 100 % plus a 2 px gap; its last parts and the *Not planned in a group* outline are cut off. In the
  app since I-046, not this change: raised with the owner.
- Owner's request of 2026-12-12 on [PR #144](https://github.com/yuliaBiriukova/PupBudgetPlanner/pull/144) (I-047).
