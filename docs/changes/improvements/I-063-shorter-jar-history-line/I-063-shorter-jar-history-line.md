# I-063 · A jar's history line doesn't say that it isn't counted in the month's budget

| | |
|---|---|
| Type | Improvement |
| Milestone | M14 — Family budgeting (after the MVP) |
| Priority | Low (proposed: polish, nothing is wrong or blocked) |
| Status | Done |
| Branch | `bugfix/B-054-taxes-counted-as-left`, in one PR with B-054, B-055 and B-056 (owner, 2027-01-02) |
| Design | not needed: words are removed, nothing new is drawn |
| Approved | 2027-01-02, by the owner's request in chat: "Remove this line from jar history item" |

## Goal

Money put into a jar and left out of its month's budget ([B-045](../../bugfixes/B-045-earlier-money-in-jars-over-budget/B-045-earlier-money-in-jars-over-budget.md))
says ", not counted in December's budget" in the jar's history. It makes the line long, and the box under the opened line
says the same.

## Acceptance criteria

- [x] A history line reads the same whether its money is counted or not: "Put in from Mono black".
- [x] The opened line still has the box *Don't count in December's budget*, checked when the money is left out.
- [x] What the month counts doesn't change.

## Tasks

- [x] Remove the words and their text.
- [x] Update the unit tests, the E2E test and the stories that looked for them.
- [x] DESIGN_RULES "Screen decisions" (B-045).

## Tests

- Unit: `JarsPage`.
- E2E (Playwright): `jars`.

## Notes

- In a family jar the others' lines don't open, so they no longer say that their money isn't counted.
