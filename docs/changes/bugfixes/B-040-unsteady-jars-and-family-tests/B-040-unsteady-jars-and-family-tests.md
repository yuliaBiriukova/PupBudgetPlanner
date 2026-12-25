# B-040 · Two tests that sometimes fail: a jars timer left running, and the phone's + menu that folds by itself

| | |
|---|---|
| Type | Bugfix |
| Priority | High (red CI on `main` stops the release's deploy) |
| Status | Done |
| Branch | `bugfix/B-040-unsteady-jars-and-family-tests` |
| Found in | Jars: CI on `main` at `b77e1cf`, 2026-12-23. Family's month: local E2E runs for B-039, I-061 and F-040, 2026-12-24 and 25 |
| Approved | 2026-12-25 ("Approved, build it"): both root causes and both planned fixes |

## Steps to reproduce
Both fail only now and then.
1. **Jars:** in `frontend/`, run the unit tests (`npx vitest run`).
2. **Family's month:** run `npx playwright test e2e/family-budget.spec.ts --project=mobile-chromium --repeat-each=6`.

## Expected
Both pass on every run.

## Actual
- **Jars:** all 595 tests pass, but the run fails: "ReferenceError: window is not defined" at `useJarDialogs.tsx:64`,
  from `JarsPage.test.tsx` ([run](https://github.com/yuliaBiriukova/PupBudgetPlanner/actions/runs/51310111824)). Render
  deploys only after CI passes (`checksPass`), so the release of 2026-12-23 was not deployed by itself.
- **Family's month:** the test runs out of its 30 seconds. The error names the closing of its second browser, so the runs
  of B-039, I-061 and F-040 were read as "hangs while closing". That is wrong: the test is stuck earlier, see below.
  On CI a failed E2E test is tried up to twice more, so this one alone rarely stops a release; the jars one does.

## Root cause
- **Jars:** after money is moved, `useJarDialogs.tsx` starts a 1.7 s timer that ends the jar's fill animation. Nothing
  stops it when the page goes away. When the test file ends within that time, the timer runs with no page left and
  Vitest counts the error. Reproduced on purpose with a throwaway test: the same error at the same line. For a person
  it can only cut the animation short when money is moved twice within 1.7 s.
- **Family's month:** the app, not only the test. The start address `/` sends the person on to `/transactions`. For a
  short time the shell and its + are already on the screen, but React hasn't finished that move. A tap on + then opens
  the menu, the move finishes, and `AddDial.tsx` folds the menu, because it folds on every change of page. The test then
  waits for *Add expense* in a folded menu until its time is up (`e2e/add.ts:22`, seen in both failed runs with every
  step logged).
  Measured with a throwaway test that taps + as soon as it shows, on the phone size: opened at `/`, the menu folded in
  29 of 50 tries; opened at `/transactions`, in 0 of 50. A person who taps + right after opening the app can see it too.

## Fix
- **Jars** (`useJarDialogs.tsx`): the timer is stopped when the page goes away, and starts again with each move of money,
  as the Accounts page does with its own.
- **+ menu** (`AddDial.tsx`): the move from `/` to `/transactions` doesn't count as another page, so the menu stays open.
  Any other change of page folds it as now.
- The E2E tests stay as they were: they open the app as a person does.

## Tests
- Unit, jars (`JarsPage.test.tsx`): after money is put in and the page is closed, the timer is stopped.
- Unit, + menu (`AddDial.test.tsx`): opened at `/`, it stays open when the app moves on to `/transactions`; it still
  folds on another page. Both failed before the fix and passed 3 times in a row after it.
- The "tap + as soon as it shows" measurement again, on the phone size from `/`: folded in 0 of 51 tries (29 of 50 before).
- E2E: the whole run passed (197, 45 skipped). `family-budget.spec.ts` and `family-categories.spec.ts` passed 4 times in a
  row on the phone size.

Test data: the runs made `e2e-…@example.com` people and test invite links on `dev`; the `cleanup` teardown removed them.
