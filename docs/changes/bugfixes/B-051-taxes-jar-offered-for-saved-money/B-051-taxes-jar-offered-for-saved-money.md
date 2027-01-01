# B-051 · The Taxes jar is offered where money can’t go into it

| | |
|---|---|
| Type | Bugfix |
| Priority | High (money moved into it is no longer set aside; an amount for it stops a whole save) |
| Status | Done |
| Branch | `bugfix/B-050-taxes-jar-empty-with-dollar-account`, one PR for all of 2027-01-01 (owner) |
| Found in | Claude's check by hand of PR 177, 2027-01-01 |
| Approved | 2027-01-01, in chat ("yes, fix both in the same PR") |

## Steps to reproduce
1. Set up the taxes, so the Taxes jar is there, and have another jar.
2. On the Budget page press *Put into jars*, type an amount for Taxes and one for the other jar, and save.
3. Press *Plan a jar*.
4. Open the other jar on the Jars page, *Put in*, then *To a jar*.

## Expected
The Taxes jar isn’t in any of the three lists: the app fills it with each month’s taxes, and nobody puts money into it by hand.

## Actual
*Put into jars* saves nothing, not even for the other jar, and says "Couldn’t put the money into jars. Check the connection
and try again." *Plan a jar* saves a plan for Taxes, which then says "1 000 ₴ to go" for ever.

*To a jar* offers Taxes too (found while fixing), and the server takes it: the money leaves the other jar, but the Taxes jar
stays as it was, as its amount is worked out from the taxes only. So that money is free again without anyone being told.

## Root cause
Since F-039 the Taxes jar comes with the other jars, marked `isTaxReserve`. The server refuses it in a put in, but the lists
in `BudgetJars.tsx` and `MoveDialog` (`JarParts.tsx`) didn’t leave it out, and the server took it in a month’s plan
(`BudgetService.OpenJarsAsync`) and as the jar money is moved to (`JarService.MoveAsync`).

## Fix
1. None of the three lists has the Taxes jar. Someone with no other jar sees no Jars card, as someone without jars.
2. The server refuses money moved into it and a plan for it, and a month started from the last one doesn’t copy such a plan.
3. A plan already saved for it stays in its month until it is removed there, which is all its window offers;
   *Fill by the plan* leaves it out.
4. The Taxes jar’s own *Take out* no longer has the tabs *Put in* and *To a jar*, which the server refuses (found in the
   review).
5. Money moved into it before isn’t brought back: it is free on its account, and can be put into a jar again.

## Tests
- [x] Unit: with a Taxes jar, neither *Plan a jar* nor *Put into jars* has it; with a plan saved for it, *Fill by the plan* gives
      the whole amount to the others. *To a jar* doesn’t offer it; its own *Take out* has no other
      tabs; a plan saved for it can only be removed. They failed before the fix.
- [x] E2E: the two lists on the Budget page with the real server, which refuses a plan for the Taxes jar and money moved into it.
