// Rules for words on screen (DESIGN.md → Words) beyond the banned list. First written in
// One project (its tools/eslint-plugin-<project>/words.js, 2026-11-15); this is the shared copy.
import { inClassContext } from './banned.js'

const textOf = (node) => {
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : null
  if (node.type === 'TemplateElement') return node.value.cooked ?? node.value.raw
  if (node.type === 'JSXText') return node.value
  return null
}

// A CSS font list keeps its straight quotes: `fontFamily: 'ui-serif, "Times New Roman", serif'`,
// in a style object, a theme, a JSX prop, or CSS text (`font-family: "Times New Roman"`).
const FONT_KEY = /^(font|fontFamily|font-family)$/
function isFontList(node, text) {
  if (/font-family\s*:/.test(text)) return true
  for (let p = node.parent, depth = 0; p && depth < 5; p = p.parent, depth++) {
    if (p.type === 'Property') return FONT_KEY.test(String(p.key?.name ?? p.key?.value))
    if (p.type === 'JSXAttribute') return FONT_KEY.test(String(p.name.name))
    if (!['ArrayExpression', 'BinaryExpression', 'TemplateLiteral', 'CallExpression', 'MemberExpression', 'ConditionalExpression', 'LogicalExpression', 'JSXExpressionContainer'].includes(p.type)) return false
  }
  return false
}

// Code, not words: module names, object keys, a JSON sample or a variable's quoted value (run
// data keeps straight quotes), a CSS selector (`[aria-label="…"]`), class names, a font list.
function isCode(node, text) {
  const parent = node.parent
  if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(parent?.type)) return true
  if (parent?.type === 'Property' && parent.key === node) return true
  if (parent?.type === 'TSLiteralType') return false
  if (/^\s*[[{]/.test(text) || /"\s*:/.test(text) || /^"[^"]*"$/.test(text)) return true
  if (/\[[\w-]+[*^$|~]?="|^"\]/.test(text)) return true
  if (isFontList(node, text)) return true
  return inClassContext(node)
}

// A letter, a straight apostrophe, a letter: "don't", "Flow's". Also a plural's "flows' ".
const APOSTROPHE = /(?<=\p{L})'(?=\p{L})|(?<=\p{L}s)'(?=[\s.,]|$)/u
// Straight quote marks around words: Type "Name".
const QUOTES = /(^|[\s(])"([^"\n]*\p{L}[^"\n]*)"(?=$|[\s.,:;!?)])/u

function curlyText(text) {
  return text
    .replace(new RegExp(APOSTROPHE.source, 'gu'), '’')
    .replace(new RegExp(QUOTES.source, 'gu'), (_, before, words) => `${before}“${words}”`)
}

export const curlyQuotes = {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'Curly apostrophes and quote marks in words on screen' },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode
    function check(node) {
      const text = textOf(node)
      if (!text || isCode(node, text)) return
      const apostrophe = APOSTROPHE.test(text)
      if (!apostrophe && !QUOTES.test(text)) return
      context.report({
        node,
        message: apostrophe
          ? 'A straight apostrophe. Use ’ ("don’t") (DESIGN.md → Words).'
          : 'Straight quote marks. Use “ ” (DESIGN.md → Words).',
        fix(fixer) {
          if (node.type === 'Literal' && node.parent?.type === 'JSXAttribute') {
            // A JSX attribute has no escapes: only its quote marks change (entities kept).
            const raw = source.getText(node)
            const inner = raw.slice(1, -1).replace(/&apos;|&#39;/g, "'").replace(/&quot;|&#34;/g, '"')
            return fixer.replaceText(node, `${raw[0]}${curlyText(inner)}${raw[0]}`)
          }
          if (node.type === 'Literal') {
            const quote = source.getText(node)[0]
            const escaped = curlyText(text).replace(/\\/g, '\\\\').replace(new RegExp(quote, 'g'), `\\${quote}`).replace(/\n/g, '\\n')
            return fixer.replaceText(node, `${quote}${escaped}${quote}`)
          }
          if (node.type === 'TemplateElement') {
            return fixer.replaceText(node, curlyText(source.getText(node).replace(/\\'/g, "'")))
          }
          // JSX text keeps its other entities (`&lt;`, `&nbsp;`): only the quote marks change.
          const raw = source.getText(node).replace(/&apos;|&#39;/g, "'").replace(/&quot;|&#34;/g, '"')
          return fixer.replaceText(node, curlyText(raw))
        },
      })
    }
    return { Literal: check, TemplateElement: check, JSXText: check }
  },
}

// Props and keys that hold words a person reads.
const SHOWN = /^(aria-label|alt|children)$|(label|title|placeholder|description|hint|message|text|empty|tooltip|caption|heading)$/i

function shownStrings(node) {
  if (!node) return []
  if (node.type === 'Literal' && typeof node.value === 'string') return [node.value]
  if (node.type === 'TemplateLiteral') return node.quasis.map((q) => q.value.cooked ?? q.value.raw)
  if (node.type === 'JSXExpressionContainer') return shownStrings(node.expression)
  if (node.type === 'ConditionalExpression') return [...shownStrings(node.consequent), ...shownStrings(node.alternate)]
  if (node.type === 'LogicalExpression') return shownStrings(node.right)
  return []
}

// The project's word list (DESIGN.md → Words → Word list) as options:
// `{ words: [{ not: '\\bblocks?\\b', say: 'stage' }] }`. `not` is a regular expression,
// case-insensitive unless `caseSensitive`. Only phrases that can't mean anything else; the
// reviewer reads for the rest.
export const wordList = {
  meta: {
    type: 'problem',
    docs: { description: 'One name for each thing (DESIGN.md → Word list)' },
    schema: [{
      type: 'object',
      properties: {
        words: {
          type: 'array',
          items: {
            type: 'object',
            properties: { not: { type: 'string' }, say: { type: 'string' }, caseSensitive: { type: 'boolean' } },
            required: ['not', 'say'],
            additionalProperties: false,
          },
        },
      },
      additionalProperties: false,
    }],
  },
  create(context) {
    const words = (context.options[0]?.words ?? []).map((w) => [new RegExp(w.not, w.caseSensitive ? 'u' : 'iu'), w.say])
    if (!words.length) return {}
    function check(node, texts) {
      for (const text of texts) {
        const hit = words.find(([pattern]) => pattern.test(text))
        if (hit) {
          const found = hit[0].exec(text)[0]
          context.report({ node, message: `"${found}" isn't this project's word: say ${hit[1]} (DESIGN.md → Word list).` })
          return
        }
      }
    }
    return {
      JSXText(node) { check(node, [node.value]) },
      JSXExpressionContainer(node) {
        if (node.parent.type === 'JSXElement' || node.parent.type === 'JSXFragment') check(node, shownStrings(node.expression))
      },
      JSXAttribute(node) {
        if (SHOWN.test(String(node.name.name))) check(node, shownStrings(node.value))
      },
      Property(node) {
        const key = node.key?.name ?? node.key?.value
        if (typeof key === 'string' && SHOWN.test(key)) check(node, shownStrings(node.value))
      },
    }
  },
}
