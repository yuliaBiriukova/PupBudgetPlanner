# 0044. Prototypes are rounds on the design canvas

- Status: Accepted
- Date: 2026-12-16
- Supersedes: [0025](0025-prototypes-in-storybook.md) (prototypes as Storybook stories)

## Context

Since I-021 ([ADR 0025](0025-prototypes-in-storybook.md)) a design round was 3 prototype stories in
`frontend/src/prototypes/<ID-name>/`, shown through Storybook links, and the owner answered in chat. The owner now
designs on the **Fafytib Design canvas**: a window where a round shows drafts side by side, and the owner picks,
tunes values, points at elements and writes notes, then presses Send. The owner asked for prototypes there instead of
in Storybook (I-055, 2026-12-16).

The canvas draws a prototype from the project's own code: one TSX file importing the real parts, built with the
project's Vite config and drawn inside a **stage file** that gives it the app's providers and theme. It needs the
project's Storybook to exist (the parts' catalogue) and lints the prototype with the project's ESLint.

## Decision

- A variant or a final prototype is a **canvas prototype**: the real screen with the app's parts, theme and the screen
  stories' fake API (`MockFetch`), plus only the new part. Each change gets one canvas (project
  `pup-budget-planner`), and its rounds hold the prototypes' sources. Nothing goes in `frontend/src/prototypes/`.
- `frontend/.storybook/fafytib-stage.tsx` is the stage: the CSS, fonts and i18n of `preview.tsx` and the app's
  `AppProviders`, in the light or dark the canvas asks for.
- **Approve** (or Build) pressed on a round that asked for approval is the owner's approval to build, as "approved,
  build it" in chat. Picks sent with plain Send are not.
- The owner's questions on how something looks or works go on the canvas, not in chat (the `canvas-first` skill).
- A prototype is checked before it goes on the canvas: `npm run canvas:build` builds it with the canvas's own build
  (from Fafytib Design's install folder), and `npm run design:check` takes the built folder and checks it like a
  story (widths 360 to 1440, light and dark, axe, screenshots at 375 and 1440), drawn in a page with no web origin as
  on the canvas, listing any alert it shows.
- The canvas's page has **no web origin**: `document.cookie` and `localStorage` throw there, and the page's origin is
  `"null"`. The stage imports `fafytib-no-origin.ts` first, which gives such a page an empty cookie and storage in
  memory; the API client takes `http://localhost` as its address on such a page (the fake API reads only the path).
  The app, on http, is unchanged. Found in round 4: the first canvas round showed "Couldn't load the budget".
- To build and lint a prototype the way the canvas does:
  - `vite.config.ts` leaves the app's library chunks out of a library build (`build.lib`), which the canvas uses to
    make one file; the app's own build is unchanged.
  - `eslint.config.js` lints the two names the canvas lints a prototype under (`src/fafytib-prototype.tsx`,
    `src/fafytib-shared.tsx`) without the typed rules: those files aren't on disk, and their imports resolve only
    from where the canvas builds them.
- Storybook gets the connector for Claude (`@storybook/addon-mcp`, `componentsManifest`), registered in `.mcp.json`
  and turned on in the shared `.claude/settings.json`, so Claude reads the parts it draws from.

## Consequences

- The owner answers where the drafts are, with less text and no Storybook links to open.
- Prototypes leave no files in the repo and no stories to delete when a change is built.
- The canvas's own window and library (OneDrive) hold the rounds; the description file names the canvas and says in
  words what was approved.
- The connector needs Storybook running on 6006.
- Earlier changes keep their prototypes as they are: HTML before I-021, stories from I-021 to I-055.
