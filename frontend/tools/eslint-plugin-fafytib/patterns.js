// The text patterns behind the project's own lint rules. Shared with the CSS check so
// both catch the same things.

export const HEX_COLOR = /(?<![\w&])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])/i

// `color(` catches `color(display-p3 …)`; the lookahead keeps `color-mix(` of tokens allowed.
export const COLOR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i

// CSS named colors. Only checked where a value is surely a color (style objects, SVG
// paint attributes, CSS declarations), because "red" is also a word.
export const NAMED_COLORS = new Set(`aliceblue antiquewhite aqua aquamarine azure beige bisque
black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral
cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen
darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon
darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink
deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro
ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo
ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen
magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen
mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream
mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown
seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen
steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
yellowgreen`.split(/\s+/))

export function namedColorIn(value) {
  return value.toLowerCase().split(/[^a-z-]+/).find((word) => NAMED_COLORS.has(word))
}

const PALETTE_PREFIXES = [
  'bg', 'text', 'border', 'border-[xytrblse]', 'ring', 'ring-offset', 'outline', 'fill',
  'stroke', 'from', 'via', 'to', 'divide', 'decoration', 'accent', 'caret', 'shadow',
  'placeholder', 'inset-shadow', 'inset-ring', 'drop-shadow', 'text-shadow',
].join('|')

const PALETTE_COLORS = [
  'slate', 'gray', 'zinc', 'neutral', 'stone', 'mauve', 'olive', 'mist', 'taupe', 'red',
  'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue',
  'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'black', 'white',
].join('|')

export const PALETTE_CLASS = new RegExp(
  `(?<![\\w-])(?:${PALETTE_PREFIXES})-(?:${PALETTE_COLORS})(?:-\\d{2,3})?(?:/\\d{1,3})?(?![\\w-])`,
)

// `w-[13px]`, `text-[14px]`, `bg-[#fff]`, and arbitrary properties like `[margin:3px]`.
// A `]` followed by `:` is an arbitrary variant (`data-[state=open]:`), not a value; so is
// a named group's `]/name:` (`group-[:hover]/check:`).
export const ARBITRARY_VALUE = /(?<![\w-])!?-?[a-z][\w-]*-\[[^\]\s]+\](?!:|\/[\w-]+:)/
export const ARBITRARY_PROPERTY = /(?<![\w-])\[[a-z-]+:[^\]\s]+\](?!:|\/[\w-]+:)/

export const RAW_LENGTH = /(?<![\w-])\d*\.?\d+(?:px|rem|em|vh|vw|svh|dvh|ch|pt)(?![\w-])/

// A spaced long or short dash between two thoughts, or a long dash glued between two
// words. A lone "—" for an empty value and "2–3" ranges stay allowed.
export const LONG_DASH = /\s[—–]\s|\p{L}—[\p{L}\d]|\d—\p{L}/u
