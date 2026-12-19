# I-054 · Only the changed tests are run 3 times, not their whole files

| | |
|---|---|
| Type | Improvement |
| Milestone | M7 — Budgets (the working agreement, while M7 is built) |
| Priority | Medium |
| Status | Done |
| Branch | `improvement/I-054-repeat-only-changed-tests` |
| Design | not needed (the working agreement only) |
| Approved | 2026-12-15, the owner in chat ("Yes, change it") |

## Goal

Pushes don't wait on repeat runs of tests nothing touched. I-033 asked, before every push, to run "the changed test
files" 3 times in a row, so a test that passes only by luck shows up before the push and not on a release (B-019,
B-024). Read literally, that repeats whole files: during I-053's review round 2 one test was edited in
`family-budget.spec.ts`, and the 3 runs went over `budget.spec.ts`, `family-budget.spec.ts` and `jars.spec.ts` whole
(about 10 minutes). The owner asked why the E2E tests run 3 times, "it wastes time", and agreed to repeat only the
changed tests. The same check of the one test edited took about a minute.

The reason for 3 runs stays: a test that checks the page before it has drawn passes or fails by timing, and one run
can show it green. It is the edited tests that can carry such a check; the rest of their file passed its own repeats
when it was written.

## Acceptance criteria

- [x] `CLAUDE.md` ("Tests that can't pass by luck"): before a push, the tests the change adds or edits run 3 times in a
      row, picked by name (`-g` for Playwright, `-t` for Vitest), not their whole files; a new test file counts as
      changed whole.
- [x] The PR template's checklist says "changed tests" with I-054.

## Tasks

- [x] `CLAUDE.md`
- [x] `.github/pull_request_template.md`
- [x] BACKLOG, PROGRESS

## Notes

- The other I-033 rules stay as they are: a "nothing there" check comes after a check that the page has loaded, and
  the tests of the old behaviour are searched and updated.
- The full suites still run once before every push ("Before every push", step 4).
