// The project's own lint rules (CLAUDE.md → Hard rules, COLORS.md, DESIGN.md → Words).
// They read every string a person could see: plain strings, template strings and JSX
// text. Comments are not checked.
import {
  ARBITRARY_PROPERTY,
  ARBITRARY_VALUE,
  COLOR_FUNCTION,
  HEX_COLOR,
  LONG_DASH,
  PALETTE_CLASS,
  RAW_LENGTH,
  namedColorIn,
} from './patterns.js'
import { bannedLooks, bannedWords } from './banned.js'
import { curlyQuotes, wordList } from './words.js'

function textOf(node) {
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : null
  if (node.type === 'TemplateElement') return node.value.cooked ?? node.value.raw
  if (node.type === 'JSXText') return node.value
  return null
}

function attributeName(node) {
  return node.parent?.type === 'JSXAttribute' ? node.parent.name.name : null
}

// Text a person reads, or a link target: "#12" there is a number or an anchor, not a color.
function isTextOrAnchor(node) {
  return node.type === 'JSXText' || ['href', 'id', 'htmlFor'].includes(attributeName(node))
}

const globalOf = (pattern) => new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`)

// Each check: [pattern, message, skip(node, found, text, index)]. Every match in a string is
// tried, so an allowed value first ("cursor-[inherit] w-[13px]") doesn't hide a later one.
function stringListeners(context, checks) {
  const compiled = checks.map(([pattern, message, skip]) => [globalOf(pattern), message, skip])
  function check(node) {
    const text = textOf(node)
    if (!text) return
    for (const [pattern, message, skip] of compiled) {
      for (const match of text.matchAll(pattern)) {
        if (skip?.(node, match[0], text, match.index)) continue
        context.report({ node, message: message.replace('{{found}}', match[0].trim()) })
        return
      }
    }
  }
  return { Literal: check, TemplateElement: check, JSXText: check }
}

// A fixed string however it's written: "red", {'red'}, {`red`}. Null if anything is inserted.
function staticString(node) {
  if (node?.type === 'JSXExpressionContainer') return staticString(node.expression)
  if (node?.type === 'Literal') return typeof node.value === 'string' ? node.value : null
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked
  return null
}

function propertyName(property) {
  return property.key?.name ?? property.key?.value ?? ''
}

// Responsive values in MUI's `sx` (`p: { xs: 1, md: 2 }`): the size belongs to `p`.
const BREAKPOINTS = new Set(['xs', 'sm', 'md', 'lg', 'xl'])

// Every [key, value] a style object sets. `style` is flat; MUI's `sx` and `styled()` objects
// nest selectors (`'&:hover': {...}`), breakpoints and arrays, so those are walked through.
// A variant's `props` (`variants: [{ props: { size: 'small' }, style }]`) says when, not how.
function styleEntries(node, nested, key = '', out = []) {
  if (!node) return out
  if (node.type === 'ObjectExpression') {
    for (const property of node.properties) {
      if (property.type !== 'Property') continue
      const name = propertyName(property)
      if (nested && name === 'props') continue
      const own = BREAKPOINTS.has(name) && key ? key : name
      const value = property.value
      if (nested && ['ObjectExpression', 'ArrayExpression', 'LogicalExpression', 'ConditionalExpression'].includes(value.type)) {
        styleEntries(value, nested, own, out)
      } else out.push([own, value])
    }
  } else if (nested && node.type === 'ArrayExpression') {
    for (const element of node.elements) styleEntries(element, nested, key, out)
  } else if (nested && node.type === 'LogicalExpression') styleEntries(node.right, nested, key, out)
  else if (nested && node.type === 'ConditionalExpression') {
    styleEntries(node.consequent, nested, key, out)
    styleEntries(node.alternate, nested, key, out)
  } else if (key) out.push([key, node])
  return out
}

// What a style function returns: `(theme) => ({...})`, or its `return {...}`.
function styleBody(node) {
  if (node?.type !== 'ArrowFunctionExpression' && node?.type !== 'FunctionExpression') return node
  return node.body.type === 'BlockStatement'
    ? node.body.body.find((statement) => statement.type === 'ReturnStatement')?.argument
    : node.body
}

// `style={{...}}` (flat) and MUI's `sx={...}` (nested, or a function of the theme); `sx`
// marks MUI's own number rules.
function attributeStyles(node) {
  const name = node.name.name
  if (name !== 'style' && name !== 'sx') return null
  const expression = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : null
  if (!expression) return null
  if (name === 'style') return expression.type === 'ObjectExpression' ? { tree: expression, sx: false, entries: styleEntries(expression, false) } : null
  return { tree: expression, sx: true, entries: styleEntries(styleBody(expression), true) }
}

function isStyled(node) {
  if (node?.type === 'Identifier') return node.name === 'styled'
  if (node?.type === 'MemberExpression') return isStyled(node.object)
  if (node?.type === 'CallExpression') return isStyled(node.callee)
  return false
}

// The style object of a `styled()` or `css()` call: `styled('div')({...})`, `styled.div({...})`,
// `styled(Box)(({ theme }) => ({...}))`, `css({...})`. Bare `styled(Box, options)` holds no style.
function callStyles(node) {
  const callee = node.callee
  const styling = (callee.type === 'Identifier' && callee.name === 'css') || (isStyled(callee) && !(callee.type === 'Identifier'))
  if (!styling) return []
  return node.arguments.flatMap((argument) => {
    const body = styleBody(argument)
    return body?.type === 'ObjectExpression' ? styleEntries(body, true) : []
  })
}

// `styled.div`...``, `styled(Box)`...``, `css`...``: the CSS text between the inserts.
function isStyledTag(tag) {
  return (tag.type === 'Identifier' && tag.name === 'css') || isStyled(tag)
}

// A part's look in MUI's theme, read as plain CSS like `styled()` (a number there is pixels,
// not a theme step): `styleOverrides` (a slot each, an object or a function of the theme), and
// a component entry's `variants` (`{ props, style }`), in `createTheme({ components })` or a
// part's own theme file. The theme's `spacing`, `shape` and `typography` define the scale and
// aren't read. Null when the property is neither.
function themeStyles(property) {
  const name = propertyName(property)
  const value = property.value
  if (name === 'styleOverrides' && value.type === 'ObjectExpression') {
    const entries = value.properties
      .filter((slot) => slot.type === 'Property')
      .flatMap((slot) => styleEntries(styleBody(slot.value), true))
    return { tree: value, entries }
  }
  if (name === 'variants' && value.type === 'ArrayExpression') {
    // Only a component entry's (`MuiButton: { variants }`); inside `styleOverrides` or
    // `styled()` the variants are read with the rest of that style.
    const entry = property.parent
    const owner = entry.parent?.type === 'Property' ? propertyName(entry.parent) : ''
    const siblings = entry.properties.map((p) => (p.type === 'Property' ? propertyName(p) : ''))
    if (/^Mui[A-Z]/.test(owner) || siblings.includes('styleOverrides') || siblings.includes('defaultProps')) {
      return { tree: value, entries: styleEntries(value, true) }
    }
  }
  return null
}

// A style kept in a constant typed as one: `const row: CSSObject = {...}` (plain CSS), or
// `const card: SxProps<Theme> = {...}` (read as `sx`). `satisfies` and `as` count too.
const STYLE_TYPES = new Map([['CSSObject', false], ['CSSProperties', false], ['SxProps', true], ['SystemStyleObject', true]])

function typeName(annotation) {
  const type = annotation?.typeAnnotation ?? annotation
  if (type?.type !== 'TSTypeReference') return null
  return type.typeName.type === 'Identifier' ? type.typeName.name : type.typeName.right?.name ?? null
}

function constantStyles(declarator) {
  let init = declarator.init
  let name = typeName(declarator.id.typeAnnotation)
  if (init?.type === 'TSSatisfiesExpression' || init?.type === 'TSAsExpression') {
    name = name ?? typeName(init.typeAnnotation)
    init = init.expression
  }
  if (!init || !STYLE_TYPES.has(name)) return null
  return { tree: init, sx: STYLE_TYPES.get(name), entries: styleEntries(styleBody(init), true) }
}

// A chain of matchers that starts at `expect(…)`: `expect(x).toBe(…)`, `expect(x).not.toHaveStyle(…)`,
// `expect.soft(x).toBe(…)`, `await expect(x).resolves.toBe(…)`.
function isExpectChain(node) {
  for (let n = node; n;) {
    if (n.type === 'CallExpression') {
      const callee = n.callee
      if (callee.type === 'Identifier' && callee.name === 'expect') return true
      if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'expect') return true
      n = callee
    } else if (n.type === 'MemberExpression') n = n.object
    else if (n.type === 'AwaitExpression') n = n.argument
    else return false
  }
  return false
}

// A color a test expects to read back paints nothing: a story's play check compares the
// painted color with `expect(getComputedStyle(el).color).toBe('rgb(128, 86, 168)')`.
function inExpectation(node) {
  for (let child = node, p = node.parent; p; child = p, p = p.parent) {
    // Code run or drawn inside the expectation (`expect(<Box sx={...} />)`) still paints.
    if (/Function/.test(p.type) || p.type === 'JSXElement' || p.type === 'JSXFragment') return false
    if (p.type === 'CallExpression' && p.arguments.includes(child) && isExpectChain(p)) return true
  }
  return false
}

const COLOR_MESSAGE = 'Hand-typed color "{{found}}". Use a color token (COLORS.md).'
const PAINT_ATTRIBUTES = ['fill', 'stroke', 'color', 'stopColor', 'floodColor', 'lightingColor']

// What paints with `color` or `fill`: an HTML or SVG element (`motion.path` too) and an icon
// (`<CheckIcon color="red">` hands it to its SVG). On any other part (`<Badge color="grey">`)
// a plain color word names one of its looks; a hex or rgb() there is still caught as text.
function paints(attribute) {
  const name = attribute.parent?.type === 'JSXOpeningElement' ? attribute.parent.name : null
  if (name?.type === 'JSXNamespacedName') return true
  if (name?.type === 'JSXMemberExpression') {
    return (name.object.type === 'JSXIdentifier' && name.object.name === 'motion') || /Icon$/.test(name.property.name)
  }
  return name?.type === 'JSXIdentifier' && (/^[a-z]/.test(name.name) || /Icon$/.test(name.name))
}

const noRawColor = {
  meta: { type: 'problem', docs: { description: 'Colors come from tokens only' }, schema: [] },
  create(context) {
    const report = (node, found) => context.report({ node, message: COLOR_MESSAGE.replace('{{found}}', found) })
    const checkEntries = (entries) => {
      for (const [, valueNode] of entries) {
        const value = staticString(valueNode)
        const found = value && namedColorIn(value)
        if (found) report(valueNode, found)
      }
    }
    return {
      ...stringListeners(context, [
        [HEX_COLOR, COLOR_MESSAGE, (node) => isTextOrAnchor(node) || inExpectation(node)],
        [COLOR_FUNCTION, COLOR_MESSAGE, inExpectation],
        [PALETTE_CLASS, 'Raw palette class "{{found}}". Use a color token class like bg-surface (COLORS.md).', inExpectation],
      ]),
      JSXAttribute(node) {
        const paint = PAINT_ATTRIBUTES.includes(node.name.name) && paints(node) && staticString(node.value)
        const paintColor = paint && namedColorIn(paint)
        if (paintColor) report(node.value, paintColor)
        checkEntries(attributeStyles(node)?.entries ?? [])
      },
      CallExpression(node) {
        checkEntries(callStyles(node))
      },
      Property(node) {
        checkEntries(themeStyles(node)?.entries ?? [])
      },
      VariableDeclarator(node) {
        checkEntries(constantStyles(node)?.entries ?? [])
      },
      TaggedTemplateExpression(node) {
        if (!isStyledTag(node.tag)) return
        for (const quasi of node.quasi.quasis) {
          for (const [, value] of (quasi.value.cooked ?? quasi.value.raw).matchAll(/[\w-]+\s*:\s*([^;{}]+)/g)) {
            const found = namedColorIn(value)
            if (found) {
              report(quasi, found)
              return
            }
          }
        }
      },
    }
  },
}

// Properties whose plain numbers aren't sizes.
const UNITLESS = new Set(['flex', 'flexGrow', 'flexShrink', 'order', 'zIndex', 'opacity', 'fontWeight'])
// MUI's `sx` reads a plain number on these from the theme (`p: 2` is two spacing steps,
// `borderRadius: 1` the theme's corner, `boxShadow: 1` its first shadow) or as its own
// shorthand (`border: 1` is a 1px line, as Tailwind's `border`).
const SX_SCALE = new Set([
  'm', 'mt', 'mr', 'mb', 'ml', 'mx', 'my', 'p', 'pt', 'pr', 'pb', 'pl', 'px', 'py',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'marginX', 'marginY',
  'marginInline', 'marginInlineStart', 'marginInlineEnd', 'marginBlock', 'marginBlockStart', 'marginBlockEnd',
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'paddingX', 'paddingY',
  'paddingInline', 'paddingInlineStart', 'paddingInlineEnd', 'paddingBlock', 'paddingBlockStart', 'paddingBlockEnd',
  'gap', 'rowGap', 'columnGap', 'borderRadius', 'boxShadow',
  'border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft',
])
// In `sx`, a number from 0 to 1 on these is a share of the parent (`width: 1/2` is 50%).
const SX_SHARE = new Set(['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'flexBasis'])
// Said for Tailwind and MUI alike: a project with no size scale yet counts its old finds, and
// its DESIGN.md says where sizes come from.
const STYLE_MESSAGE = 'Hand-typed size in a style. Use the project\'s sizes: a named class, the theme\'s spacing or a size token (DESIGN.md).'

function staticNumber(value) {
  if (value.type === 'Literal') return typeof value.value === 'number' ? value.value : null
  if (value.type === 'UnaryExpression' && value.operator === '-') {
    const n = staticNumber(value.argument)
    return n === null ? null : -n
  }
  if (value.type === 'BinaryExpression' && value.operator === '/') {
    const [a, b] = [staticNumber(value.left), staticNumber(value.right)]
    return a === null || b === null || b === 0 ? null : a / b
  }
  return null
}

function handTypedStyleValue(value) {
  if (value.type === 'Literal') {
    if (typeof value.value === 'number') return value.value !== 0
    return typeof value.value === 'string' && (RAW_LENGTH.test(value.value) || /\d%/.test(value.value))
  }
  if (value.type === 'UnaryExpression') return handTypedStyleValue(value.argument)
  if (value.type === 'BinaryExpression') return handTypedStyleValue(value.left) || handTypedStyleValue(value.right)
  if (value.type === 'TemplateLiteral') {
    // `${13}px` hides the number in an expression; the unit after it gives it away.
    return value.quasis.some((q) => RAW_LENGTH.test(q.value.raw) || /^(px|rem|em|%)/.test(q.value.raw))
  }
  return false
}

function handTypedEntry([name, value], sx) {
  if (!value || UNITLESS.has(name) || name.startsWith('--')) return false
  if (sx) {
    const n = staticNumber(value)
    if (n !== null && SX_SCALE.has(name)) return false
    if (n !== null && SX_SHARE.has(name) && n > 0 && n <= 1) return false
  }
  return handTypedStyleValue(value)
}

// Windows high contrast colors: the system picks them, so they are no typed color. Only under
// `forced-colors:`; anywhere else they would paint the normal look.
// Any case, as a utility (`bg-[Canvas]`, `bg-[color:canvas]`) or a property (`[color:Highlight]`).
const SYSTEM_COLOR = /(?:-\[|^!?\[[a-z-]+:)(?:color:)?(Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)\]$/i

// The whole class a match sits in, with its variants (`forced-colors:outline-[Highlight]`).
function classAt(text, index, length) {
  const start = text.lastIndexOf(' ', index) + 1
  const end = text.indexOf(' ', index + length)
  return text.slice(start, end < 0 ? undefined : end)
}

// A value with no number left once the tokens are taken out holds no typed size:
// `[--icon:var(--color-icon)]`, `cursor-[inherit]`, `[scrollbar-gutter:stable]`. A bare 0 and
// a grid's shares (`1fr`) are no size either (`[clip:rect(0,0,0,0)]`, `minmax(0,1fr)`). A typed
// color (`bg-[#fff]`, `text-[white]`) is no token.
//
// Type values and line widths take words as well as numbers (`font-[Georgia]`, `text-[large]`,
// `leading-[normal]`, `border-[thin]`), so there only a token passes: `text-[length:var(--x)]`.
const TYPE_OR_LINE = /^!?-?(font|text|leading|tracking|border(-[trblxyse])?|outline|ring|ring-offset|divide(-[xy])?)-\[/
const TYPE_OR_LINE_PROPERTY = /^!?\[(font|font-family|font-size|font-weight|line-height|letter-spacing|border-width|outline-width):/
const ONLY_A_TOKEN = /^(?:[a-z-]+:)?var\(--[\w-]+\)$/

function onlyTokens(found) {
  const inside = found.slice(found.indexOf('[') + 1, found.lastIndexOf(']'))
  if (TYPE_OR_LINE.test(found) || TYPE_OR_LINE_PROPERTY.test(found)) return ONLY_A_TOKEN.test(inside)
  const rest = inside
    .replace(/var\(--[\w-]+\)/g, '')
    .replace(/--spacing\(\d+\)/g, '')
    .replace(/--[\w-]+/g, '')
    .replace(/(?<![\w.])\d*\.?\d+fr\b/g, '')
    .replace(/(?<![\w.])0(?![\w.])/g, '')
  return !/\d|#/.test(rest) && !namedColorIn(rest.replace(/_/g, ' '))
}

function allowedArbitrary(node, found, text, index) {
  if (SYSTEM_COLOR.test(found)) return classAt(text, index, found.length).includes('forced-colors:')
  return onlyTokens(found)
}

const noArbitraryValue = {
  meta: { type: 'problem', docs: { description: 'No hand-typed sizes' }, schema: [] },
  create(context) {
    const checkEntries = (entries, sx) => {
      for (const entry of entries) {
        if (handTypedEntry(entry, sx)) context.report({ node: entry[1], message: STYLE_MESSAGE })
      }
    }
    return {
      ...stringListeners(context, [
        [ARBITRARY_VALUE, 'Hand-typed value "{{found}}". Use a named size from the scale (DESIGN.md).', allowedArbitrary],
        [ARBITRARY_PROPERTY, 'Hand-typed style "{{found}}". Use a named class from the scale (DESIGN.md).', allowedArbitrary],
      ]),
      JSXAttribute(node) {
        const styles = attributeStyles(node)
        if (styles) checkEntries(styles.entries, styles.sx)
      },
      CallExpression(node) {
        checkEntries(callStyles(node), false)
      },
      Property(node) {
        checkEntries(themeStyles(node)?.entries ?? [], false)
      },
      VariableDeclarator(node) {
        const styles = constantStyles(node)
        if (styles) checkEntries(styles.entries, styles.sx)
      },
      TaggedTemplateExpression(node) {
        if (!isStyledTag(node.tag)) return
        const quasi = node.quasi.quasis.find((q) => RAW_LENGTH.test(q.value.cooked ?? q.value.raw))
        if (quasi) context.report({ node: quasi, message: STYLE_MESSAGE })
      },
    }
  },
}

const noLongDash = {
  meta: { type: 'problem', docs: { description: 'No long dash joining two thoughts in on-screen text' }, schema: [] },
  create(context) {
    return stringListeners(context, [
      [LONG_DASH, 'A long dash joining two thoughts. Use a period (DESIGN.md → Words).'],
    ])
  },
}

// Tailwind's plain `outline-hidden` (and `outline-none`) leaves no focus line in Windows high
// contrast: there focus looks the same as rest. `focus:outline-hidden` hides the browser's
// line only while focused, and high contrast still shows the focus.
const PLAIN_OUTLINE = /(^|\s)(outline-hidden|outline-none)(?=\s|$)/

// In a style object (MUI's `sx`, `styled()`, the theme, `style`): `outline: 'none'` or `0` takes
// the focus line away, and a focus look drawn instead with a shadow or a border is dropped in
// Windows high contrast. Allowed when the same style still draws an outline somewhere (a
// `:focus-visible` outline, or `'2px solid transparent'`, which high contrast paints) or says
// what high contrast shows (`@media (forced-colors: active)`).
const OUTLINE_KEY = /^outline(Style|Width)?$/
// `none`, `0`, `0px`, the shorthand `0 none`, each with or without `!important`.
const NONE = String.raw`(?:(?:none|0(?:px)?)\s*)+(?:!\s*important\s*)?`
const NO_OUTLINE = new RegExp(String.raw`^\s*${NONE}$`)

function outlineValue(value) {
  const text = staticString(value)
  if (text !== null) return text
  const n = staticNumber(value)
  return n === null ? null : String(n)
}

const hidesOutline = ([name, value]) => OUTLINE_KEY.test(name) && NO_OUTLINE.test(outlineValue(value) ?? '')
const drawsOutline = ([name, value]) => OUTLINE_KEY.test(name) && !NO_OUTLINE.test(outlineValue(value) ?? '')
const OUTLINE_MESSAGE = 'An outline taken away with no focus look that shows in Windows high contrast. Draw the focus with an outline (or `2px solid transparent` beside the shadow), or style it under `@media (forced-colors: active)` (DESIGN.md → Focus).'
// The same in CSS text (`styled.div`...``): an outline of none or 0, and any other outline.
const CSS_NO_OUTLINE = new RegExp(String.raw`outline(-style|-width)?\s*:\s*${NONE}(;|$|})`, 'm')
const CSS_OUTLINE = new RegExp(String.raw`outline(-style|-width)?\s*:(?!\s*${NONE}(;|$|}))[^;}\n]+`, 'm')

const noPlainOutline = {
  meta: { type: 'problem', docs: { description: 'Focus stays visible in Windows high contrast' }, schema: [] },
  create(context) {
    function check(node) {
      const text = node.type === 'Literal' ? (typeof node.value === 'string' ? node.value : null) : node.value.cooked ?? node.value.raw
      const match = text && PLAIN_OUTLINE.exec(text)
      if (match) {
        context.report({
          node,
          message: `Plain "${match[2]}": focus doesn't show in Windows high contrast. Use focus:outline-hidden.`,
        })
      }
    }
    function checkStyle(styles) {
      if (!styles) return
      const hidden = styles.entries.find(hidesOutline)
      if (!hidden || styles.entries.some(drawsOutline)) return
      if (context.sourceCode.getText(styles.tree).includes('forced-colors')) return
      context.report({ node: hidden[1], message: OUTLINE_MESSAGE })
    }
    return {
      Literal: check,
      TemplateElement: check,
      JSXAttribute(node) {
        checkStyle(attributeStyles(node))
      },
      CallExpression(node) {
        const entries = callStyles(node)
        if (entries.length) checkStyle({ tree: node, entries })
      },
      Property(node) {
        checkStyle(themeStyles(node))
      },
      VariableDeclarator(node) {
        checkStyle(constantStyles(node))
      },
      TaggedTemplateExpression(node) {
        if (!isStyledTag(node.tag)) return
        const css = node.quasi.quasis.map((q) => q.value.cooked ?? q.value.raw).join('')
        if (CSS_NO_OUTLINE.test(css) && !CSS_OUTLINE.test(css) && !css.includes('forced-colors')) {
          context.report({ node: node.quasi, message: OUTLINE_MESSAGE })
        }
      },
    }
  },
}

export default {
  meta: { name: 'eslint-plugin-fafytib' },
  rules: {
    'no-raw-color': noRawColor,
    'no-arbitrary-value': noArbitraryValue,
    'no-long-dash': noLongDash,
    'no-plain-outline': noPlainOutline,
    'banned-looks': bannedLooks,
    'banned-words': bannedWords,
    'curly-quotes': curlyQuotes,
    'word-list': wordList,
  },
}
