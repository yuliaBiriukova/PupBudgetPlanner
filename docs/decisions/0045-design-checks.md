# 0045. Design checks: lint, style and words scripts, an edit hook and a reviewer

- Status: Accepted
- Date: 2026-12-16
- Change: [I-055](../changes/improvements/I-055-prototypes-on-canvas/I-055-prototypes-on-canvas.md)

## Context

The design setup of I-055 ([ADR 0044](0044-prototypes-on-the-design-canvas.md)) ends with checks, so the rulings in
`docs/DESIGN_RULES.md` are enforced, not only written. Pup already had ESLint, Prettier, the type check, unit and E2E
tests and CI. It types its sizes by hand in CSS modules (about 2000), with the rule that every size is even, and keeps
almost all its words in `en.json`, which ESLint doesn't read.

## Decision

The owner approved the plan on the canvas *Prototypes on the canvas*, round 12:

- ESLint gets Fafytib Design's rules (`frontend/tools/eslint-plugin-fafytib/`, copied unchanged): colors only from
  the theme, the banned looks, focus visible in high contrast, no long dash joining two thoughts (a range keeps its
  dash), sentence case, curly quotes, a word list ("Select", "the connection").
- Sizes stay typed by hand; odd ones are refused ("keep typed sizes, refuse odd ones"). The plugin's rule against
  any typed size is off; `scripts/check-styles.mjs` refuses odd spacing and box sizes and typed colors in the style
  files. A line's thickness of 1-3 px is not a size.
- `scripts/check-texts.mjs` checks `en.json` against the word rules; `scripts/missing-stories.mjs` checks every part
  has a story. All run in `npm run lint`, so CI runs them on every PR.
- Old code that breaks a rule is counted (`eslint-suppressions.json`, `style-baseline.json`, `KNOWN_WITHOUT`); the
  counts may only go down.
- A hook lints each file Claude edits; a reviewer agent reads each change before its PR.
- No hook guards `main` ("leave it out"): `main` only takes the owner's release PRs, which CI checks.
- No run of every story's play checks in `npm run check`: the owner ruled it too slow (2026-10-30).

## Consequences

- A typed color, an odd size, a straight quote or a "pick" in new code fails lint locally and in CI.
- The old finds stay until fixed; each fix lowers its count.
- The checks can't judge a colon joining two thoughts or drift between screens: the reviewer reads for those.
