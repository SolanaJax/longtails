import { artOf, pathsOf } from '@/app/components/pet/pixel/grid'
import { PIXEL_COLOURS } from '@/app/components/pet/pixel/scale'

// CoinGecko's Fear and Greed index as an old weather frog: a frog in a glass jar that climbs its
// ladder when the weather is good. The frog's rung is the real value (0 at the bottom, 100 at
// the top) and its face is the mood. Drawn on whole grid pixels in the pets' colours, so it sits
// well next to them in the light and the dark theme.

// CoinGecko's own bands, highest value of each.
const MOODS = [
  { mood: 'extreme_fear', upTo: 30 },
  { mood: 'fear', upTo: 45 },
  { mood: 'neutral', upTo: 55 },
  { mood: 'greed', upTo: 70 },
  { mood: 'extreme_greed', upTo: 100 }
]

const isValue = (value) => typeof value === 'number' && value >= 0 && value <= 100

/**
 * The mood for an index value, by CoinGecko's bands: 0 to 30 'extreme_fear', 31 to 45 'fear',
 * 46 to 55 'neutral', 56 to 70 'greed', 71 to 100 'extreme_greed'. Null for anything else.
 * @param {number|null} value
 * @returns {string|null}
 */
export const moodOf = (value) => {
  if (!isValue(value)) return null

  const rounded = Math.round(value)

  return MOODS.find((row) => rounded <= row.upTo).mood
}

const LEGEND = {
  k: PIXEL_COLOURS.ink,
  w: PIXEL_COLOURS.white,
  n: PIXEL_COLOURS.night,
  g: PIXEL_COLOURS.green,
  G: PIXEL_COLOURS.greenDeep,
  c: PIXEL_COLOURS.cream,
  p: PIXEL_COLOURS.blush,
  m: PIXEL_COLOURS.mouth,
  t: PIXEL_COLOURS.tongue,
  b: PIXEL_COLOURS.tear,
  B: PIXEL_COLOURS.tearLight,
  i: PIXEL_COLOURS.iron,
  I: PIXEL_COLOURS.ironLight,
  l: PIXEL_COLOURS.leather,
  L: PIXEL_COLOURS.leatherDeep,
  y: PIXEL_COLOURS.gold,
  Y: PIXEL_COLOURS.goldLight,
  s: PIXEL_COLOURS.cloudDeep
}

// The colour of each mood on the jar's scale, from red fear up to green greed.
const MOOD_COLOURS = {
  extreme_fear: PIXEL_COLOURS.red,
  fear: PIXEL_COLOURS.orange,
  neutral: PIXEL_COLOURS.gold,
  greed: PIXEL_COLOURS.queasy,
  extreme_greed: PIXEL_COLOURS.greenDeep
}

// The jar, 24 by 32: a lid, the glass with a shine down its left side, a little water at the
// bottom and a wooden ladder up the middle.
const JAR = [
  '.....kkkkkkkkkkkkkk.....',
  '.....kIIIIIIIIIIIIik....',
  '.....kiiiiiiiiiiiiik....',
  '....kkkkkkkkkkkkkkkkk...',
  '...kBBBBBBBBBBBBBBBBBk..',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBwBBlBBBBBBBlBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBwBBlllllllllBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBBBBlllllllllBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kBBBBlBBBBBBBlBBBBBBk.',
  '..kbbbblllllllllbbbbbbk.',
  '..kbwbbLbbbbbbbLbbbwbbk.',
  '..kbbbbLbbbbbbbLbbbbbbk.',
  '...kbbbbbbbbbbbbbbbbbk..',
  '....kkkkkkkkkkkkkkkkk...'
]

// The scale on the right of the glass: the frog's middle row for 0 and for 100.
const LOW_ROW = 25
const HIGH_ROW = 9
const SCALE_COLUMNS = [18, 19]

const rowOf = (value) => LOW_ROW - Math.round((value * (LOW_ROW - HIGH_ROW)) / 100)

const valueAtRow = (row) => ((LOW_ROW - row) * 100) / (LOW_ROW - HIGH_ROW)

const scaleCells = (known) => {
  const rows = Array.from({ length: LOW_ROW - HIGH_ROW + 1 }, (_, index) => HIGH_ROW + index)
  const colourAt = (row) => (known ? MOOD_COLOURS[moodOf(valueAtRow(row))] : PIXEL_COLOURS.grey)

  return rows.flatMap((row) => SCALE_COLUMNS.map((x) => [x, row, colourAt(row)]))
}

// The frog, 11 by 10, its eyes on row 2 and its middle on row 4. Each mood has its own eyes and
// mouth: wide eyes and an open mouth, droopy eyes and a frown, a flat mouth, a smile, sunglasses
// and a grin.
const FROGS = {
  extreme_fear: [
    '..kk...kk..',
    '.kwwk.kwwk.',
    '.knwkkkwnk.',
    'kgggggggggk',
    'kgggkkkgggk',
    'kggkmmmkggk',
    'kgggkkkgggk',
    'kGgcccccgGk',
    '.kGcccccGk.',
    'kGGkkkkkGGk'
  ],
  fear: [
    '..kk...kk..',
    '.kkwk.kwkk.',
    '.kwnkkknwk.',
    'kgggggggggk',
    'kgggggggggk',
    'kggkkkkkggk',
    'kgkgggggkgk',
    'kGgcccccgGk',
    '.kGcccccGk.',
    'kGGkkkkkGGk'
  ],
  neutral: [
    '..kk...kk..',
    '.kwwk.kwwk.',
    '.kwnkkknwk.',
    'kgggggggggk',
    'kgggggggggk',
    'kggkkkkkggk',
    'kgggggggggk',
    'kGgcccccgGk',
    '.kGcccccGk.',
    'kGGkkkkkGGk'
  ],
  greed: [
    '..kk...kk..',
    '.kwwk.kwwk.',
    '.kwnkkknwk.',
    'kpgggggggpk',
    'kgkgggggkgk',
    'kggkkkkkggk',
    'kgggggggggk',
    'kGgcccccgGk',
    '.kGcccccGk.',
    'kGGkkkkkGGk'
  ],
  extreme_greed: [
    '..kk...kk..',
    '.kkkkkkkkk.',
    'kknwnkknwnk',
    'kgkkkgkkkgk',
    'kpgggggggpk',
    'kgkkkkkkkgk',
    'kgkmtttmkgk',
    'kggkkkkkggk',
    '.kGcccccGk.',
    'kGGkkkkkGGk'
  ]
}

const FROG_LEFT = 6
const FROG_MIDDLE = 4

// A cold drop for the scared frog, gold sparkles for the happiest.
const EXTRAS = {
  extreme_fear: { rows: ['.b.', 'bBb', '.b.'], at: [17, -3] },
  extreme_greed: { rows: ['.y.', 'yYy', '.y.'], at: [17, -4] }
}

const SPARKLE_TWO = { rows: ['y'], at: [4, -5] }

const frogCells = (mood, middle) => {
  const top = middle - FROG_MIDDLE

  return artOf(FROGS[mood], LEGEND, FROG_LEFT, top)
}

const extraCells = (mood, middle) => {
  const extra = EXTRAS[mood]
  if (!extra) return []

  const [x, dy] = extra.at
  const cells = artOf(extra.rows, LEGEND, x, middle + dy)
  const second = mood === 'extreme_greed'
    ? artOf(SPARKLE_TWO.rows, LEGEND, SPARKLE_TWO.at[0], middle + SPARKLE_TWO.at[1])
    : []

  return [...cells, ...second]
}

const toneOf = (tone) => tone

const Layer = ({ cells, className }) => (
  <g className={className}>
    {pathsOf(cells, toneOf).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
  </g>
)

// Whole grid pixels only: the frog bobs one pixel, the scared one shivers, the sparkles blink.
// None of it plays with reduced motion.
const MOTION = `
.wf-bob { animation: wf-bob 1.6s steps(1, end) infinite }
.wf-shiver { animation: wf-shiver 2.4s steps(1, end) infinite }
.wf-blink { animation: wf-blink 1.2s steps(1, end) infinite }
@keyframes wf-bob { 0% { transform: translateY(0) } 50% { transform: translateY(-1px) } }
@keyframes wf-shiver {
  0% { transform: translateX(0) }
  5% { transform: translateX(1px) }
  10% { transform: translateX(0) }
  15% { transform: translateX(-1px) }
  20% { transform: translateX(0) }
}
@keyframes wf-blink { 0% { opacity: 1 } 50% { opacity: 0 } }
@media (prefers-reduced-motion: reduce) {
  .wf-bob, .wf-shiver, .wf-blink { animation: none }
}
`

const MOVES = {
  extreme_fear: 'wf-shiver'
}

const labelOf = (value, mood) => (mood
  ? `Fear and Greed index ${ Math.round(value) }: ${ mood.replace('_', ' ') }`
  : 'Fear and Greed index not known yet')

const pixelOf = (size, height) => Math.max(1, Math.floor(size / height))

/**
 * The weather frog: the jar, its ladder and scale, and the frog on the rung for `value`.
 * @param {{ value: number|null, size?: number, className?: string }} props value: the index, 0
 *   to 100, or null when it is not known yet (an empty jar with a grey scale). size: the height
 *   in pixels, drawn in whole grid pixels
 */
export const WeatherFrog = ({ value, size = 160, className = '' }) => {
  const mood = moodOf(value)
  const px = pixelOf(size, JAR.length)
  const width = JAR[0].length
  const middle = mood ? rowOf(value) : null

  return (
    <svg
      width={width * px}
      height={JAR.length * px}
      viewBox={`0 0 ${ width } ${ JAR.length }`}
      shapeRendering='crispEdges'
      className={className}
      role='img'
      aria-label={labelOf(value, mood)}
    >
      <style>{MOTION}</style>
      <Layer cells={[...artOf(JAR, LEGEND), ...scaleCells(Boolean(mood))]} />
      {mood && (
        <>
          <Layer cells={frogCells(mood, middle)} className={MOVES[mood] ?? 'wf-bob'} />
          <Layer cells={extraCells(mood, middle)} className='wf-blink' />
        </>
      )}
    </svg>
  )
}

// The badge, 14 by 13: the jar's outline and lid, the scale against the right wall, and the
// frog's head with its two eyes, at its height in the jar.
const BADGE_JAR = [
  '....kkkkkk....',
  '....kIIIIk....',
  '..kkkkkkkkkk..',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kBBBBBBBBBBk.',
  '.kbbbbbbbbbbk.',
  '.kbbbbbbbbbbk.',
  '..kkkkkkkkkk..'
]

const BADGE_FROG = [
  '.kk.kk.',
  'kwnkwnk',
  'kgggggk',
  '.kGGGk.'
]

// The frog's top row for 0 and for 100, and the scale's rows.
const BADGE_LOW = 8
const BADGE_HIGH = 3
const BADGE_SCALE_X = 11
const BADGE_SCALE_ROWS = [3, 11]
const BADGE_FROG_LEFT = 3

const badgeRowOf = (value) => BADGE_LOW - Math.round((value * (BADGE_LOW - BADGE_HIGH)) / 100)

const badgeScale = (known) => {
  const [high, low] = BADGE_SCALE_ROWS
  const rows = Array.from({ length: low - high + 1 }, (_, index) => high + index)
  const valueAt = (row) => ((low - row) * 100) / (low - high)
  const colourAt = (row) => (known ? MOOD_COLOURS[moodOf(valueAt(row))] : PIXEL_COLOURS.grey)

  return rows.map((row) => [BADGE_SCALE_X, row, colourAt(row)])
}

const badgeFrog = (value) => artOf(BADGE_FROG, LEGEND, BADGE_FROG_LEFT, badgeRowOf(value))

/**
 * A small weather frog for a key: the jar, its scale and the frog high or low.
 * @param {{ value: number|null, size?: number, className?: string }} props size: the height in
 *   pixels, drawn in whole grid pixels
 */
export const FrogBadge = ({ value, size = 40, className = '' }) => {
  const mood = moodOf(value)
  const px = pixelOf(size, BADGE_JAR.length)
  const width = BADGE_JAR[0].length
  const frog = mood ? badgeFrog(value) : []

  return (
    <svg
      width={width * px}
      height={BADGE_JAR.length * px}
      viewBox={`0 0 ${ width } ${ BADGE_JAR.length }`}
      shapeRendering='crispEdges'
      className={className}
      aria-hidden='true'
    >
      <Layer cells={[...artOf(BADGE_JAR, LEGEND), ...badgeScale(Boolean(mood)), ...frog]} />
    </svg>
  )
}
