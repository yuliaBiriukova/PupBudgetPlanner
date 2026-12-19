# I-055 · Design setup plan

The plan for `/design-setup` (the Fafytib Design playbook) in Pup Budget Planner, so the canvas draws prototypes
from the app's own parts. The tasks and their log are in [design-setup-tasks.md](design-setup-tasks.md).

## Where Pup starts

**Path A, it has a Storybook.** `frontend/` is the code folder (Vite, `package.json`, `.storybook/`). Every shared
part and screen already has stories with fake data and the fake API (`MockFetch`, MSW), light and dark through the
toolbar. The look is set: Mantine with `theme.ts`, the design system in *Design system / Foundations*, rules in
`docs/DESIGN_RULES.md`. Checks exist: ESLint + Prettier, typecheck, Vitest, Playwright E2E, the Playwright + axe
design check, CI on every PR. Git: `develop` takes the work through PRs and `main` only takes release PRs.

What the canvas lacks: the **stage file** a canvas prototype is drawn inside, and the **Storybook connector** that
lets Claude read the parts.

## What you get

Design rounds on the canvas, drawn live from Pup's real screens and parts, in light and dark, at phone, tablet and
desktop width. You pick, tune and write notes there; Approve on a final prototype starts the build.

## Steps

1. **The stage file.** `frontend/.storybook/fafytib-stage.tsx` draws a prototype inside the app's providers
   (`AppProviders`: Mantine theme, query client, i18n, router), its CSS and fonts, in the canvas's light or dark.
   `.fafytib-stage` (the canvas's build folder) goes in `.gitignore`. No Tailwind, so no `@source` line.
   *You see:* nothing yet.
2. **The Storybook connector.** `@storybook/addon-mcp` in Storybook, `componentsManifest` on, a `storybook` entry
   in `.mcp.json` (port 6006, Pup's Storybook) turned on in a shared `.claude/settings.json`.
   *You see:* nothing; Claude reads the parts from Storybook while it runs.
3. **Proof round.** One round on the canvas from Pup's parts (the Budget page's slip as it is today), to see the
   canvas draws Pup as it really looks, both themes and widths.
   *You see:* that round.
4. **The rule.** `CLAUDE.md`, `docs/DESIGN_RULES.md` §2, the `design-screen` skill and an ADR: prototypes are
   canvas rounds; Approve on the canvas is approval; no prototype stories in `frontend/src/prototypes/`.
   *You see:* the PR.

### Later, each its own change (if you want them)

The rest of the playbook overlaps what Pup has. Each would get its own backlog row and your approval:

- **The first run:** open points, the AI-look and AI-words passes on Pup's screens (`texts.md`).
- **Rule files:** the playbook's `DESIGN.md` and `COLORS.md` next to (or into) `DESIGN_RULES.md`; `tokens.json`
  from `theme.ts`.
- **Checks:** the playbook's lint plugin (typed colors and sizes, banned words), the one-off looks count, the
  missing-stories check, a hook that lints each edited file, the reviewer agent. The playbook's "guard on `main`"
  hook fits less: here `main` only takes release PRs, which CI checks.

## Risks

- The stage file runs the app's providers; one that calls the server (sign-in, the API) would break a prototype.
  Prototypes use the stories' fake API, as the screen stories do.
- The connector needs Storybook running on 6006.
- `.claude/settings.json` is new and shared (in git); it holds only the connector switch, no permissions.
