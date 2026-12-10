import { artOf, boundsOf, flipped, outlined, shifted, toned } from '@/app/components/pet/pixel/grid'
import { glyphOf } from '@/app/components/pet/pixel/font'

// Things around the pet, on the same grid as the pet: its bowl, a gift, food, a hat, signs over
// its head. Fills are pixel art; most get a one pixel ink outline from `outlined`.

const LEGEND = {
  '#': 'ink',
  w: 'white',
  k: 'cream',
  n: 'bone',
  g: 'gold',
  G: 'goldDeep',
  y: 'goldLight',
  b: 'blue',
  B: 'blueDeep',
  c: 'blueLight',
  a: 'accent',
  A: 'accentShade',
  L: 'accentLight',
  r: 'red',
  R: 'redDeep',
  p: 'tongue',
  t: 'tear',
  d: 'tearLight',
  o: 'cloud',
  O: 'cloudDeep',
  s: 'storm',
  x: 'grey',
  v: 'green',
  V: 'greenDeep',
  i: 'ink',
  u: 'leather',
  U: 'leatherDeep',
  e: 'iron',
  E: 'ironLight',
  q: 'red',
  h: 'orange',
  H: 'orangeDeep',
  m: 'purple',
  M: 'purpleDeep'
}

const art = (rows, left = 0, top = 0) => artOf(rows, LEGEND, left, top)

// A drawing whose bottom middle sits on (x, ground).
const standing = (rows, x, ground) => {
  const width = Math.max(...rows.map((row) => row.length))

  return art(rows, x - Math.floor(width / 2), ground - rows.length + 1)
}

// Things on the floor stand a little in front of the pet, on the scene's bottom row, against
// its left or right edge, so they sit beside the pet rather than over it.
export const FLOOR_ROW = 27

const LAST_COLUMN = 27

/**
 * Moves a drawing onto the floor against one edge of the scene.
 * @param {Array} cells
 * @param {'left'|'right'} side
 * @param {number} [row] The row its bottom stands on
 */
export const onFloor = (cells, side, row = FLOOR_ROW) => {
  const { left, right, bottom } = boundsOf(cells)

  const dx = side === 'left'
    ? -left
    : LAST_COLUMN - right

  return shifted(cells, dx, row - bottom)
}

// The food bowl is the wallet's USDC: a small blue bowl with a white coin on the front. Inside
// it is dark when empty and heaped with kibble when full.
const BOWL = [
  '.#######.',
  '#IIIIIII#',
  '#bbbwbbb#',
  '.#######.'
]

const INSIDES = {
  empty: 'BBBBBBB',
  low: 'BBBdBBB',
  some: 'BdwBwdB',
  full: 'wdwdwdw'
}

export const BOWL_LEVELS = Object.keys(INSIDES)

const HEAP = '..dwdwd..'

export const bowlOf = ({ level = 'empty' } = {}) => {
  const inside = INSIDES[level] ?? INSIDES.some
  const rows = BOWL.map((row) => row.replace('IIIIIII', inside))
  const heap = level === 'full' ? [HEAP] : []

  return art([...heap, ...rows])
}

// A present in the pet's accent colour with a gold ribbon.
const GIFT = [
  '.g.g.',
  'LLgLL',
  'AAgAA'
]

export const giftOf = () => outlined(art(GIFT), 'ink')

// Two twinkles over the gift, placed from the gift's own cells.
export const giftTwinklesOf = (gift) => {
  const { left, right, top } = boundsOf(gift)
  const middle = Math.round((left + right) / 2)

  return [
    ...art(['.y.', 'ygy', '.y.'], middle - 4, top - 4),
    ...art(['y'], middle + 3, top - 2)
  ]
}

// Packing: a packed suitcase, ready to go.
const SUITCASE = [
  '..###..',
  '..#.#..',
  '#######',
  '#uUuUu#',
  '#uUgUu#',
  '#uUuUu#',
  '#######'
]

export const suitcaseOf = () => art(SUITCASE)

// Stuck: an iron ball, its chain running along the floor in front of the pet's foot and up to
// a cuff round it.
const BALL = [
  '.eee.',
  'eEEee',
  'eEeee',
  'eeeee',
  '.eee.'
]

// The chain's links, light and dark in turn so they read as links.
const LINKS = ['ironLight', 'ironLight', 'ink']

export const ballOf = ({ footX, footY }) => {
  const ball = onFloor(outlined(art(BALL), 'ink'), 'left')
  const { right } = boundsOf(ball)
  const steps = Math.max(1, footX + 2 - right)

  const chain = Array.from({ length: steps }, (_, index) => {
    return [right + 1 + index, footY + 1, LINKS[index % LINKS.length]]
  })

  const cuff = [[footX, footY, 'ink'], [footX + 1, footY, 'ink']]

  return [...ball, ...chain, ...cuff]
}

// Crowd: two little friends, one each side. On a free side a friend stands on the floor in
// front; where the bowl or the gift is, it peeks out from behind the pet instead.
const FRIEND = [
  '.KKK.',
  'KiKiK',
  'KKKKK',
  '.K.K.'
]

const FRIEND_TONES = { left: 'accent', right: 'blueLight' }

const BEHIND = 4

export const friendOf = (side, { behind = false } = {}) => {
  const friend = outlined(artOf(FRIEND, { K: FRIEND_TONES[side], i: 'ink' }), 'ink')

  return onFloor(friend, side, behind ? FLOOR_ROW - BEHIND : FLOOR_ROW)
}

// News: today's paper, held up in one paw, with a little chart on the front.
const PAPER = [
  'kkkkkk',
  'kiiiik',
  'kkkkkk',
  'kxxkak',
  'kxxkkk'
]

export const paperOf = ({ x, y }) => outlined(art(PAPER, x, y), 'ink')

// Leash: a collar across its chest and a lead running up out of the picture.
export const leashOf = ({ body, y }) => {
  const from = body.leftAt(y) + 1
  const to = body.rightAt(y) - 1
  const collar = Array.from({ length: to - from + 1 }, (_, index) => [from + index, y, 'red'])
  const tag = [[body.middle, y + 1, 'gold']]
  const steps = Math.max(0, LAST_COLUMN - to)

  const lead = Array.from({ length: steps }, (_, index) => {
    return [to + 1 + index, y - 1 - index, 'redDeep']
  })

  return [...collar, ...tag, ...lead]
}

// Nervous: little shiver marks either side of it, in two frames.
const SHIVER = [[-3, 0], [-4, 1], [-3, 2]]

export const shiverOf = ({ body, y }, frame) => {
  const left = SHIVER.map(([dx, dy]) => [body.leftAt(y) + dx - frame, y + dy, 'line'])

  return [...left, ...flipped(left, body.middle)]
}

// A crown, gold with two red jewels.
const CROWN = ['g.g.g', 'ggggg', 'gqgqg']

export const crownOf = ({ middle, top }) => outlined(art(CROWN, middle - 2, top - 3), 'ink')

// Round glasses over both eyes, joined over the nose, with arms back to the sides. Ink frames,
// or light ones (`tone`) on a dark face.
export const glassesOf = ({ middle, eyeX, eyeY }, body, tone = 'ink') => {
  const ring = [
    [eyeX, eyeY - 1], [eyeX + 1, eyeY - 1],
    [eyeX - 1, eyeY], [eyeX + 2, eyeY],
    [eyeX - 1, eyeY + 1], [eyeX + 2, eyeY + 1],
    [eyeX, eyeY + 2], [eyeX + 1, eyeY + 2]
  ]

  const bridge = Array.from({ length: Math.max(0, middle - eyeX - 3) }, (_, index) => {
    return [eyeX + 3 + index, eyeY]
  })

  const arm = Array.from({ length: Math.max(0, eyeX - 1 - body.leftAt(eyeY)) }, (_, index) => {
    return [body.leftAt(eyeY) + index, eyeY]
  })

  const left = toned([...ring, ...bridge, ...arm], tone)

  return [...left, ...flipped(left, middle), [middle, eyeY, tone]]
}

// One treat per kind of pet. Drawn around the middle of its box.
const FOODS = {
  bone: ['nn...nn', 'nnnnnnn', 'nn...nn'],
  fish: ['.ccc..cc', 'ciccccc.', '.ccc..cc'],
  fly: ['dd.dd', 'ddidd', '.iri.', '..i..'],
  honey: ['.gggg.', 'GGGGGG', 'GyyyGG', 'GGGGGG', '.GGGG.'],
  cookie: ['..ggg..', '.gyggg.', 'gygGggg', 'ggggggG', 'gGgggGg', '.ggGgg.', '..ggg..'],
  bamboo: ['..vv', 'vvv.', 'vv..', 'VV..', 'vv..', 'VV..'],
  banana: ['....G', '...gy', 'g..gy', 'gggg.', '.gg..'],
  shrimp: ['..hhh', '.hh.i', 'hhh..', 'hhH..', '.HH..'],
  seeds: ['..k..', '.kUk.', 'kUkUk', 'UkUkU'],
  worm: ['pp...', 'p.p.p', '..ppp'],
  apple: ['..V.', 'rrVr', 'rwrr', 'rrrR', '.rR.'],
  carrot: ['.v.v', '..v.', '.hhh', 'hhH.', 'hH..', 'h...'],
  grapes: ['..V.', 'mmm.', 'mMmm', '.mMm', '..m.'],
  chili: ['...v', '..rv', '.rr.', 'rr..', 'R...'],
  hay: ['ygyg', 'GGGG', 'gygy', 'ygyg'],
  battery: ['.E.', 'yyy', 'ggg', 'eEe', 'eee'],
  donut: ['.ppp.', 'pyqpp', 'pp.yp', 'GpqpG', '.GGG.'],
  treat: ['...k...', '..kpG..', 'kkpppGG', '.kpcpG.', '.kG.kG.', 'kG...kG']
}

export const FOOD_NAMES_BY_SPRITE = Object.keys(FOODS)

export const foodOf = (food, { x, y }) => {
  const rows = FOODS[food] ?? FOODS.cookie
  const width = Math.max(...rows.map((row) => row.length))

  return outlined(art(rows, x - Math.floor(width / 2), y - Math.floor(rows.length / 2)), 'ink')
}

// Hungry: it thinks of its treat, tucked in the top right corner of the picture, clear of its
// ears, with two little dots leading down to its head.
const THOUGHT_DOTS = [[-2, 2, 1], [-3, 4, 2]]

export const thoughtOf = (food) => {
  const rows = FOODS[food] ?? FOODS.cookie
  const width = Math.max(...rows.map((row) => row.length))
  const x = LAST_COLUMN - width + Math.floor(width / 2)
  const y = 1 + Math.floor(rows.length / 2)
  const below = rows.length + 1

  const dots = THOUGHT_DOTS.flatMap(([dx, dy, size]) => {
    return Array.from({ length: size * size }, (_, index) => [
      LAST_COLUMN + dx + (index % size),
      below + dy + Math.floor(index / size),
      'white'
    ])
  })

  return [...outlined(dots, 'ink'), ...foodOf(food, { x, y })]
}

export const foodSizeOf = (food) => {
  const rows = FOODS[food] ?? FOODS.cookie

  return { width: Math.max(...rows.map((row) => row.length)) + 2, height: rows.length + 2 }
}

// The blue cap, the same hat as the wardrobe's and the hand-drawn pets': a round crown lit from
// the top left and a dark brim.
const HAT = [
  '...cbbbB...',
  '..cbbbbbB..',
  '.cbbbbbbbB.',
  'BBBBBBBBBBB'
]

export const hatOf = ({ middle, top }) => outlined(art(HAT, middle - 5, top - 3), 'ink')

// The coin a pet with no animal wears: its logo as pixels, in a gold rim.
const coinSpots = (size) => Array.from({ length: size * size }, (_, index) => ({
  x: index % size,
  y: Math.floor(index / size)
}))

const isOnCoin = (size) => ({ x, y }) => {
  const middle = size / 2

  return Math.hypot(x + 0.5 - middle, y + 0.5 - middle) <= middle
}

// A coin face for a token with no logo picture yet: the first letter on its logo colour.
const letterLogo = ({ size, colours, symbol }) => {
  const glyph = glyphOf(symbol)
  const left = Math.floor((size - 5) / 2)
  const top = Math.floor((size - 7) / 2)
  const isLetter = (x, y) => glyph[y - top]?.[x - left] === '#'

  const cells = coinSpots(size).filter(isOnCoin(size)).map(({ x, y }) => {
    return [x, y, isLetter(x, y) ? colours[1] : colours[0]]
  })

  return cells
}

const logoCells = (logo) => logo.rows.flatMap((row, y) => {
  return [...row].flatMap((char, x) => {
    const colour = logo.colours[Number(char)]

    return colour
      ? [[x, y, colour]]
      : []
  })
})

/**
 * The logo coin, with its top left at (left, top). Tones in it are hex colours.
 * @param {Object} options
 * @param {{ size: number, colours: string[], rows: string[] }|null} options.logo
 * @param {number} options.size Pixels across when there is no logo picture
 * @param {string[]} options.colours The logo's colours, for the letter coin
 * @param {string} options.symbol
 */
export const coinOf = ({ logo, size, colours, symbol, left, top }) => {
  const face = logo
    ? logoCells(logo)
    : letterLogo({ size, colours, symbol })

  return outlined(shifted(face, left, top), 'goldDeep')
}

// Sleep: a big Z and a small one, rising.
export const ZZZ = {
  big: ['bbbbb', '...b.', '..b..', '.b...', 'bbbbb'],
  small: ['bbbb', '..b.', '.b..', 'bbbb']
}

export const zOf = (rows, x, y) => art(rows, x, y)

// Ecstatic: confetti and gold sparkles around the head, in two frames.
const CONFETTI = [
  [[-11, -2, 'red'], [12, -4, 'blue'], [-8, -7, 'green'], [9, 2, 'gold'], [-13, 4, 'blue']],
  [[-11, -1, 'gold'], [12, -3, 'green'], [-8, -6, 'red'], [9, 3, 'blue'], [-13, 5, 'red']]
]

export const confettiOf = ({ middle, top }, frame) => {
  return CONFETTI[frame].map(([dx, dy, tone]) => [middle + dx, top + dy, tone])
}

export const sparkleOf = (x, y) => art(['.y.', 'ygy', '.y.'], x - 1, y - 1)

// Devastated: a rain cloud over its head. The rain falls in two frames.
const CLOUD = ['..oo.ooo.', '.oooooooo', 'ooooooooo', '.OOOOOOO.']

export const cloudOf = ({ x, y }) => outlined(art(CLOUD, x - 4, y), 'ink')

const RAIN = [
  [[-3, 6], [0, 8], [3, 6], [-1, 10]],
  [[-3, 8], [0, 6], [3, 8], [2, 10]]
]

export const rainOf = ({ x, y }, frame) => toned(
  RAIN[frame].flatMap(([dx, dy]) => [[x + dx, y + dy], [x + dx, y + dy + 1]]),
  'tear'
)

// Worried: a little tangle of worry over the head.
export const scribbleOf = ({ x, y }) => art(['.OO.O', 'O..O.', '.OO.O'], x - 2, y)

// Petted: hearts float up.
const HEART = ['rr.rr', 'rrrrr', '.rrr.', '..r..']

export const heartOf = (x, y) => outlined(art(HEART, x - 2, y), 'ink')

// A ghost's halo.
export const haloOf = ({ middle, y }) => art(['.yyyyy.', 'g.....g', '.ggggg.'], middle - 3, y)

// Sulking: a huff of steam from the side of its head.
export const puffOf = ({ x, y }) => outlined(art(['.oo.', 'oooo', '.oo.'], x, y), 'ink')

// Just ate: crumbs on its chin, in the colour of its food.
export const chinCrumbsOf = ({ middle, y }, tone, count) => {
  return [[-3, 1], [2, 2], [4, 0]].slice(0, count).map(([dx, dy]) => [middle + dx, y + dy, tone])
}

// Too sick to eat: an ice pack on its head.
const ICE_PACK = ['wcccc', 'ccccc']

export const icePackOf = ({ middle, top }) => outlined(art(ICE_PACK, middle - 2, top - 1), 'ink')

// Poor health: a plaster on its head.
export const plasterOf = ({ x, y }) => outlined(art(['kkkk', 'kxxk'], x, y), 'ink')

// The shadow on the ground under it: a flat pixel oval, two rows deep, under its feet.
const shadowRow = (middle, y, half) => {
  return Array.from({ length: half * 2 + 1 }, (_, index) => [middle - half + index, y, 'shadow'])
}

export const shadowOf = ({ middle, y, half }) => [
  ...shadowRow(middle, y, half),
  ...shadowRow(middle, y + 1, half - 2)
]
