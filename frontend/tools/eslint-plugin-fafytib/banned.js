// The banned list as lint (Guide → The banned list), for every project /design-setup
// prepares. First written in a first project (its scripts/bannedRules.js, 2026-11-05);
// this is the shared copy the templates point at. A project turns each rule on only
// after the owner has ruled on its finds, and exempts what he kept file by file, so the
// rules stop new cases only.

const LOOK = {
  font: 'A banned font (Inter, Roboto, Arial, Open Sans, Lato, Space Grotesk). Use the project\'s own (DESIGN.md).',
  gradient: 'A gradient. A new one is the owner\'s call (DESIGN.md → Banned list).',
  gradientText: 'Gradient text. Banned (DESIGN.md → Banned list).',
  glow: 'A glow. Banned (DESIGN.md → Banned list).',
  emoji: 'An emoji as an icon. Use the project\'s icon set (DESIGN.md → Banned list).',
  uppercase: 'A hand-made uppercase label. Use the project\'s label part (DESIGN.md → Banned list).',
}

const BANNED_FONT = /^\s*['"]?(Inter|Roboto|Arial|Open Sans|Lato|Space Grotesk)\b/
const FONT_CLASS = /(^|[\s:])font-\[['"_]*(Inter|Roboto|Arial|Open_Sans|Lato|Space_Grotesk)/
const GRADIENT = /(^|[\s:!])(bg-gradient-to-|bg-linear-|bg-radial|bg-conic)|\b(linear|radial|conic)-gradient\(/
const GRADIENT_TEXT = /(^|[\s:!])bg-clip-text\b|background-clip:\s*text/
// A blurred shadow that doesn't move: a glow. `0_0_0_1px` (no blur) is an outline.
const GLOW = /(^|[\s:!])(drop-)?shadow-\[0_0_(?!0[_\]])/
const UPPERCASE = /(^|[\s:!])uppercase($|\s)/
// Pictures that draw as emoji by default; arrows, ©, ™, ▶ and ⚠ stay text.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u

// Text a person reads: JSX text and {…} children, props named like a label, title,
// hint or description, and a toast's message and description.
const SHOWN_ATTR = /^(aria-label|alt)$|(label|title|placeholder|description|hint)$/i
const CLASS_CALLS = new Set(['cn', 'clsx', 'cva', 'twMerge'])

/** Whether a string sits where class names go: a className, cn(), or a variable named for classes. */
export function inClassContext(node) {
  for (let p = node.parent, depth = 0; p && depth < 6; p = p.parent, depth++) {
    if (p.type === 'JSXAttribute') return /class/i.test(String(p.name.name))
    if (p.type === 'CallExpression') return p.callee.type === 'Identifier' && CLASS_CALLS.has(p.callee.name)
    if (p.type === 'VariableDeclarator') return p.id.type === 'Identifier' && /class|cls/i.test(p.id.name)
    if (p.type === 'Property') return /class/i.test(String(p.key.name ?? p.key.value))
  }
  return false
}

function stringsOf(node) {
  if (!node) return []
  if (node.type === 'Literal' && typeof node.value === 'string') return [node.value]
  if (node.type === 'TemplateLiteral') return node.quasis.map((q) => q.value.cooked ?? q.value.raw)
  if (node.type === 'JSXExpressionContainer') return stringsOf(node.expression)
  if (node.type === 'ConditionalExpression') return [...stringsOf(node.consequent), ...stringsOf(node.alternate)]
  if (node.type === 'LogicalExpression') return stringsOf(node.right)
  return []
}

function isToast(callee) {
  if (callee.type === 'Identifier') return callee.name === 'toast'
  return callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'toast'
}

/** Every shown text node and its strings: (node, text) pairs. */
function shownText(report) {
  return {
    JSXText(node) { if (node.value.trim()) report(node, node.value) },
    JSXExpressionContainer(node) {
      if (node.parent.type !== 'JSXElement' && node.parent.type !== 'JSXFragment') return
      for (const s of stringsOf(node.expression)) report(node, s)
    },
    JSXAttribute(node) {
      const name = typeof node.name.name === 'string' ? node.name.name : ''
      if (!SHOWN_ATTR.test(name)) return
      for (const s of stringsOf(node.value)) report(node, s)
    },
    CallExpression(node) {
      if (!isToast(node.callee) || !node.arguments.length) return
      for (const s of stringsOf(node.arguments[0])) report(node, s)
      const options = node.arguments[1]
      if (options?.type !== 'ObjectExpression') return
      for (const prop of options.properties) {
        if (prop.type === 'Property' && prop.key.name === 'description') for (const s of stringsOf(prop.value)) report(node, s)
      }
    },
  }
}

export const bannedLooks = {
  meta: {
    type: 'problem',
    docs: { description: 'No looks from the banned list' },
    schema: [{
      type: 'object',
      properties: { allowUppercase: { type: 'boolean' }, allowGradient: { type: 'boolean' }, allowEmoji: { type: 'boolean' } },
      additionalProperties: false,
    }],
  },
  create(context) {
    const opts = context.options[0] ?? {}
    const check = (node, text) => {
      if (FONT_CLASS.test(text)) context.report({ node, message: LOOK.font })
      if (!opts.allowGradient && GRADIENT.test(text)) context.report({ node, message: LOOK.gradient })
      if (GRADIENT_TEXT.test(text)) context.report({ node, message: LOOK.gradientText })
      if (GLOW.test(text)) context.report({ node, message: LOOK.glow })
      if (!opts.allowUppercase && UPPERCASE.test(text) && inClassContext(node)) context.report({ node, message: LOOK.uppercase })
    }
    const emoji = shownText((node, text) => {
      if (!opts.allowEmoji && EMOJI.test(text)) context.report({ node, message: LOOK.emoji })
    })
    return {
      ...emoji,
      Literal(node) { if (typeof node.value === 'string') check(node, node.value) },
      TemplateElement(node) { check(node, node.value.cooked ?? node.value.raw) },
      Property(node) {
        const key = node.key.type === 'Identifier' ? node.key.name : node.key.value
        const value = node.value.type === 'Literal' && typeof node.value.value === 'string' ? node.value.value : null
        if (value === null) return
        if (key === 'fontFamily' && BANNED_FONT.test(value)) context.report({ node, message: LOOK.font })
        if ((key === 'backgroundClip' || key === 'WebkitBackgroundClip') && value === 'text') context.report({ node, message: LOOK.gradientText })
        if (key === 'textTransform' && value === 'uppercase' && !opts.allowUppercase) context.report({ node, message: LOOK.uppercase })
      },
    }
  },
}

// Words that keep their capitals in any project: they never count toward Title Case.
// A project adds its own product and screen names with the `names` option.
const BASE_NAMES = ['Claude', 'Figma', 'Storybook', 'Ctrl', 'Esc', 'Enter', 'Tab', 'Shift', 'PNG', 'JPEG', 'PDF', 'CSV', 'URL', 'ID', 'API']
const SMALL = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'and', 'or', 'for', 'by', 'at', 'with', 'as', 'is', 'it', 'your', 'from'])
const ACRONYM = /^[A-Z]{2,5}$/
const PUFFED = /\b(seamless(ly)?|unlock(s|ed|ing)?|elevate[sd]?|journey|delve|robust|effortless(ly)?|empower(s|ed)?|leverage[sd]?|unleash|supercharge[sd]?|game.?changer|stunning|vibrant|tapestry|realm|harness)\b/i

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function titleCaseCheck(names) {
  const single = new Set([...BASE_NAMES, ...names.filter((n) => !/\s/.test(n))])
  const phrases = names.filter((n) => /\s/.test(n))
  const phrasePattern = phrases.length ? new RegExp(`\\b(${phrases.map(escape).join('|')})\\b`, 'g') : null
  return (text) => {
    const t = text.trim()
    if (t.length > 60 || /[.?:]$/.test(t)) return false
    // A bracketed aside ("Search (Ctrl+Q)") doesn't make a label Title Case.
    let rest = t.replace(/\([^)]*\)/g, ' ')
    if (phrasePattern) rest = rest.replace(phrasePattern, ' ')
    const words = rest.match(/[A-Za-z][A-Za-z'’]*/g) ?? []
    if (words.length < 2 || words.length > 6) return false
    // An acronym (JSON, CSS) keeps its capitals like a name.
    const content = words.filter((w) => w.length > 1 && !SMALL.has(w.toLowerCase()) && !single.has(w) && !ACRONYM.test(w))
    return content.length >= 2 && content.every((w) => /^[A-Z]/.test(w))
  }
}

const WORD = {
  exclamation: 'An exclamation mark. Calm by default (DESIGN.md → Words).',
  puffed: 'A puffed-up word. Say it plainly (DESIGN.md → Words).',
  titleCase: 'Title Case. Sentence case everywhere; only names keep capitals (DESIGN.md → Words). A name goes in the rule\'s `names` option in eslint.config.js.',
}

export const bannedWords = {
  meta: {
    type: 'problem',
    docs: { description: 'No AI-text tells in on-screen words' },
    schema: [{
      type: 'object',
      properties: { names: { type: 'array', items: { type: 'string' } } },
      additionalProperties: false,
    }],
  },
  create(context) {
    const isTitleCase = titleCaseCheck(context.options[0]?.names ?? [])
    return shownText((node, text) => {
      if (/![\s"”)]|!$/.test(text.trim())) context.report({ node, message: WORD.exclamation })
      if (PUFFED.test(text)) context.report({ node, message: WORD.puffed })
      if (node.type !== 'CallExpression' && isTitleCase(text)) context.report({ node, message: WORD.titleCase })
    })
  },
}
