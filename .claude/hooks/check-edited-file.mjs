// PostToolUse hook (Edit|Write): checks the one file Claude just changed, so a mistake
// surfaces while Claude is still in the file. Runs from the nearest folder with a
// package.json above the file (the project root, or storybook/ on the Figma path):
//   .js/.jsx/.ts/.tsx (and .mjs/.cjs/.mts/.cts) -> lint that file
//   .ts/.tsx/.mts/.cts                          -> type-check that folder
// Exit 2 hands the error back to Claude; exit 0 is silent.
// From Fafytib Design → Guide/templates (piece 8).
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const input = JSON.parse(await new Promise((resolve) => {
  let data = ''
  process.stdin.on('data', (c) => { data += c })
  process.stdin.on('end', () => resolve(data || '{}'))
}))

const file = input.tool_input?.file_path || input.tool_response?.filePath
if (!file) process.exit(0)

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const abs = path.resolve(file)
const rel = path.relative(root, abs).split(path.sep).join('/')
if (rel.startsWith('..') || /(^|\/)(node_modules|dist|storybook-static|\.fafytib-stage)\//.test(rel)) {
  process.exit(0)
}

// The nearest folder above the file that has its own tools installed.
let dir = path.dirname(abs)
while (!existsSync(path.join(dir, 'node_modules', 'eslint')) && dir.length > root.length) dir = path.dirname(dir)
if (!existsSync(path.join(dir, 'node_modules', 'eslint'))) process.exit(0)

// Run the tools through node directly: no shell, so a space in a folder name is safe.
function run(label, script, args) {
  const tool = path.join(dir, script)
  if (!existsSync(tool)) return
  try {
    execFileSync(process.execPath, [tool, ...args], { cwd: dir, stdio: 'pipe', timeout: 90_000 })
  } catch (err) {
    const out = `${err.stdout || ''}${err.stderr || ''}`.trim().split('\n').slice(-40).join('\n')
    process.stderr.write(`${label} failed for ${rel}. Fix this before moving on:\n${out}\n`)
    process.exit(2)
  }
}

if (/\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/.test(rel)) {
  run('Lint', 'node_modules/eslint/bin/eslint.js', ['--quiet', '--no-warn-ignored', abs])
}
if (/\.(ts|tsx|mts|cts)$/.test(rel) && existsSync(path.join(dir, 'tsconfig.json'))) {
  run('Type-check', 'node_modules/typescript/bin/tsc', ['-b'])
}
process.exit(0)
