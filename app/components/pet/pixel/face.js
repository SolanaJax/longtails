import { artOf, flipped, outlined, shifted, toned, widthOf } from '@/app/components/pet/pixel/grid'

// The face on the grid: eyes, brows, mouth, cheeks and tears. Every part is pixel art, drawn for
// the left eye or around the middle column, and placed from the face's anchors:
// { middle, eyeY, eyeX (the left eye's left column), mouthY }.

const LEGEND = {
  '#': 'ink',
  i: 'ink',
  w: 'white',
  s: 'shade',
  l: 'line',
  m: 'mouth',
  p: 'tongue',
  r: 'red',
  t: 'tear',
  d: 'tearLight',
  b: 'blush',
  o: 'orange',
  O: 'orangeDeep'
}

// Eyes, drawn for the left eye. `left` moves a wider eye left of the eye column. `mirror` flips
// it for the right eye; without it the right eye is the same drawing, so the shine in both eyes
// sits on the same side, the way light falls.
const EYES = {
  open: { rows: ['wi', 'ii'] },
  small: { rows: ['wi', 'ii'] },
  sparkle: { rows: ['wi', 'iw'] },
  calm: { rows: ['i.i', '.i.'], left: -1, mirror: true },
  droopy: { rows: ['ss', 'ii'] },
  joy: { rows: ['.i.', 'i.i'], left: -1, mirror: true },
  squeeze: { rows: ['ii.', '..i', 'ii.'], left: -1, top: -1, mirror: true },
  closed: { rows: ['..', 'll'] },
  side: { rows: ['ll', '.i'] }
}

// An alien's big dark eyes, slanting up to the outside, in almost every mood: happy ones shine
// twice, sleepy ones are lidded. Only the squeezed shut eyes of a wail stay the usual ones.
const BIG = { left: -1, top: -1, mirror: true }

const BIG_OPEN = { ...BIG, rows: ['iii.', 'iwii', '.iii'] }
const BIG_BRIGHT = { ...BIG, rows: ['iii.', 'wiii', '.iwi'] }
const BIG_LIDDED = { ...BIG, rows: ['sss.', 'iwii', '.iii'] }

const BIG_EYES = {
  open: BIG_OPEN,
  small: BIG_OPEN,
  calm: BIG_OPEN,
  sparkle: BIG_BRIGHT,
  joy: BIG_BRIGHT,
  droopy: BIG_LIDDED,
  side: BIG_LIDDED,
  closed: { ...BIG, rows: ['....', 'llll'] }
}

const EYE_SETS = {
  normal: EYES,
  big: { ...EYES, ...BIG_EYES }
}

const BLINKS = ['open', 'small', 'sparkle']

// An open eye with a heavy lid: the top row goes into shade.
const LIDS = {
  normal: ['ss', 'ii'],
  big: BIG_LIDDED.rows
}

const eyeRowsOf = (eyes, lid, set) => {
  const eye = set[eyes] ?? set.open
  const lidded = lid && BLINKS.includes(eyes)

  return lidded
    ? { ...eye, rows: LIDS[set === EYE_SETS.big ? 'big' : 'normal'] }
    : eye
}

// The same drawing on both sides of the middle column.
const bothSides = (cells, middle) => [...cells, ...flipped(cells, middle)]

// Both eyes from one drawing. `gaze` moves both a pixel towards the bowl.
const pairOf = (eye, { middle, eyeX, eyeY }, gaze = 0) => {
  const left = eyeX + (eye.left ?? 0)
  const top = eyeY + (eye.top ?? 0)
  const cells = artOf(eye.rows, LEGEND, left, top)
  const rightLeft = 2 * middle - left - widthOf(eye.rows) + 1

  const pair = eye.mirror
    ? bothSides(cells, middle)
    : [...cells, ...artOf(eye.rows, LEGEND, rightLeft, top)]

  return shifted(pair, gaze, 0)
}

/**
 * The eyes, and the shut version of them for blinking (null when they do not blink).
 * @param {Object} face From the pose
 * @param {Object} anchors
 * @param {string} [setName] 'normal' or 'big'
 * @returns {{ open: Array, shut: Array|null }}
 */
export const eyesOf = (face, anchors, setName = 'normal') => {
  const set = EYE_SETS[setName] ?? EYES
  const kind = face.sparkle ? 'sparkle' : face.eyes
  const eye = eyeRowsOf(kind, face.lid, set)
  const gaze = face.gaze ? Math.sign(face.gaze.x) : 0
  const open = pairOf(eye, anchors, gaze)
  const blinks = BLINKS.includes(kind) && !face.lid

  return {
    open,
    shut: blinks ? pairOf(set.closed, anchors, gaze) : null
  }
}

// Brows, drawn for the left eye, from its top left corner.
const BROWS = {
  cross: [[0, -3], [1, -2]],
  worried: [[0, -2], [1, -3]],
  sad: [[-1, -1], [0, -2], [1, -3]]
}

// An elder's bushy grey brows: a soft arch, highest over the eye, never lower toward the middle,
// which reads as a frown.
const ELDER_BROWS = [[-1, -2], [0, -2], [1, -2], [2, -2], [0, -3], [1, -3]]

export const browsOf = (face, { middle, eyeX, eyeY }) => {
  const elder = face.elder ? ELDER_BROWS : null
  const spots = BROWS[face.brows] ?? elder
  if (!spots) return []

  const tone = face.brows ? 'line' : 'grey'

  return bothSides(spots.map(([dx, dy]) => [eyeX + dx, eyeY + dy, tone]), middle)
}

export const blushOf = ({ middle, eyeX, eyeY }) => {
  return bothSides([[eyeX - 2, eyeY + 2, 'blush'], [eyeX - 1, eyeY + 2, 'blush']], middle)
}

// Dark rings under tired eyes.
export const bagsOf = ({ middle, eyeX, eyeY }) => {
  return bothSides([[eyeX, eyeY + 2, 'deep'], [eyeX + 1, eyeY + 2, 'deep']], middle)
}

// Mouths, centred on the middle column, top row on mouthY.
const MOUTHS = {
  smile: ['#...#', '.#p#.'],
  soft: ['#.#', '.#.'],
  grin: ['#####', '#mpm#', '.###.'],
  wobble: ['.#.#.', '#.#.#'],
  frown: ['.###.', '#...#'],
  wail: ['.###.', '#mmm#', '#mpm#', '.###.'],
  oh: ['##', '##'],
  lick: ['#...#', '.##pp', '...pp'],
  yum: ['#...#', '.#p#.', '..p..'],
  thermometer: ['.#.', '#m#', '.#.']
}

// A cat smiles with a little w.
const CAT_MOUTHS = {
  smile: ['#.#.#', '.#.#.'],
  soft: ['#.#.#', '.#.#.'],
  yum: ['#.#.#', '.#p#.', '..p..']
}

// Under a dog's or a bear's nose the mouth hangs from the nose.
const MUZZLE_MOUTHS = {
  smile: ['.#.', '#p#'],
  soft: ['.#.', '#.#'],
  grin: ['.#.', '#m#', '#p#', '.#.'],
  wobble: ['...', '...', '###'],
  frown: ['.#.', '.#.', '#.#'],
  wail: ['.#.', '#m#', '#m#', '#p#'],
  oh: ['.#.', '.#.'],
  lick: ['.#.', '#p#', '.pp', '..p'],
  yum: ['.#.', '#p#', '.p.'],
  thermometer: ['.#.', '#m#']
}

// A frog's mouth runs right across its face.
const WIDE_MOUTHS = {
  smile: ['#.......#', '.#######.'],
  soft: ['#.....#', '.#####.'],
  grin: ['#########', '#mmmpmmm#', '.#######.'],
  wobble: ['.#.#.#.#.', '#.#.#.#.#'],
  frown: ['.#####.', '#.....#'],
  wail: ['.#####.', '#mmmmm#', '#mmpmm#', '.#####.'],
  oh: ['.##.', '#mm#', '.##.'],
  lick: ['#.......#', '.#####pp.', '......pp.'],
  yum: ['#.......#', '.###p###.', '....p....'],
  thermometer: ['.##.', '#mm#', '.##.']
}

// A beak is the mouth: shut for most moods, open to cheer, cry or eat.
const BEAK_MOUTHS = {
  smile: ['ooo', '.O.'],
  soft: ['ooo', '.O.'],
  grin: ['ooo', 'mpm', 'OOO'],
  wobble: ['ooo', 'O.O'],
  frown: ['.o.', 'oOo'],
  wail: ['ooo', 'mmm', 'mpm', 'OOO'],
  oh: ['ooo', '.m.', '.O.'],
  lick: ['.ooo.', '..Opp', '...pp'],
  yum: ['ooo', '.pO'],
  thermometer: ['ooo', 'OOO']
}

const MOUTH_SETS = {
  beak: BEAK_MOUTHS,
  muzzle: MUZZLE_MOUTHS,
  wide: WIDE_MOUTHS,
  cat: { ...MOUTHS, ...CAT_MOUTHS },
  plain: MOUTHS
}

// A drawing that faces the bowl: drawn for a bowl on the right, flipped for the left.
const facing = (cells, middle, side) => {
  return side === 'left'
    ? flipped(cells, middle)
    : cells
}

/**
 * @param {string} mouth A mouth name from the pose
 * @param {{ middle: number, mouthY: number }} anchors
 * @param {{ set?: string, side?: string }} [options]
 */
export const mouthOf = (mouth, { middle, mouthY }, { set = 'plain', side = 'right' } = {}) => {
  const mouths = MOUTH_SETS[set] ?? MOUTHS
  const rows = mouths[mouth] ?? mouths.soft
  const left = middle - Math.floor(widthOf(rows) / 2)

  return facing(artOf(rows, LEGEND, left, mouthY), middle, side)
}

// A second mouth frame for the looping ones: the tongue licks round, the wail gulps.
const MOUTH_FRAMES = {
  lick: {
    plain: ['#...#', '.#pp#', '..pp.'],
    muzzle: ['.#.', '#p#', 'pp.', 'p..'],
    beak: ['.ooo.', '..Op.', '..pp.']
  },
  wail: {
    plain: ['.###.', '#mmm#', '.###.'],
    muzzle: ['.#.', '#m#', '#p#'],
    beak: ['ooo', 'mmm', 'OOO']
  }
}

export const mouthFrameOf = (mouth, anchors, { set = 'plain', side = 'right' } = {}) => {
  const frames = MOUTH_FRAMES[mouth]
  if (!frames) return null

  const rows = frames[set] ?? frames.plain
  const left = anchors.middle - Math.floor(widthOf(rows) / 2)

  return facing(artOf(rows, LEGEND, left, anchors.mouthY), anchors.middle, side)
}

// A thermometer sticking out of the mouth, tipped away from the bowl.
export const thermometerOf = ({ middle, mouthY }, side = 'right') => {
  const stick = [[1, 'red'], [2, 'red'], [3, 'white'], [4, 'white']]
  const cells = stick.map(([dx, tone]) => [middle + dx, mouthY + 1, tone])

  return facing(outlined(cells, 'ink'), middle, side === 'left' ? 'right' : 'left')
}

// One tear under the left eye. It falls a pixel at a time (see motion.js).
export const tearOf = ({ eyeX, eyeY }) => [[eyeX, eyeY + 2, 'tear'], [eyeX, eyeY + 3, 'tear']]

// Tears pouring from both eyes, in two frames.
const FOUNTAIN = [
  [[-1, 1], [-2, 2], [-3, 2], [-4, 3], [-4, 5], [-5, 7]],
  [[-1, 1], [-2, 1], [-3, 2], [-4, 4], [-5, 6], [-5, 8]]
]

export const fountainOf = ({ middle, eyeX, eyeY }, frame) => {
  return bothSides(FOUNTAIN[frame].map(([dx, dy]) => [eyeX + dx, eyeY + dy, 'tear']), middle)
}

// A shiny wet line in the corner of a sad eye.
export const wateryOf = ({ middle, eyeX, eyeY }) => {
  return bothSides([[eyeX + 1, eyeY + 2, 'tearLight']], middle)
}

// Hungry: a long drip of drool from the corner of the mouth nearest the bowl.
export const droolOf = ({ middle, mouthY }, side = 'right') => {
  const cells = [
    [middle + 3, mouthY + 2, 'tearLight'],
    [middle + 3, mouthY + 3, 'tear'],
    [middle + 3, mouthY + 4, 'tear']
  ]

  return facing(cells, middle, side)
}

// Worried: a bead of sweat on the side of the head.
export const sweatOf = ({ x, y }) => toned([[x, y], [x, y + 1]], 'tear')
