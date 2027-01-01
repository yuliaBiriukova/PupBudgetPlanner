// The words check for the app's texts (I-055, round 12 of the canvas "Prototypes on the canvas"). Almost every word
// on screen lives in the English texts file, which ESLint doesn't read, so this checks it against DESIGN_RULES §8.
// In `npm run lint`, so CI runs it. Today's texts pass it whole; there is no count of old ones.
// What it can't judge (a colon joining two thoughts, lists of three for rhythm, a closing line that repeats the point)
// is the reviewer's (.claude/agents/reviewer.md).
// Usage (in frontend/): node scripts/check-texts.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_DASH } from '../tools/eslint-plugin-fafytib/patterns.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEXTS = path.join(ROOT, 'src', 'shared', 'i18n', 'locales', 'en.json');

const RULES = [
  [
    LONG_DASH,
    'a long dash joining two thoughts: use a period (a range such as "Jan – Nov" is written in code)',
  ],
  [/['"]/, 'a straight quote or apostrophe: use ’ “ ”'],
  [/\bpick(s|ed|ing)?\b/i, '"pick": say Select (round 9)'],
  [/\byour connection\b/i, '"your connection": say "the connection" (round 8)'],
  [/\b(we|we’re|we’ll|we’ve|we’d)\b/i, '"we": the app doesn’t say we (round 8)'],
  [/!/, 'an exclamation mark'],
  [/\bPup\b(?! Budget)/, '"Pup" alone: the app is Pup Budget (round 8)'],
  // I-059, the owner's rulings of 2026-12-22. A third part is the keys a rule leaves out
  [
    /cancelled|cancelling|colour|\bany more\b/i,
    'British spelling: American (canceled, color, anymore)',
  ],
  [/\bTaxes jar\b|(?<!tax )\breserve\b/i, 'the money kept for taxes is the "tax reserve"'],
  [/\b(dark|light) mode\b/i, '"mode": say dark theme, light theme'],
  [/\blies\b/i, 'money "lies": say it is on an account'],
  // kept: the guide's phone words, shown on the phone only (F-041, the owner's approved words, round 18)
  [/\btap\b/i, '"tap": say Select, the desktop has no tap', /^(pwa\.install|guide\.phone)\./],
  [/\be\.g\./i, '"e.g.": say "for example"'],
  [
    /^Couldn’t [^.]*\.?$/,
    'an error that stops at what failed: also say what to do ("Check the connection and try again.")',
    /^auth\.errors\.emailUnavailable$/,
  ],
];

const flat = (node, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(node)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[name] = value;
    else flat(value, name, out);
  }
  return out;
};

const problems = [];
for (const [key, text] of Object.entries(flat(JSON.parse(readFileSync(TEXTS, 'utf8'))))) {
  // Placeholders and tags are code, not words
  const words = text.replace(/\{\{[^}]*\}\}/g, 'X').replace(/<[^>]*>/g, '');
  for (const [pattern, why, except] of RULES)
    if (pattern.test(words) && !except?.test(key)) problems.push(`  ${key}: ${why}\n    ${text}`);
}
if (problems.length) {
  console.error(
    `Words check: ${String(problems.length)} text(s) break DESIGN_RULES §8:\n${problems.join('\n')}`,
  );
  process.exit(1);
}
console.log('Words check: passed.');
