# I-051 · The month's free money: its budget less what's planned and what was spent past the plan

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-051-free-money` |
| Design | 🎨 3 prototype stories required (where the figure shows and how it reads below zero) |
| Approved | 2026-12-13, the description with the final prototype ("prototype for i-051 is approved, build it") |

## Goal

"The page should show how much free money I have, which equals the month's budget − planned budget (counting jars) −
spent over budget" (owner, 2026-12-12). Today the slip says "21 154 ₴ of the budget isn't planned in any group", which is
the budget − the planned groups − the jars planned: it doesn't count what was spent past the plan, so it promises money
that is gone.

## Acceptance criteria
- [x] The Budget page shows **Free: X** = the month's budget − what's planned (groups and categories, jars) − what was
      spent past the plan.
- [x] "Spent past the plan" = spending in categories without a budget (*Spent outside the plan*) + what a planned
      category or group spent above its budget (a line counts as the larger of its budget and its spending).
- [x] Spending outside the plan that still fits in the free money isn't "over": it just wasn't planned, and the free
      money goes down by it (owner, 2026-12-12).
- [x] Only when the planned lines + the planned jars + the spending past the plan come to more than the month's budget
      does the page say the month **went over the budget**, by how much ("Over the budget by 6 000 ₴"), in red.
- [x] It replaces the slip's "… isn't planned in any group" line; it also shows in the sticky header next to "left".
- [x] Only the Budget page: quick-add and the Transactions box keep "left".
- [x] A person's month and the family's month alike.

## Answers (owner, 2026-12-12)
| # | Question | Answer |
|---|---|---|
| 1 | Does spending in categories without a budget count as "spent over budget"? | Not by itself: within the month's budget it only wasn't planned (it lowers the free money); over budget is when planned + jars + spent outside the plan > the month's budget |
| 2 | Does it replace I-048's "… after jars" figure? | Yes: I-048 dropped |
| 3 | Where it shows | On the slip in place of the "isn't planned" line, and in the sticky header next to "left"; 3 variants in the design round |
| 4 | Also in quick-add and the Transactions box? | No, only the Budget page |
| 5 | A planned category that spent more than its budget: does the extra lower the free money? | Yes (owner agreed to Claude's reading of "spent over budget") |

## Design

### References (Mobbin, 2026-12-13)
| Reference | What we take |
|---|---|
| [YNAB, web plan](https://mobbin.com/screens/0d32968a-5a3f-4199-82bd-732ec95b471b) | The same idea as ours: overspending lowers the money still to give a job ("Cash overspending in October reduced the money ready to assign"); said in plain words next to the figure |
| [Monarch, iOS budget](https://mobbin.com/screens/b25abb5c-c486-4d4d-b556-628849a12245) | "Left to budget" as one labelled line right under the month, not another card |
| [Rocket Money, web budget](https://mobbin.com/screens/4286a6d9-9156-4584-b357-75139cc0d722) | The sum written out as rows (budget, spend, remaining) beside the big figure: variant 2's receipt |
| [Revolut, budget](https://mobbin.com/screens/b578103d-3eca-4520-b50f-1698113428d7) | Budget, spent, upcoming and left to spend as a short list under the hero figure |
| [Mercury, team spend](https://mobbin.com/screens/547fac1b-14c4-4895-b697-557f7db6c097) | One bar split into its parts with a key under it: variant 3 |
| [Copilot, iOS dashboard](https://mobbin.com/screens/621c9abc-9a8b-4913-b964-b76ae33f8319) | "$577 left out of $2,927" with a small "$99 under" beside it: a second figure kept quiet next to the main one |

### Brief
- **Who and when:** Olena mid-month, about to spend on something not in the plan (a gift, a repair) or to add a budget
  line; on the phone after a purchase, on the desktop when planning.
- **The one job:** say how much of the month's budget nothing has claimed yet, or that the month is already promised
  past its budget and by how much.
- **The subject's world:** the household ledger's "what's left after everything's put aside"; the slip is already a
  receipt (its torn edge).
- **Feeling:** honest — no money shown as free that's already gone.

### How the figure is counted (Claude's reading, for the owner to confirm)
Free = the month's budget − each planned line counted as the larger of its budget and its spending − the jars planned −
spending outside the plan. A **line** is a group with its own budget, else a category with a budget in a group without
one. So:
- A group with its own budget is one line: its categories spend inside it. Eating out 2 607 ₴ of 2 000 ₴ inside Daily
  living's 22 000 ₴ takes nothing more of the month, nor does Clothing (no budget) inside it.
- But *Spent outside the plan* lists every category without a budget, also those inside a group with its own budget
  (Clothing, Activities): in the prototype it says 6 236 ₴ while the free money counts 4 720 ₴ of it.

### Variants (2026-12-13)
The prototype stories were deleted when the change was built; the links below no longer open.

Each shows the person's month as Olena on the real app (the family's month uses the same slip). This month
(`month: free`): 62 000 ₴, 49 100 ₴ planned in groups, 3 000 ₴ for the Car jar, 5 527 ₴ past the plan (4 720 ₴
outside it, 807 ₴ over three categories' budgets): **4 373 ₴ free**, where today's slip says "9 900 ₴ isn't planned".
`month: over`: the same spending in 50 000 ₴ without the jar, **over the budget by 4 627 ₴**. The slim bar (scroll
down) says "20 218 ₴ left" and "4 373 ₴ free" (two lines on a phone) or "4 627 ₴ over the budget" in red, in all three.

| Variant | Thesis | Free | Over the budget |
|---|---|---|---|
| 1: A line that does the sum | Where "… isn't planned" was: "Free: 4 373 ₴ after the plan, the jars and 5 527 ₴ spent past the plan." | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-1&nav=false&panel=false&globals=viewport.value:!undefined) | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-1&nav=false&panel=false&globals=viewport.value:!undefined&args=month:over) |
| 2: The slip as a receipt | Below a torn line the sum in rows (budget, planned in groups, for jars, past the plan) and Free at the bottom; folded to the Free row on a phone | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-2&nav=false&panel=false&globals=viewport.value:!undefined) | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-2&nav=false&panel=false&globals=viewport.value:!undefined&args=month:over) |
| 3: The bar shows it | The slip's bar split into spent in the plan, past the plan (striped), still to spend, free; over the budget it runs past a mark where the budget ends | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-3&nav=false&panel=false&globals=viewport.value:!undefined) | [link](http://localhost:6006/?path=/story/prototypes-i-051-free-money--variant-3&nav=false&panel=false&globals=viewport.value:!undefined&args=month:over) |

### Final prototype (2026-12-13, approved 2026-12-13)
The owner picked variant 3 with two changes: its striped part is called **Spent beyond the plan** (was "Past the plan"),
and the slip no longer says **"X days to go"** (a past month keeps "What's left doesn't carry over…").
Built as the real stories (the prototype's stories are deleted):
[Spent beyond the plan](http://localhost:6006/?path=/story/budget-budget-page--spent-beyond-the-plan&nav=false&panel=false&globals=viewport.value:!undefined),
[on the desktop with a hint open](http://localhost:6006/?path=/story/budget-budget-page--spent-beyond-the-plan-desktop&nav=false&panel=false&globals=viewport.value:!undefined)
and [over the budget](http://localhost:6006/?path=/story/budget-budget-page--over-planned&nav=false&panel=false&globals=viewport.value:!undefined).

- **The slip's bar** is the month's budget, split into what was spent in the plan, what was spent beyond it (striped, same
  red), what's still to spend of the plan (grey) and the free part (the empty track). Over the budget the bar runs past a
  dark mark where the budget ends.
- **A key under the bar** names each part with its amount: "Spent in the plan 36 255 ₴", "Spent beyond the plan 5 527 ₴",
  "Still to spend 15 845 ₴", and at the end "Free 4 373 ₴" or, in red, "Over the budget by 4 627 ₴". On a phone the key
  is one row a part, the name on the left and the amount on the right; Free (or Over the budget) last, under a dashed line
  as a receipt's total (owner, 2026-12-13: the two-column key didn't read well).
- **A hint on each item** (owner, 2026-12-13): its name is underlined with dots; hovering it, focusing it with the keyboard
  or tapping it on a phone shows what the part means, with this month's amounts, in the page's own colours over the slip:
  - Spent in the plan: "What was spent within budgets: each planned category or group up to its budget."
  - Spent beyond the plan: "4 720 ₴ spent in categories the plan has no budget for, and 807 ₴ spent over budgets. It all
    comes out of the free money."
  - Still to spend: "What's planned and not spent yet: the rest of each budget, and 3 000 ₴ planned for jars."
  - Free: "The budget less what's planned (groups and jars) and what was spent beyond the plan: money nothing is set aside
    for yet."
  - Over the budget by: "What's planned and what was spent beyond the plan come to 54 627 ₴: 4 627 ₴ more than the
    50 000 ₴ budget."
- **The slim bar** at the top says "4 373 ₴ free" next to "20 218 ₴ left", or "4 627 ₴ over budget" in red. On a phone
  the two are one under the other and the month is shown without its year (the slip has it), so they fit without cutting
  off the ˄ button (owner, 2026-12-13).
- **Why "beyond" and not "outside":** *Spent outside the plan* already names the list of categories without a budget
  (6 236 ₴ in the prototype, those inside a group with its own budget too). The striped part is a different sum (5 527 ₴):
  those categories that no budget covers, plus what was spent over budgets. One name for two sums would confuse.
- The slip's "… isn't planned in any group" and I-050's "Over-planned by …" lines go: the bar and its key say both.

## Tasks
- [x] Owner answers the questions (2026-12-12).
- [x] Owner approves the description (2026-12-13, with the final prototype).
- [x] References; 3 prototype stories in `frontend/src/prototypes/I-051-free-money/` (2026-12-13).
- [x] Final prototype: variant 3, "Spent beyond the plan", no "X days to go" (2026-12-13).
- [x] Owner approves the final prototype (2026-12-13: "prototype for i-051 is approved, build it").
- [x] Frontend: the figure in `budget.ts` (`freeOf`), the slip's bar and key (`FreeBar`) and the slim bar (`SlimFree`);
      "X days to go", "… isn't planned in any group" and "Over-planned by …" removed (2026-12-13).
- [x] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rule 13 and glossary, DESIGN_RULES "Screen decisions".

## Built (2026-12-13)
- `freeOf(lines)` in `budget.ts` counts the figure from the month's lines (no API change): `beyond` = `outside` (spending in
  categories without a budget in a group without its own) + `overLines` (each planned line's spending above its budget);
  `spentIn` = spent − beyond; `notYet` = planned + jars − spentIn; `free` = budget − planned − jars − beyond.
- `FreeBar.tsx`: the bar, its key with the hints (Mantine `Tooltip` on hover, focus and touch, the hint also read by a
  screen reader) and `SlimFree` for the slim bar. "Over" is decided on the rounded figure, so a month a fraction of a
  hryvnia over isn't "0 ₴ over".
- Money put into jars by hand (I-043) isn't in the bar: it comes out of what's left, not out of the plan (rule 8).

## Notes
- Owner's point of 2026-12-12 (second list, point 3), planned on `plan/budget-layout-jars-taxes`.
- Replaces [I-048](../I-048-left-after-planned-jars/I-048-left-after-planned-jars.md) (dropped, answer 2).
- F-039's tax reserve releases what a tax payment didn't use into this free money.
