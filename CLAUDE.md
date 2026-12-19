# Working agreement

This file tells Claude (and any human contributor) how we work on this project.

## At the start of every session

1. Read [docs/PROGRESS.md](docs/PROGRESS.md) — the latest entries say where we stopped.
2. Read [docs/BACKLOG.md](docs/BACKLOG.md) — pick the next `Todo` item of the current milestone
   (or the one the user asks for) and open its folder in `docs/changes/`.
3. Check [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) for anything still blocking.
4. Before writing any code for the change, check its description file has the owner's approval (the `Approved`
   row, see "Owner approves before implementation"). No approval → finish the plan or prototype and ask for it.

## How we work

- **Ask when unclear.** If a requirement is ambiguous or you are unsure, ask the user before
  implementing. Questions that can wait go to `docs/OPEN_QUESTIONS.md`.
- **Plan in the repo.** Every change has an ID and its own folder (see "Changes" below) and a row in
  `docs/BACKLOG.md`. Update the status when work starts and finishes.
- **Document owner requests first.** When the owner reports a bug or proposes a feature or improvement,
  the first step is its folder, description file and backlog row with a **priority** (see "Changes" below) —
  before any investigation in code or any fix. Then confirm the priority with the owner if it isn't obvious.
- **Owner approves before implementation.** Claude writes no implementation, backend or frontend, until the
  owner has explicitly approved the change:
  - **What is approved:** the description file (goal, acceptance criteria, tasks); for a 🎨 change also the
    **final prototype**; for a bugfix the root cause and the planned fix.
  - **What is implementation:** code, tests, migrations and configuration in `backend/`, `frontend/` and the
    deployment files. Planning docs, references, prototypes (canvas rounds, which live in the canvas library and
    never edit the app's files) and reproducing a bug are not, and go ahead freely.
  - **What is approval:** the owner's explicit words in chat or on the PR, e.g. "approved, build it", or
    **Approve** (or Build) pressed on a canvas round that showed the plan or the final prototype for approval
    (I-055). Picks sent with plain Send, comments on a prototype or "looks good" are **not** approval to build:
    build the final prototype from them and show it in a round that asks for approval. A change the owner asks
    for in so many words (e.g. a docs update) counts as approved by the request.
  - **Record it:** the date in the description file's `Approved` row (and, for screens, in DESIGN_RULES
    "Screen decisions") before the first line of code; an approval on the canvas names its canvas and round.
  - **Scope changes:** if building shows the change must differ from what was approved (a new screen, other
    behavior, a different data model), stop and get it approved again. The owner's review comments are approval
    of what they ask for.
  - Why: in F-028 the screens were built from a prototype the owner had never seen (see I-003).
- **Planning-only lists.** When the owner hands over a list of bugs, improvements or features to add to the
  backlog (or says "only plan these"), plan them all on one `plan/<short-name>` branch (see "Git workflow"):
  folders, description files with priorities, backlog rows, a PROGRESS entry. Implement none of them there,
  not even a small one; each is built later on its own branch, after the owner's approval. Being in the
  backlog is not approval to build.
- **Clean up test data.** Any account or data Claude creates for testing is removed when the testing is done, in
  the same session. This covers accounts and data made by hand in the browser, through the API, and by E2E tests
  run against a shared database: locally that is the `dev` database on Neon (CI's E2E job uses its own throwaway
  database).
  - **Recognisable:** test accounts use `@example.com` emails (E2E: `e2e-<tag>-…@example.com` and the tests' admin
    `e2e-admin@example.com`), and invite links made for tests have a note that says so (E2E: starts with `E2E`).
    Make test people with `newPerson` (`frontend/e2e/auth.ts`), in hand-run scripts too: its tag takes lowercase
    letters, digits and hyphens (`i024-shots`), and it refuses one the clean-up wouldn't find (B-018).
  - **E2E tests clean up after themselves:** the `cleanup` teardown (`frontend/e2e/cleanup.teardown.ts`) runs after
    every run, passed or failed. It deletes the `e2e-…` accounts and the tests' invite links of any status; the
    tests' admin stays. New E2E tests make people with `newPerson` and links with an `E2E…` note, so it finds them.
  - **How to remove by hand** what you made outside the E2E tests: delete the accounts on the People page or
    through the admin API (`POST /api/admin/people/delete`, at most 200 at a time); deleting an account deletes its
    data. Delete test invite links on the People page's "Invite links" tab (pick them, Delete) or through
    `POST /api/admin/invitations/delete` (at most 200 at a time) (I-006). Pick only your own links there: the tab
    lists every link in the database, so never use a group's Select all on the shared `dev` database.
  - **Never touch** the owner's own account and data, or any account that isn't clearly a test one. Unsure → ask.
  - **Record it:** the change's PROGRESS entry says what was created for testing and that it was removed.
  - Why: after F-028 the owner had to clean the `dev` database by hand (I-007).
- **Log progress.** After finishing work, add a dated entry to `docs/PROGRESS.md`.
- **Record decisions.** Any significant technical decision gets a short ADR in `docs/decisions/`.
- **MVP first.** Don't build post-MVP items early; note ideas in the backlog instead.

## Changes: features, improvements, bugfixes

| Type | ID | Branch | Folder |
|------|----|--------|--------|
| Feature (incl. setup work: scaffolding, CI, deployment) | `F-001` | `feature/F-001-short-name` | `docs/changes/features/F-001-short-name/` |
| Improvement | `I-001` | `improvement/I-001-short-name` | `docs/changes/improvements/I-001-short-name/` |
| Bugfix | `B-001` | `bugfix/B-001-short-name` | `docs/changes/bugfixes/B-001-short-name/` |

- IDs are numbered separately per type and never reused.
- **Every change gets its own folder** in `docs/changes/<type>/` holding all related files: the
  description file **named like the folder** (`F-018-quick-add-income-expense/F-018-quick-add-income-expense.md`,
  from the templates in [docs/changes/README.md](docs/changes/README.md)), the name of its design canvas
  and notes (the prototypes themselves live in the canvas library). No screenshots (see "Screens and design").
- **When a new feature, improvement or bugfix is added to the plan**, create its folder and description
  file right away, together with its row in `docs/BACKLOG.md` (and `docs/ROADMAP.md` if it changes a milestone).
- **Priority** `High` · `Medium` · `Low` (scale in [docs/changes/README.md](docs/changes/README.md#priority))
  is set for every improvement, bugfix and every feature added after the initial plan — in the description file
  and the backlog row.
- Short names are lowercase kebab-case and identical in the branch and the folder.

## Git workflow

- **Branches**
  - `main` — production. **The only branch deployed to hosting.** Updated only by merging `develop`
    (release pull request).
  - `develop` — integration branch; all development branches start from it and return to it.
  - `feature/…`, `improvement/…`, `bugfix/…` — **always branched from `develop`**, merged back into
    `develop` through a pull request so the user can review the code.
  - `plan/<short-name>` (e.g. `plan/f028-follow-ups`) — **planning only**, for a list of changes the owner
    wants in the backlog without building them. Branched from `develop`, merged back through a pull request
    like the others. It carries only docs: change folders and description files, `BACKLOG.md` /
    `ROADMAP.md` rows, a `PROGRESS.md` entry, `OPEN_QUESTIONS.md`. No code, tests or prototypes; a
    working-agreement change the owner asks for together with the plan may go on it too. The planned changes
    stay `Todo`, and their description files name the branch each will be built on
    (`improvement/I-004-custom-scroll-bars`).
- **Merging**
  - Pull requests into `develop` are merged with **squash merge**: one commit per change on `develop`,
    titled like the PR (`F-012: Add expense form`). The branch is deleted after the merge.
  - Release pull requests `develop` → `main` use a **merge commit** (not squash), so `main` and `develop`
    share history and the next release has no false conflicts.
- **Pull requests**
  - Title: `<ID>: <short description>` (e.g. `F-012: Add expense form`). A planning PR:
    `Plan: <short description> (<IDs>)` (e.g. `Plan: F-028 follow-ups (I-004 – I-009)`).
  - Description (from `.github/pull_request_template.md`): a short summary, the list of changes made,
    a link to the change's description file, and how it was tested.
  - No "Generated with Claude Code" (or similar tool attribution) line in PR descriptions.
  - When squash-merging, remove any `Co-authored-by: Claude …` line GitHub suggests in the commit message.
- **Commit messages** start with the change ID and say briefly what was done:
  `F-012: Add expense form validation`, `B-007: Fix balance after transfer edit`. On a planning branch they
  start with `Plan:` and name the IDs: `Plan: Add I-004 – I-008 to the backlog`.
  No `Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>` line (in any letter case) or other
  tool attribution in commit messages.
- **Before every push:**
  1. Pull the latest `develop` into the branch: `git pull origin develop` (merge, no rebase of pushed commits).
  2. Clean the Playwright output folders (`frontend/playwright-report/`, `frontend/test-results/`):
     `npm run clean:playwright` in `frontend/`.
  3. Update `docs/ROADMAP.md`, `docs/BACKLOG.md`, `docs/PROGRESS.md`, the change's description file
     and any other affected docs.
  4. Make sure the build and all tests pass.
- **While working on a change, run only the affected tests**: the test files of the feature you are changing
  (`npx vitest run src/features/<feature>`, `npx playwright test e2e/<name>.spec.ts`, `dotnet test` on the one
  test project). Every suite runs once before the commit and push (step 4 above), not after each edit. Run a
  suite that takes more than a minute in the background and say so, so the owner can see it isn't stuck.
  Why: repeated full runs, each about 2 silent minutes, made I-011 look stuck for almost an hour (I-014).
- **Tests that can't pass by luck** (I-033). Why: two releases in a row went red on CI with the app working, on a
  test that had passed on its own change's PR: B-019 looked inside a fold still opening, and B-024 checked a link was
  gone while the list was still loading, so it kept passing after the review fix made the link stay.
  - **A "nothing there" check** (`toHaveCount(0)`, `not.toBeVisible()`, `toBeHidden()`, `queryBy…` → `null`,
    `not.toBeInTheDocument()`) comes only after a check that the same part of the page has loaded, or that the
    action before it has finished (an awaited `findBy…`, `waitFor`, `toBeVisible()` or a shown toast). It passes the
    moment it sees nothing, also before the page has drawn it. Where it can, check what *is* there instead (the row
    reads "Used", not "the note is gone").
  - **When a change or a review fix changes what a screen shows or hides**, search the unit and E2E tests for the
    old behaviour (its texts and states) and update them in the same change.
  - **Before a push, run the changed tests 3 times in a row**: the tests the change adds or edits, picked by name,
    not their whole files (a new test file is changed whole): `npx playwright test e2e/<name>.spec.ts -g "<test name>"
    --repeat-each=3`, `npx vitest run <file> -t "<test name>" --repeats=2` (each test once plus two repeats). Why:
    repeating whole files took about 10 minutes for one edited test in I-053, which alone took a minute (I-054).
- **Before every commit that changes UI**, check it in Playwright (see "Screens and design") — not only the
  tests passing, but screenshots you have looked at.
- Never commit secrets. Local secrets go to `dotnet user-secrets` / `.env.local`.

## Finishing a change: the PR is the hand-off

- **Claude's work on a change ends when its pull request is created.** Reviewing, merging and releasing are
  the owner's responsibility. Don't merge the PR and don't open a follow-up PR just to mark the change done.
- So the PR already contains the finished state of all related docs, as if it were merged:
  - status `Done` in the change's description file (acceptance criteria and tasks ticked) and in
    `docs/BACKLOG.md`;
  - `docs/ROADMAP.md` when the change finishes (or starts) a milestone;
  - a dated entry in `docs/PROGRESS.md`;
  - `docs/DESIGN_RULES.md`, ADRs, `OPEN_QUESTIONS.md` and any other doc the change affects.
- A **planning PR** (`plan/…`) is the hand-off of the plan, not of the changes: they stay `Todo` in their
  description files and the backlog. A working-agreement change carried on it is `Done`.
- After creating the PR, give the owner its link and what to check. Change it again only when the owner asks
  (review comments) or its CI fails.

## Screens and design

- **Start from references.** Before designing a screen, look at how others solve it: **Mobbin** (mobbin.com —
  real app screens by pattern, e.g. "add transaction", "sidebar", "sign in") and other examples that are open on
  the internet (product sites, app store screenshots, design galleries). Never use as a reference an app or site
  that needs the owner's sign-in (banking apps, Claude's UI and the like), and don't ask the owner to sign in
  anywhere for references. Note in the change's description file which references were used and what was taken
  from each.
- **Prototypes are made on the design canvas, not in Storybook** (I-055, ADR 0044). Before building any screen,
  propose **3 design variants** as a round on the owner's canvas (`show_round`, the `canvas-first` skill;
  project `pup-budget-planner`, one canvas per change, named after it: `f039-fop-taxes`):
  - Each variant is a canvas **prototype**: one TSX file that draws the real screen from the app's own parts
    (imported as `../../src/…`), `theme.ts`, the design system and the fake API the screen stories use
    (`MockFetch` and their test data), plus only the new part. The canvas draws it inside
    `frontend/.storybook/fafytib-stage.tsx` (the app's providers, fonts and light / dark) at phone, tablet or
    desktop width. A prototype never edits the app's files; a part that must work differently is copied into the
    prototype's file.
  - The prototype's states are reached inside it by clicking, as in the app. A round asks one decision per
    question, at most four prototypes, with today's look as an option when it changes something that exists.
  - The prototypes live in the canvas library, never in the repo: **no prototype stories** in
    `frontend/src/prototypes/`. The change's description file names its canvas
    (`fafytib://canvas/pup-budget-planner/<canvas>`) and says in words what the owner approved.
    **Screenshots are never committed** (I-034): they are taken and looked at (below) and sent to the owner in
    chat. Why: about 300 had piled up in `docs/changes/`, repeating what the docs say, unreviewable in a diff and
    kept by the history for good.
  - The owner answers on the canvas: picks, notes, values tuned by hand. Questions on how something looks or
    works go there too, not in chat.
  - Earlier changes keep their prototypes as they are: HTML before I-021, Storybook stories from I-021 to I-055.
- **Test everything with Playwright before showing it** — design variants before they go on the canvas, real
  screens before every commit — so the owner doesn't have to find UI issues by hand. A canvas prototype is built
  the way the canvas builds it and checked: in `frontend/`, `npm run canvas:build -- <prototype.tsx>` (the file
  written outside the repo, e.g. in the scratchpad), then `npm run design:check -- test-results/canvas/<name>`,
  which draws it in a page with no web origin, as the canvas does. The app is checked with the E2E tests. Then
  take screenshots of every affected screen and state at phone (375 px) and desktop (1440 px) width, light and
  dark, and **look at them** (zoom into buttons, nav and rows). Typical misses this catches (both from the first
  F-010 build): text on the primary button not visible (same color as the button), and the app name cut off in
  the sidebar at its default width; and from I-055's first canvas round, a prototype whose fake API never
  answered.
- Wait for the owner's choice. When the choice is a mix or comes with changes, build it as one **final
  prototype**, check it like the variants, and show it in a round whose Send says **Approve**; repeat until the
  owner approves it. Only then record it (with the date and the canvas round) in the change's description file and
  in the "Screen decisions" table of `docs/DESIGN_RULES.md`, and start the implementation — backend included.
- Follow `docs/DESIGN_RULES.md` (its "Custom rules" section wins over everything else).
- Every reusable component and screen gets **Storybook** stories (mobile viewport, loading /
  empty / error states).

## Definition of done (per change)

- [ ] The owner approved the change (and its final prototype) before implementation; the date is in its
      description file.
- [ ] Acceptance criteria in the change's description file are met.
- [ ] Code follows the conventions below and builds without warnings.
- [ ] Unit tests cover the new logic (backend: xUnit; frontend: Vitest + React Testing Library).
- [ ] User-facing flows are covered by **Playwright** E2E tests.
- [ ] New UI components have Storybook stories.
- [ ] Changed screens checked in Playwright screenshots (phone and desktop, light and dark) and look right.
- [ ] CI is green.
- [ ] Accounts and data created for testing are removed (owner's own untouched); the PROGRESS entry says so.
- [ ] Docs show the change as `Done` in the PR itself (see "Finishing a change").

Integration tests (Testcontainers) are an idea without a milestone — see ADR 0005.

## Checks

The design checks (I-055, [ADR 0045](docs/decisions/0045-design-checks.md); approved on the canvas, round 12):

- **`npm run lint`** in `frontend/` (CI runs it): ESLint with the design rules from `tools/eslint-plugin-fafytib/`
  (colors only from the theme, no long dash joining two thoughts, sentence case, curly quotes, "Select" not "pick"),
  then `scripts/check-styles.mjs` (no typed colors in the style files, no odd sizes or spacing),
  `scripts/check-texts.mjs` (the words in `en.json`) and `scripts/missing-stories.mjs` (every part has a story).
  `npm run check` runs lint, formatting, the type check, the unit tests and the Storybook build.
- **Counts that may only go down.** What broke a rule when the checks came in is counted: in
  `frontend/eslint-suppressions.json` (`npx eslint . --prune-suppressions` lowers it after a fix),
  `frontend/scripts/style-baseline.json` (`node scripts/check-styles.mjs --update` lowers it) and `KNOWN_WITHOUT` in
  `missing-stories.mjs`. Never raise a count, never switch a rule off to pass, never `eslint --suppress-all` again. A
  case the owner keeps is marked where it is: `eslint-disable-next-line <rule> -- kept: <the ruling>`.
- **The edit hook** (`.claude/hooks/check-edited-file.mjs`, in the shared `.claude/settings.json`) lints each file
  Claude edits and type-checks after a TypeScript edit; its message must be fixed before moving on. No hook guards
  `main`: it only takes the owner's release PRs, and CI checks them (round 12).
- **The reviewer** (`.claude/agents/reviewer.md`): before a PR, a second Claude reads the diff against these rules
  and `docs/DESIGN_RULES.md`; its "fix first" findings are fixed before the PR.

## Coding conventions

### Backend (C#)

- Nullable reference types on, warnings as errors, file-scoped namespaces.
- Layers: `Domain` → `Application` → `Infrastructure` / `Api` (see ARCHITECTURE.md). Controllers are
  thin: no business logic.
- Money is `decimal`; currency is an ISO 4217 code (`UAH`, `USD`, `EUR`). Transaction dates are
  `DateOnly`; technical timestamps are UTC `DateTimeOffset`.
- DTOs are `record`s; mapping is written by hand (no AutoMapper).
- Every async method takes a `CancellationToken`.
- Validation with FluentValidation; errors returned as RFC 7807 `ProblemDetails`.

### Frontend (TypeScript)

- `strict` TypeScript, no `any`.
- Feature folders (`src/features/<feature>`), shared code in `src/shared`.
- Server data only through TanStack Query hooks; API types are generated from the backend OpenAPI document.
- UI only through Mantine components and theme tokens; no hard-coded colors.
- All user-visible text goes through i18n keys (English now, Ukrainian later).
- ESLint + Prettier must pass.
