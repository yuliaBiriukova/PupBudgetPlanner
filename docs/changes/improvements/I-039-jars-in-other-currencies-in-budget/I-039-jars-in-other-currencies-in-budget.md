# I-039 · Jars in another currency can be planned in the month's budget

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets |
| Priority | Medium (owner confirmed 2026-12-09) |
| Status | Done |
| Branch | `improvement/I-039-jars-in-other-currencies-in-budget` |
| Design | no prototype round: the card, its rows and the plan dialog keep their look, with the jar's currency and a "≈ … ₴" figure; screenshots of the built page sent to the owner before the PR |
| Approved | 2026-12-09 ("Approved, build it") |

## Goal

The owner made a jar *Pillow* in US dollars (goal $10 000) and it doesn't appear on the Budget page at all
(owner, 2026-12-09). Cause: F-034 decided while building that **only jars in the month's currency** (the report
currency, hryvnia) can be planned in the month and get its saved money, because the plan's amounts are in that
currency (F-034, "Decided while building", point 1; the prototype had only hryvnia jars). The Budget page's *Jars*
card lists only those jars and offers *Plan a jar for …* only for them, so with no hryvnia jar the card isn't drawn at
all and nothing says why.

A jar in any currency can be planned in the month and get the month's saved money.

## Acceptance criteria
- [x] The *Jars* card on the Budget page shows when the person has any open jar, whatever its currency.
- [x] *Plan a jar for …* offers jars in every currency. The plan's amount for a jar in another currency is typed and
      kept in the jar's currency (owner, 2026-12-09); the jar's row shows it with the hryvnia figure at today's NBU
      rate (e.g. "$100 ≈ 4 135 ₴").
- [x] The month's total rule still holds: the groups' budgets plus the jars' planned amounts (in the month's currency)
      may not be bigger than the total.
- [x] *Put into jars* (the month's saved money) can give money to a jar in another currency: from an account in the
      jar's currency, or converted at the day's NBU rate as *Put in* already does on the Jars page (F-034).
- [x] A jar's "set aside of planned" counts money put in during the month, converted the same way.
- [x] Hryvnia jars work as now.

## Questions for the owner
| # | Question | Claude's proposal |
|---|---|---|
| 1 | Priority? | Medium: a jar in dollars can't be planned at all, but it can be filled from the Jars page. **Owner confirmed, 2026-12-09** |
| 2 | A dollar jar's plan for the month: typed in dollars or in hryvnias? | In the **jar's currency** ($100), the row and the total's rule show it in hryvnias at today's NBU rate (≈ 4 135 ₴); the month keeps its hryvnia sums, so the rate moving during the month only moves the "≈" figure. **Owner agreed, 2026-12-09: in dollars** |
| 3 | Until it's built, should the card at least say that dollar jars can't be planned yet? | No: build the change instead (Medium). **Owner agreed, 2026-12-09** |

## Decided while building
1. **The total's rule converts at today's NBU rate when a line is saved.** As before, a change is refused only for
   what it makes worse, so the dollar rising later never blocks other lines; the "≈ … ₴" figures follow today's rate.
2. **A jar whose currency has no NBU rate today** isn't offered for the plan or the split, and the API refuses to plan
   it (409); one already planned then counts as nothing in the total. With the NBU unreachable the app uses the last
   rates it kept, so this is only for a currency it never got a rate for.
3. **The split's amounts stay in the month's currency** (they are parts of its saved money): a dollar jar's row says
   what it comes to ("≈ $30 into the jar"), its "to go" is in dollars, and *Fill by the plan* converts what is still to
   go into hryvnias. Its account is one in the jar's currency (first, as on the Jars page) or the month's.
4. **"… of it is in jars already"** counts each part back in the month's currency: as given from a hryvnia account, or
   at the day's rate when both the jar and the account are in dollars.
5. **"Set aside of planned"** compares in the jar's currency ($20 of $50); the card's head ("… to go of everything
   planned for jars") is in hryvnias.
6. The plan dialog shows "≈ 4 135 ₴ at today's NBU rate" under the amount; Save is blocked with the hryvnia amount
   over the total, as for hryvnia jars.

## Tasks
- [x] Owner answered the questions (2026-12-09).
- [x] Owner approves the change; date recorded above.
- [x] Backend: the jar plan line keeps its amount in the jar's currency and the month's checks convert it
      (`BudgetBuilder`, the jars' plan rules, `JarService`'s saved-money split, ADR 0038 updated or a
      new ADR).
- [x] Frontend: `frontend/src/features/jars/BudgetJars.tsx` drops the month's-currency filter (`unplanned`); the plan
      dialog and the split take the jar's currency.
- [x] Unit tests (backend and frontend) for a dollar jar in the plan, the total's rule and the split; E2E: plan a
      dollar jar and put saved money into it.
- [x] Screenshots of the Budget page at 375 and 1440 px, light and dark, sent to the owner.
- [x] F-034's description: note that point 1 of "Decided while building" is replaced by I-039.
