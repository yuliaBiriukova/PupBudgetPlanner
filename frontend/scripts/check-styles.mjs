// The style files' check (I-055, round 12 of the canvas "Prototypes on the canvas"). ESLint doesn't read CSS, so this
// covers it. In `npm run lint`, so CI runs it.
// - Colors come from the theme: a typed color (#hex, rgb(), oklch(), a named color) is refused outside the theme
//   files. The theme's own files hold the colors.
// - Sizes stay typed by hand, but even (DESIGN_RULES §1; the owner's ruling in round 12: "keep typed sizes, refuse odd
//   ones"): spacing (padding, margin, gap, insets, line height) and a box's width and height. A line's thickness of
//   1-3 px (a border, a hairline, an edge bar, the grab bar) is a thickness, not a size, and stays.
// What was there when the check came in is counted per file in style-baseline.json, a count that may only go down
// (CLAUDE.md → Checks): `node scripts/check-styles.mjs --update` lowers it after a fix and never raises it.
// Usage (in frontend/): node scripts/check-styles.mjs [--update]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COLOR_FUNCTION,
  HEX_COLOR,
  namedColorIn,
} from '../tools/eslint-plugin-fafytib/patterns.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const BASELINE = path.join(ROOT, 'scripts', 'style-baseline.json');
// The theme: its colors are the tokens every other file uses by name
const THEME_FILES = new Set(['app/theme.module.css']);
// Not the app's own styles: prototypes made for the canvas (I-055)
const SKIP_DIRS = new Set(['node_modules', 'prototypes']);
const SPACING =
  /^(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(gap|row-gap|column-gap|line-height|top|right|bottom|left|inset(-(block|inline))?(-(start|end))?)$/;
const BOX = /^(min-|max-)?(width|height|inline-size|block-size)$/;
const LINE_THICKNESS = 3;

const rel = (file) => path.relative(SRC, file).split(path.sep).join('/');
function cssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : cssFiles(full);
    return entry.name.endsWith('.css') ? [full] : [];
  });
}

/** Every problem in one stylesheet: { line, text }. */
export function checkStyles(text, file) {
  // Blank out comments but keep their line breaks, so line numbers stay right
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const problems = [];
  // A declaration ends in ; or } (a selector ends in {), and its value may run over several lines (a mask's layers)
  for (const declaration of code.matchAll(/(--)?([\w-]+)\s*:([^;{}]*)(?=[;}])/g)) {
    const [, custom, property, value] = declaration;
    const line = code.slice(0, declaration.index).split('\n').length;
    if (!THEME_FILES.has(file)) {
      const color =
        HEX_COLOR.exec(value)?.[0] ?? COLOR_FUNCTION.exec(value)?.[0] ?? namedColorIn(value);
      if (color) problems.push({ line, text: `typed color "${color}": use a theme color by name` });
    }
    if (custom) continue;
    const spacing = SPACING.test(property);
    if (!spacing && !BOX.test(property)) continue;
    for (const [size, number] of value.matchAll(/(?<![\w.-])(\d*\.?\d+)px\b/g)) {
      const px = Number(number);
      if (px % 2 === 0 || (!spacing && px <= LINE_THICKNESS)) continue;
      problems.push({
        line,
        text: `odd size ${size} in ${property}: sizes are even (DESIGN_RULES §1)`,
      });
    }
  }
  return problems;
}

const update = process.argv.includes('--update');
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
const counts = {};
const failures = [];
for (const full of cssFiles(SRC)) {
  const file = rel(full);
  const problems = checkStyles(readFileSync(full, 'utf8'), file);
  if (problems.length) counts[file] = problems.length;
  const allowed = baseline[file] ?? 0;
  if (problems.length > allowed) {
    failures.push(
      `${file}: ${String(problems.length)} found, ${String(allowed)} counted before`,
      ...problems.map((p) => `  ${file}:${String(p.line)} ${p.text}`),
    );
  }
}

if (update) {
  // Only ever lower: a file's count goes down to what it has now, never up
  const lowered = Object.fromEntries(
    Object.entries(baseline)
      .map(([file, n]) => [file, Math.min(n, counts[file] ?? 0)])
      .filter(([, n]) => n > 0),
  );
  writeFileSync(BASELINE, `${JSON.stringify(lowered, null, 2)}\n`);
}
if (failures.length) {
  console.error(
    `Style check: typed colors or odd sizes beyond the count (CLAUDE.md → Checks):\n${failures.join('\n')}`,
  );
  process.exit(1);
}
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`Style check: passed (${String(total)} old ones counted, the count may only go down).`);
