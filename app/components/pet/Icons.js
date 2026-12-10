import { FIXED } from '@/app/components/pet/hero/ramp'
import { cellsOf } from '@/app/components/pet/hero/sprite'
import { FLOOR_THINGS, TREAT } from '@/app/components/pet/hero/things'
import { LESSON_ICON_KEYS, LESSON_ICONS } from '@/app/components/pet/lessonIcons'
import { pathsOf } from '@/app/components/pet/pixel/grid'
import { SHARE_STAMP_KEYS, STAMP_KEYS, stampRowsOf } from '@/app/components/pet/stampIcons'

export { LESSON_ICON_KEYS, SHARE_STAMP_KEYS, STAMP_KEYS }

// Small pixel icons in the pets' style, for counters and buttons, in the pets' fixed colours.
// They stay sharp at whole multiples of their pixel height: the book and flame are 8 pixels
// tall (16, 24, 32), the treat and gift 9 (18, 27, 36), the treat jar, plan, shop, lessons and
// stamps 12 (24, 36, 48).

// The treat jar, one drawing per state: clear glass lit from the top left, a red lid, full of
// star biscuits (cream, pink icing, brown edges).
const TREATS_IN_JAR = [
  '...LwpYwcL...',
  '..LhcwpwYnL..',
  '..LhYwcpwnL..',
  '..LuwpYwcnL..',
  '..LucwwpYnL..',
  '..LupYcwwnL..',
  '..LnwcYpnNL..',
  '...LLLLLLL...'
]

const JARS = {
  open: [
    '.............',
    '.............',
    '.............',
    '..LLLLLLLLL..',
    '...LuuuunL...',
    '..LhuuuuunL..',
    '..LhuuuuunL..',
    '..LhuuuuunL..',
    '..LuuuuuunL..',
    '..LuuuuuunL..',
    '..LnuuuunNL..',
    '...LLLLLLL...'
  ],
  sealed: [
    '.............',
    '...XXXXXXX...',
    '..XrRRRRRxX..',
    '..XXXXXXXXX..',
    ...TREATS_IN_JAR
  ],
  ready: [
    '.g..XXXXXXX..',
    'gGgXrRRRRRxX.',
    '.g.XXXXXXXXX.',
    '..LLLLLLLLLg.',
    '...LwpYwcLgGg',
    '..LhcwpwYnLg.',
    ...TREATS_IN_JAR.slice(2)
  ]
}

// An open book, for Learn: two pages of text on a blue cover.
const BOOK = [
  '.vvv...vvv.',
  'vhPPvvvPPqv',
  'vPvvPvPvvqv',
  'vPPPPvPPPqv',
  'vPvvPvPvvqv',
  'vPPPPvPPPqv',
  'LBBBBLBBBBL',
  '.LLLLLLLLL.'
]

// The day count's flame: lit, or a low grey-blue ember on a day off (the count waits, it never
// goes back to zero).
const FLAMES = {
  lit: [
    '...X....',
    '...XX...',
    '..XRRX..',
    '.XRyRRX.',
    '.XRyyRRX',
    'XRyGGyRX',
    'XRyGgyRX',
    '.XXXXXX.'
  ],
  resting: [
    '........',
    '........',
    '........',
    '...JJ...',
    '..JIIJ..',
    '.JIiiIJ.',
    '.JIinIJ.',
    '..JJJJ..'
  ]
}

// Beat the plan: a calendar page with a star treat on it.
const PLAN = [
  '..JJ....JJ..',
  'XXJJXXXXJJXX',
  'XrRRRRRRRRxX',
  'XxxxxxxxxxxX',
  'vPPPPYPPPPqv',
  'vPPYYwYYPPqv',
  'vPYwwpccYPqv',
  'vPPYwncYPPqv',
  'vPPYcYyYPPqv',
  'vPPPYPYPPPqv',
  'vqqqqqqqqqqv',
  'vvvvvvvvvvvv'
]

// The shop: a market stall with a red and white awning, a ball and a gold thing on its counter.
const SHOP = [
  '.XXXXXXXXXX.',
  'XrRPPRRPPRRX',
  'XRRPPRRPPRRX',
  'XxxqqxxqqxxX',
  '.XX.XX.XX.X.',
  '.E........E.',
  '.E.XX..YY.E.',
  '.EXrRX.YgYE.',
  'EEEEEEEEEEEE',
  'EaOOOOOOOOUE',
  'EOOOOOOOOUUE',
  'EEEEEEEEEEEE'
]

const colourOf = (tone) => FIXED[tone] ?? null

const PixelIcon = ({ rows, size, title }) => {
  const width = rows[0].length
  const height = rows.length
  const paths = pathsOf(cellsOf(rows), colourOf)

  return (
    <svg
      width={Math.round((size * width) / height)}
      height={size}
      viewBox={`0 0 ${ width } ${ height }`}
      shapeRendering='crispEdges'
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      {paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}

/**
 * A treat: the star biscuit the pets eat as a treat (TREAT in hero/things.js).
 * @param {Object} props
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const TreatIcon = ({ size = 18, title = 'Treat' }) => {
  return <PixelIcon rows={TREAT} size={size} title={title} />
}

/**
 * A wrapped gift: the present that waits next to a pet.
 * @param {Object} props
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const GiftIcon = ({ size = 18, title = 'Gift' }) => {
  return <PixelIcon rows={FLOOR_THINGS.gift} size={size} title={title} />
}

const JAR_TITLES = {
  open: 'Treat jar',
  sealed: 'Treat jar, opens tomorrow',
  ready: 'Treat jar, ready to open'
}

/**
 * The treat jar of the daily goals.
 * @param {Object} props
 * @param {'open'|'sealed'|'ready'} [props.state] open: empty, the goals are not done yet;
 *   sealed: full with its lid on, waiting for tomorrow; ready: full, its lid popping off
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const JarIcon = ({ state = 'open', size = 24, title }) => {
  const rows = JARS[state] ?? JARS.open
  const label = title === undefined ? JAR_TITLES[state] ?? JAR_TITLES.open : title

  return <PixelIcon rows={rows} size={size} title={label} />
}

/**
 * An open book, for Learn.
 * @param {Object} props
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const BookIcon = ({ size = 16, title = 'Learn' }) => {
  return <PixelIcon rows={BOOK} size={size} title={title} />
}

const FLAME_TITLES = {
  lit: 'Day count',
  resting: 'Day count, resting'
}

/**
 * A flame for a day count.
 * @param {Object} props
 * @param {'lit'|'resting'} [props.state] resting: a grey-blue ember on a missed day
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const FlameIcon = ({ state = 'lit', size = 16, title }) => {
  const rows = FLAMES[state] ?? FLAMES.lit
  const label = title === undefined ? FLAME_TITLES[state] ?? FLAME_TITLES.lit : title

  return <PixelIcon rows={rows} size={size} title={label} />
}

/**
 * Beat the plan: a calendar page with a treat on it.
 * @param {Object} props
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const PlanIcon = ({ size = 24, title = 'Beat the plan' }) => {
  return <PixelIcon rows={PLAN} size={size} title={title} />
}

/**
 * A school lesson's icon, one drawing per lesson (LESSON_ICONS in lessonIcons.js).
 * @param {Object} props
 * @param {string} props.lesson A lesson key from LESSON_ICON_KEYS; any other key draws the book
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const LessonIcon = ({ lesson, size = 24, title = null }) => {
  const rows = LESSON_ICONS[lesson] ?? BOOK

  return <PixelIcon rows={rows} size={size} title={title} />
}

/**
 * A month ladder stamp, one drawing per month (STAMP_ICONS in stampIcons.js), in greys until
 * the month is cleared. The postcard and daily stamps (SHARE_STAMP_KEYS) work the same way.
 * @param {Object} props
 * @param {string} props.month A month key from STAMP_KEYS or SHARE_STAMP_KEYS; any other key
 *   draws the plan page
 * @param {boolean} [props.cleared] False draws the stamp in greys
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const StampIcon = ({ month, cleared = true, size = 24, title = null }) => {
  const rows = stampRowsOf(month, cleared) ?? PLAN

  return <PixelIcon rows={rows} size={size} title={title} />
}

/**
 * The shop, for the header button: a market stall.
 * @param {Object} props
 * @param {number} [props.size] Height in pixels
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const ShopIcon = ({ size = 24, title = 'Shop' }) => {
  return <PixelIcon rows={SHOP} size={size} title={title} />
}
