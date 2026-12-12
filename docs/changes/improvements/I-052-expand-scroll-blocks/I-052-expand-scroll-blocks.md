# I-052 · Expand a scrolling block that's too small: Budget's and Transactions' month column

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (Transactions' column too, M3) |
| Priority | Medium (proposed; the owner has the last word) |
| Status | Todo |
| Branch | `improvement/I-052-expand-scroll-blocks` (after I-047, PR #144, is merged: Budget's two scrolling lists come from it) |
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

## Questions (Claude's proposals)
| # | Question | Proposal |
|---|---|---|
| 1 | What does expanding do? | The design round shows three ways: **in place** (the block takes the column's room, the blocks around it fold to their titles, one click back); **a sheet** (the whole list in a dialog over the page, the column unchanged); **a handle** (drag the line between Budget's two lists to share the room otherwise; on Transactions it moves the line above *Where it went*). |
| 2 | Where | Desktop only: on the phone and tablet the lists are in the page's scroll and are never cut short |
| 3 | When it shows | Only when the list doesn't fit (rows hidden below); never on a list that shows all its rows |
| 4 | Remembered? | No: the page opens with the column as I-047 leaves it |
| 5 | Same change as I-047? | No: its own change after PR #144 is merged, so I-047 isn't held up by a design round |

## Tasks
- [ ] Owner answers the questions and confirms the priority.
- [ ] References (Mobbin: "expand", "collapse", "sidebar section"; open product sites).
- [ ] 3 prototype stories, Playwright-checked; owner picks; final prototype approved.
- [ ] Frontend: the expander on Budget's two lists and Transactions' *Where it went*.
- [ ] Tests: unit (expands and goes back, shows only when rows are hidden), E2E where it can be checked, screenshots at
      1440 px (light, dark) and 375 px unchanged.

## Design
References: —
Prototype stories: *Prototypes / I-052 Expand scroll blocks* in Storybook (`frontend/src/prototypes/I-052-expand-scroll-blocks/`).
Chosen variant: — · Final prototype approved: —

## Tests
- Unit:
- E2E (Playwright):
- Screens checked in Playwright screenshots (phone / desktop, light / dark):

## Notes
- Owner's request of 2026-12-12 on [PR #144](https://github.com/yuliaBiriukova/PupBudgetPlanner/pull/144) (I-047).
