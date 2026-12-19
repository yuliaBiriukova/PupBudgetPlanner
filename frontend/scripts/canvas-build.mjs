// Builds a design canvas prototype the way the canvas does (I-055), so it is checked before the owner sees it:
// the canvas's own build (the app's Vite config, the stage file, the app's ESLint), its stage.js and stage.css
// written to a folder the design check takes.
// Usage (in frontend/): npm run canvas:build -- <prototype.tsx> [--shared <shared.tsx>] [--out <folder>]
// (--shared: the round's prototypeShared file, which the prototype imports as "./shared")
// then: npm run design:check -- <folder>. The out folder defaults to test-results/canvas/<file name>.
// Fafytib Design is found in its install folders (the newest runtime), or set FAFYTIB_RUNTIME to a runtime folder.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const out = outIndex >= 0 ? resolve(args.splice(outIndex, 2)[1]) : undefined;
const sharedIndex = args.indexOf('--shared');
const shared =
  sharedIndex >= 0 ? readFileSync(resolve(args.splice(sharedIndex, 2)[1]), 'utf8') : undefined;
const [file] = args;
if (!file) {
  console.error(
    'Usage: npm run canvas:build -- <prototype.tsx> [--shared <shared.tsx>] [--out <folder>]',
  );
  process.exit(2);
}

function newestRuntime() {
  if (process.env.FAFYTIB_RUNTIME) return process.env.FAFYTIB_RUNTIME;
  const places = [
    process.env.LOCALAPPDATA &&
      join(process.env.LOCALAPPDATA, 'Programs', 'Fafytib Design', 'runtimes'),
    process.env.ProgramFiles && join(process.env.ProgramFiles, 'Fafytib Design', 'runtimes'),
    'E:/Program Files/Fafytib Design/runtimes',
  ].filter(Boolean);
  for (const place of places) {
    if (!existsSync(place)) continue;
    const newest = readdirSync(place)
      .filter((name) => /^\d+$/.test(name))
      .sort((a, b) => (BigInt(a) < BigInt(b) ? 1 : -1))[0];
    if (newest) return join(place, newest);
  }
  return undefined;
}

const runtime = newestRuntime();
const builder = runtime && join(runtime, 'packages', 'connector', 'src', 'prototype.ts');
if (!builder || !existsSync(builder)) {
  console.error('Fafytib Design is not found: set FAFYTIB_RUNTIME to its runtime folder.');
  process.exit(2);
}

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { buildPrototype } = await import(pathToFileURL(builder).href);
const result = await buildPrototype({
  project,
  source: readFileSync(resolve(file), 'utf8'),
  shared,
});
if ('problems' in result) {
  console.error(result.problems.join('\n'));
  process.exit(1);
}
const folder = out ?? resolve(project, 'test-results', 'canvas', basename(file, '.tsx'));
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, 'stage.js'), result.js);
writeFileSync(join(folder, 'stage.css'), result.css);
console.log(`Built in ${result.ms} ms: ${folder}`);
