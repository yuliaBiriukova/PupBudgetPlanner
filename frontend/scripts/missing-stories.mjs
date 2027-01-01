// Every part needs a Storybook story, so Claude and the Fafytib canvas can see and reuse
// it. A part counts as storied when a `.stories.tsx` file imports it. Fails, listing the
// parts without one. From Fafytib Design → Guide/templates (piece 8); first written in
// a first project, the KNOWN_WITHOUT list in one project. Pup: in `npm run lint`, so CI runs it (I-055).
// Usage: node scripts/missing-stories.mjs   (from the folder with package.json)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
// Folders under src/ that hold parts and screens. Set to the project's own
// (components/, features/...).
const ROOTS = ['app', 'features', 'shared'];

// Files under ROOTS that are not parts (hooks, helpers, contexts), each with the reason.
// Example: 'parts/Menu/useMenu.tsx': 'a hook, no drawing'
const NOT_PARTS = {};

// A screen's own pieces (its pages and tabs), drawn only inside that screen, so the screen's
// story draws them: each with the screen file that imports it and whose story draws it. They
// count as storied while that screen has a story; a screen that doesn't import its piece fails. A piece another screen also uses is a part, and gets its own story.
// Example: 'screens/Portal/NotesTab.tsx': 'screens/Portal/Portal.tsx'
const SCREEN_PIECES = {
  'features/guide/GuideMenu.tsx': 'features/guide/Guide.tsx',
  'features/guide/GuidePicture.tsx': 'features/guide/Guide.tsx',
  'features/imports/ImportCategoryField.tsx': 'features/imports/ImportPage.tsx',
  'features/imports/ImportMonths.tsx': 'features/imports/ImportPage.tsx',
};

// Parts that had no story when this check came in (2026-12-16, I-055), each waiting for its own. Most are a
// page's pieces, drawn in that page's story; one moved to SCREEN_PIECES or given its story leaves this list. The
// list may only shrink: give one its story, then take it off. A part not listed here without
// a story fails the check (CLAUDE.md → Checks).
const KNOWN_WITHOUT = [
  'app/App.tsx',
  'app/AppNotifications.tsx',
  'app/AppProviders.tsx',
  'app/NotFoundPage.tsx',
  'app/pwa/ThemeColorMeta.tsx',
  'app/shell/AddDial.tsx',
  'app/shell/PhoneBars.tsx',
  'app/shell/Sidebar.tsx',
  'app/SignedInLayout.tsx',
  'features/accounts/AccountDialog.tsx',
  'features/accounts/DeleteAccountDialog.tsx',
  'features/accounts/TotalRates.tsx',
  'features/accounts/useDeleteQuestion.tsx',
  'features/auth/AuthPages.tsx',
  'features/auth/ContinueWithGoogle.tsx',
  'features/auth/GoogleLogo.tsx',
  'features/auth/useWakeNote.tsx',
  'features/budget/BudgetDialogs.tsx',
  'features/budget/BudgetLines.tsx',
  'features/budget/BudgetMade.tsx',
  'features/budget/BudgetRaises.tsx',
  'features/budget/BudgetSlip.tsx',
  'features/budget/FamilyParts.tsx',
  'features/budget/FreeBar.tsx',
  'features/budget/MonthColumn.tsx',
  'features/budget/NotCountedBox.tsx',
  'features/budget/parts.tsx',
  'features/budget/ToBudget.tsx',
  'features/categories/CategorySheet.tsx',
  'features/categories/GroupSheet.tsx',
  'features/categories/PlaceList.tsx',
  'features/family/FamilyDialogs.tsx',
  'features/family/FamilyParts.tsx',
  'features/family/JoinFamilyPage.tsx',
  'features/family/PrivacySection.tsx',
  'features/family/WhoseLens.tsx',
  'features/jars/BudgetJars.tsx',
  'features/jars/FamilyJarParts.tsx',
  'features/jars/JarMoney.tsx',
  'features/jars/JarParts.tsx',
  'features/jars/MoveFields.tsx',
  'features/jars/TakeOutToBudget.tsx',
  'features/jars/useJarDialogs.tsx',
  'features/people/InviteLinks.tsx',
  'features/people/LinksTab.tsx',
  'features/people/PeopleDialogs.tsx',
  'features/people/PeopleTab.tsx',
  'features/reports/MonthReport.tsx',
  'features/reports/ReportsHead.tsx',
  'features/reports/YearMonths.tsx',
  'features/reports/YearTable.tsx',
  'features/settings/DeleteAccountSection.tsx',
  'features/transactions/CategoryField.tsx',
  'features/transactions/DeleteTransactionDialog.tsx',
  'features/transactions/NoteField.tsx',
  'features/transactions/Picker.tsx',
  'features/transactions/RateLine.tsx',
  'features/transactions/Receipts.tsx',
  'features/transactions/SignedAmount.tsx',
  'features/transactions/SpendingCalendar.tsx',
  'features/transactions/TotalsSlip.tsx',
  'features/transactions/TransactionDialog.tsx',
  'features/transactions/TransactionFilters.tsx',
  'features/transactions/TransferAccounts.tsx',
  'features/transactions/WeekStrip.tsx',
  'features/transactions/WhereItWent.tsx',
  'shared/ui/CountUp.tsx',
];

const rel = (file) => path.relative(SRC, file).split(path.sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = ROOTS.flatMap((root) => walk(path.join(SRC, root)));
const stories = walk(SRC).filter((f) => f.endsWith('.stories.tsx'));

const isPart = (f) => {
  if (!f.endsWith('.tsx') || f.endsWith('.stories.tsx') || f.endsWith('.test.tsx')) return false;
  const r = rel(f);
  return !Object.keys(NOT_PARTS).some((skip) => r === skip || r.startsWith(`${skip}/`));
};

// Every module a file imports, as src-relative paths without extension.
function importsOf(file) {
  const out = new Set();
  // Comments and type-only imports don't draw the part, so they don't count.
  const code = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    .replace(/import\s+type\s[^;]*?from\s*['"][^'"]+['"]/g, '');
  for (const [, spec] of code.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) {
    let target;
    if (spec.startsWith('@/')) target = path.join(SRC, spec.slice(2));
    else if (spec.startsWith('.')) target = path.resolve(path.dirname(file), spec);
    else continue;
    out.add(
      rel(target)
        .replace(/\.tsx?$/, '')
        .replace(/\/index$/, ''),
    );
  }
  return out;
}

const imported = new Set(stories.flatMap((story) => [...importsOf(story)]));
const ownStory = (r) => {
  const bare = r.replace(/\.tsx$/, '');
  return imported.has(bare) || imported.has(bare.replace(/\/index$/, ''));
};
const hasStory = (f) => {
  const r = rel(f);
  return ownStory(r) || (r in SCREEN_PIECES && ownStory(SCREEN_PIECES[r]));
};

const parts = files.filter(isPart);
const without = parts.filter((f) => !hasStory(f)).map(rel);
const missing = without.filter((r) => !KNOWN_WITHOUT.includes(r));
// A listed part that has its story now (or is gone) comes off the list, so it can't slip back.
const stale = KNOWN_WITHOUT.filter((r) => !without.includes(r));
// A screen piece that is gone, or whose screen is, comes off SCREEN_PIECES.
const gone = Object.entries(SCREEN_PIECES)
  .filter(
    ([piece, screen]) => !existsSync(path.join(SRC, piece)) || !existsSync(path.join(SRC, screen)),
  )
  .map(([piece]) => piece);
// The screen named for a piece must draw it: import it itself. Otherwise its story doesn't.
const bare = (r) => r.replace(/\.tsx?$/, '').replace(/\/index$/, '');
const notDrawn = Object.entries(SCREEN_PIECES)
  .filter(
    ([piece, screen]) =>
      !gone.includes(piece) && !importsOf(path.join(SRC, screen)).has(bare(piece)),
  )
  .map(([piece, screen]) => `${piece} (not imported by ${screen})`);

if (!parts.length) {
  console.error(
    `No parts found under src/${ROOTS.join(', src/')}. Set ROOTS in scripts/missing-stories.mjs to the folders that hold them.`,
  );
  process.exit(1);
}
if (missing.length) {
  console.error(
    `${missing.length} part(s) without a Storybook story (every part needs one; see CLAUDE.md):\n  ${missing.join('\n  ')}`,
  );
}
if (stale.length) {
  console.error(
    `Take these off KNOWN_WITHOUT in scripts/missing-stories.mjs (they have a story now, or are gone):\n  ${stale.join('\n  ')}`,
  );
}
if (gone.length) {
  console.error(
    `Take these off SCREEN_PIECES in scripts/missing-stories.mjs (the piece or its screen is gone):\n  ${gone.join('\n  ')}`,
  );
}
if (notDrawn.length) {
  console.error(
    `These SCREEN_PIECES aren't drawn by the screen named for them; name the screen that imports each, or give it its own story:\n  ${notDrawn.join('\n  ')}`,
  );
}
if (missing.length || stale.length || gone.length || notDrawn.length) process.exit(1);
console.log(
  without.length
    ? `Stories: ${parts.length - without.length} of ${parts.length} parts have one; ${without.length} listed to get theirs.`
    : `Stories: all ${parts.length} parts have one.`,
);
