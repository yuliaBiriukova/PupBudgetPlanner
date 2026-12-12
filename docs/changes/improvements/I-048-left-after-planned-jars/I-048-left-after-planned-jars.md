# I-048 · See what's left of the month after the jars still planned

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Dropped |
| Branch | `improvement/I-048-left-after-planned-jars` |
| Design | 🎨 3 prototype stories proposed (where the figure shows: the slip, the Jars card, the saved money card) |
| Approved | — |

## Goal

"I've planned the jar amount, but haven't put it in, how can I see how much left I have without jar money?" (owner,
2026-12-12). Since I-043 (owner's answer 3) the month's "left" counts only money put into jars by hand, not a jar line
planned but not filled yet. In the owner's December: 49 139 ₴ left, 45 254 ₴ planned for *Pillow* and not put in, so
only 3 885 ₴ is really free, and the page shows that figure nowhere: it has to be worked out by hand.

## Acceptance criteria
- [ ] While some planned jar money isn't put in yet, the month shows what's left after it:
      left − (planned for jars − set aside), e.g. "3 885 ₴ after jars" next to "49 139 ₴ left".
- [ ] It goes below zero (shown as over) when the jars planned no longer fit in what's left, so the person sees the plan
      can't be kept.
- [ ] Putting money into a jar doesn't change it (the left goes down by as much as the jars' "to go").
- [ ] "Left" itself stays as I-043 agreed (only money put in lowers it).
- [ ] A person's month and the family's month alike.

## Answers (owner, 2026-12-12: "agree" to Claude's proposals)
| # | Question | Answer |
|---|---|---|
| 1 | Where it shows | In the month's slip under "left" (and the sticky header on the desktop), and on the Jars card's head ("45 254 ₴ to go · 3 885 ₴ free after it"); 3 variants in the design round |
| 2 | Also in quick-add's "This month: … left" and the Transactions box? | No, they keep "left"; only the Budget page |

## Tasks
- [ ] Owner answers the questions and approves the description.
- [ ] References; 3 prototype stories in `frontend/src/prototypes/I-048-left-after-planned-jars/`; final prototype;
      approval.
- [ ] Frontend (the figure comes from data the page has: left, the jars' planned and set aside).
- [ ] Tests: `budget.test.ts` (the figure, over), the Budget page's unit tests, E2E: plan a jar, the month shows the
      figure, put money in, it stays; screenshots at 375 and 1440 px, light and dark.

## Notes
- Dropped 2026-12-12: the owner chose [I-051](../I-051-free-money/I-051-free-money.md)'s free money instead, which counts the jars planned too.
- Owner's question of 2026-12-12 (point 3), planned on `plan/budget-layout-jars-taxes`.
