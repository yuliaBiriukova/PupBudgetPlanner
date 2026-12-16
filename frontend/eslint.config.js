import js from '@eslint/js';
import pluginQuery from '@tanstack/eslint-plugin-query';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import storybook from 'eslint-plugin-storybook';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import fafytib from './tools/eslint-plugin-fafytib/index.js';

const TESTS = ['**/*.test.{ts,tsx}', 'e2e/**'];
const STORIES = ['**/*.stories.tsx'];
// Names that keep their capitals; they never count as Title Case (DESIGN_RULES §8)
const NAMES = ['Pup Budget', 'Google', 'NBU', 'PrivatBank', 'Monobank'];
// One name for each thing (DESIGN_RULES §8, rounds 8 and 9): phrases that can't mean anything else
const WORDS = [
  { not: String.raw`\bpick(s|ed|ing)?\b`, say: 'Select' },
  { not: String.raw`\byour connection\b`, say: 'the connection' },
];

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'storybook-static',
    'playwright-report',
    'test-results',
    'blob-report',
    'src/shared/api/schema.ts',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
      pluginQuery.configs['flat/recommended'],
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // The design canvas lints a prototype under these names, files that aren't on disk, with imports that resolve only
  // from where the canvas builds it (`.fafytib-stage/<id>/`): the typed rules can't see their types there (I-055).
  {
    files: ['src/fafytib-prototype.tsx', 'src/fafytib-shared.tsx'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { parserOptions: { projectService: false, project: null } },
  },
  storybook.configs['flat/recommended'],
  // The design checks (I-055; the owner approved them on the canvas "Prototypes on the canvas", round 12). The rules
  // live in tools/eslint-plugin-fafytib/, copied unchanged from Fafytib Design's installed copy (fix them there, then
  // copy again). Old code that breaks a rule is counted in eslint-suppressions.json, a count that may only go down
  // (CLAUDE.md → Checks); a rule is never switched off to pass. A case the owner kept is marked where it is,
  // `eslint-disable-next-line <rule> -- kept: <the ruling>`.
  // Not here: `fafytib/no-arbitrary-value`. Pup types its sizes by hand and keeps them even (round 12: "keep typed
  // sizes, refuse odd ones"); scripts/check-styles.mjs refuses odd ones in the style files.
  {
    // Colors come from the theme (DESIGN_RULES §1 and §3); the theme is where they are typed
    files: ['src/**/*.{ts,tsx}', '.storybook/**/*.{ts,tsx}'],
    ignores: [...TESTS, 'src/app/theme.ts', 'src/prototypes/**'],
    plugins: { fafytib },
    rules: { 'fafytib/no-raw-color': 'error' },
  },
  {
    // The banned list's looks (DESIGN_RULES §1) and focus that stays visible in Windows high contrast
    files: ['src/**/*.{ts,tsx}', '.storybook/**/*.{ts,tsx}'],
    ignores: [...TESTS, ...STORIES, 'src/prototypes/**'],
    plugins: { fafytib },
    rules: { 'fafytib/banned-looks': 'error', 'fafytib/no-plain-outline': 'error' },
  },
  {
    // Words on screen (DESIGN_RULES §8). Tests read the screen's words back, so they follow the screen and aren't
    // checked themselves. Most words live in en.json, which scripts/check-texts.mjs checks.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [...TESTS, 'src/prototypes/**'],
    plugins: { fafytib },
    rules: {
      'fafytib/no-long-dash': 'error',
      'fafytib/banned-words': ['error', { names: NAMES }],
      'fafytib/curly-quotes': 'error',
      'fafytib/word-list': ['error', { words: WORDS }],
    },
  },
  {
    // Story names are Storybook's, not the screen's
    files: STORIES,
    rules: { 'fafytib/banned-words': 'off', 'fafytib/word-list': 'off' },
  },
  prettier,
]);
