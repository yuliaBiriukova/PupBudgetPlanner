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
- [ ] Proof round on the canvas from Pup's parts (round 5)
- [x] The rule: `CLAUDE.md`, `DESIGN_RULES.md`, `docs/changes/README.md`, `design-screen` skill, ADR 0044
- [ ] Key screens (step 4)
- [ ] The first run: open points, AI-look pass, AI-words pass (step 5)
- [ ] Rule files from the answers (step 6)
- [ ] Checks (step 7)

## Log

- 2026-12-16: read the project (path A) and the playbook; wrote the plan. Round 3: plan approved, the rest of the
  setup now.
- 2026-12-16: stage file and connector in. The canvas refused the first prototype twice (typed lint on a file not on
  disk; the app's chunk groups in a one-file build), fixed in the configs. Round 4: the owner saw "a very small
  mobile version of the app with error": the canvas's page has no web origin, so the cookie read and the API's
  address failed. Fixed in the stage and the client; the design check now draws prototypes the same way and caught
  it. Round 5 shows the page at window width.
