# B-053 · A finished month's plan doesn't count its saved money put into jars

| | |
|---|---|
| Type | Bugfix |
| Priority | High (the same money is offered again; the next month's plan looks done when it isn't) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | Claude's check by hand of PR 177, 2027-01-01 |
| Approved | 2027-01-01, in chat ("yes", to the question whether to fix it in PR 177 too) |

## Steps to reproduce
1. Plan 3 000 ₴ for a jar in December.
2. In January put 3 000 ₴ of December's saved money into it (*Put into jars* on December's Budget page).
3. Open December again.

## Expected
December's plan for the jar is set aside. January's plan for it isn't touched.

## Actual
December's plan says "0 ₴ of 3 000 ₴ set aside", and *Fill by December's plan* offers the same 3 000 ₴ again. January's plan
for the jar, and the jar's window, count them as set aside in January.

## Root cause
What a plan's jar got is counted by the day the money went in (`JarPlanLines.LinesAsync`, and the same in
`JarService.ItemsAsync` for the jar's window). Saved money goes in after its month is over, so it falls into the next one. What
comes out of the month's budget already counts it in its own month (`JarMoney.PutInDuring`).

## Fix
Saved money counts in the plan of the month it was saved in, whenever it goes in. Everything else counts by its day, as before.
One rule for both places: `JarMoney.SetAsideIn`. What is in the jars doesn't change, only the "set aside" figures of the plans,
also of months already planned. No new data, no migration.

## Tests
- [x] Unit (server): saved money is its own month's, not the month's it went in; the rest by its day.
- [x] E2E: last month's saved money fills last month's plan, isn't offered again, and leaves this month's plan at 0. It failed
      before the fix.

## Notes
- Known limit: saved money taken out again, or moved to another jar, in the next month lowers that next month's plan, as every
  take-out counts by its day. What comes out of the month's budget works the same way.
