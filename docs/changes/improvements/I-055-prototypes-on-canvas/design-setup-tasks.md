# I-055 · Design setup tasks

From [design-setup-plan.md](design-setup-plan.md).

## Tasks

- [x] Plan approved on the canvas (round 3; the rest of the setup now, in this change)
- [x] Stage file `frontend/.storybook/fafytib-stage.tsx`; `.fafytib-stage/` and `.shots/` in `.gitignore`
- [x] `@storybook/addon-mcp` 10.6.4 (Storybook's own version), `componentsManifest`, `.mcp.json`,
      `.claude/settings.json` (only `enabledMcpjsonServers`; the template's permission allow list left out)
- [x] The canvas builds and lints Pup's prototypes: library builds without the app's chunks (`vite.config.ts`),
      the canvas's lint names without the typed rules (`eslint.config.js`)
- [x] A page with no web origin: `fafytib-no-origin.ts` in the stage, the API client's address (`client.ts`)
- [x] `npm run canvas:build`; the design check takes a built prototype, drawn with no origin, alerts listed
- [x] Proof round on the canvas from Pup's parts (round 5: "yes", it looks like the app)
- [x] The rule: `CLAUDE.md`, `DESIGN_RULES.md`, `docs/changes/README.md`, `design-screen` skill, ADR 0044
- [x] Key screens (step 4): every page already has a working story with fake data (Transactions, Budget, Jars, Accounts, Reports, Categories, Family, Settings, People, sign-in, the app frame); the rounds draw them
- [x] The first run (step 5): no open points (every screen is built, nothing was drawn without a source); the look pass ([look.md](look.md)) and the words pass ([texts.md](texts.md)), rounds 6–10
- [x] The look and words fixes, approved on the canvas first (round 11), built with their tests
- [x] Rule files from the answers (step 6): the rulings in `docs/DESIGN_RULES.md` §1 and §8 and a Screen decisions row (round 11: there, no new rule files)
- [x] Checks (step 7): the plan approved on the canvas (round 12); lint rules, `check-styles.mjs`, `check-texts.mjs`,
      `missing-stories.mjs` in `npm run lint`; old finds counted; the edit hook (proved: a typed color refused, exit 2);
      the reviewer

## Log

- 2026-12-16: read the project (path A) and the playbook; wrote the plan. Round 3: plan approved, the rest of the
  setup now.
- 2026-12-16: stage file and connector in. The canvas refused the first prototype twice (typed lint on a file not on
  disk; the app's chunk groups in a one-file build), fixed in the configs. Round 4: the owner saw "a very small
  mobile version of the app with error": the canvas's page has no web origin, so the cookie read and the API's
  address failed. Fixed in the stage and the client; the design check now draws prototypes the same way and caught
  it. Round 5 shows the page at window width.
- 2026-12-16: rounds 6–10, the look and words passes. Round 7: every page and every text. Round 8: errors say what
  failed, one name for each thing, six word fixes, and "Select" everywhere instead of "pick". Round 9: one + on the
  phone's Transactions page, a disabled arrow fades on Reports, every "pick" text becomes "Select". Round 10: long
  account names take two lines; two thoughts joined by a colon or semicolon become two sentences.
- 2026-12-16: round 11, Approve: the look and words fixes built, the backend's messages too (they show on pages); the
  rulings written into DESIGN_RULES. Round 12: the checks' plan, with two open calls (typed sizes, the guard on `main`).
- 2026-12-16: round 12, Approve, sizes stay typed and odd ones are refused, no guard on `main`. The checks built; old
  finds counted (108 in ESLint, 18 in the style files, 68 parts without a story); four month and day ranges kept.
