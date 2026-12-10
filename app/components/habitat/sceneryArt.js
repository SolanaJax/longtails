import { PIXEL_COLOURS } from '@/app/components/pet/pixel/scale'

// The habitat's scenery as rows of characters, one character per grid pixel, on the pets' grid.
// Far things use the theme's grass mixed into the sky's haze (--haze), so they fade back and
// follow the light and dark theme. Near things on the field use the theme's greens and the
// pets' fixed colours, without the dark outline the shop's things have, so they read as part of
// the ground and never as something to buy.

const hazed = (colour, share) => `color-mix(in srgb, ${ colour } ${ share }%, var(--haze))`

const rowsOf = (width, height, cellOf) => Array.from({ length: height }, (_, y) => {
  return Array.from({ length: width }, (__, x) => cellOf(x, y)).join('')
})

// A band of hills, a tile that repeats: a top edge over the body.
const hillsOf = ({ width, height, middle, waves, edge, body }) => {
  const topOf = (x) => {
    const turn = (x / width) * Math.PI * 2
    const rise = waves.reduce((sum, [size, times, shift]) => {
      return sum + size * Math.sin(turn * times + shift)
    }, middle)

    return height - Math.min(height, Math.max(1, Math.round(rise)))
  }

  return rowsOf(width, height, (x, y) => {
    const top = topOf(x)
    if (y < top) return '.'

    return y === top ? edge : body
  })
}

export const FAR_HEIGHT = 13

export const FAR_HILLS = hillsOf({
  width: 96,
  height: FAR_HEIGHT,
  middle: 7.5,
  waves: [[3, 1, 0], [2, 3, 1]],
  edge: 'F',
  body: 'f'
})

export const NEAR_HILLS = hillsOf({
  width: 70,
  height: 9,
  middle: 4.5,
  waves: [[2, 1, 2], [1.5, 2, 0.5]],
  edge: 'N',
  body: 'n'
})

export const HILLS_LEGEND = {
  F: hazed('var(--grass)', 52),
  f: hazed('var(--grass-edge)', 46),
  N: hazed('var(--grass)', 72),
  n: hazed('var(--grass-edge)', 64)
}

// Round trees: each crown has a light upper left (T), a trunk (r) under it.
const treesOf = (trees, width, height, ground) => {
  const centreOf = (tree) => height - tree.tall + tree.radius

  const covers = (x, y) => (tree) => Math.hypot(x - tree.x, y - centreOf(tree)) <= tree.radius

  const trunkAt = (x, y) => (tree) => tree.x === x && y >= height - 3

  return rowsOf(width, height, (x, y) => {
    if (ground && y === height - 1) return 't'

    const tree = trees.find(covers(x, y))
    if (!tree) return trees.some(trunkAt(x, y)) ? 'r' : '.'

    const lit = (x - tree.x) + (y - centreOf(tree)) < -tree.radius * 0.7

    return lit ? 'T' : 't'
  })
}

export const TREE_HEIGHT = 8

export const TREE_LINE = treesOf([
  { x: 3, radius: 2.2, tall: 7 },
  { x: 8, radius: 2.8, tall: 8 },
  { x: 15, radius: 2, tall: 6 },
  { x: 21, radius: 2.6, tall: 7 },
  { x: 29, radius: 3, tall: 8 },
  { x: 35, radius: 2.1, tall: 6 },
  { x: 40, radius: 2.4, tall: 7 }
], 44, TREE_HEIGHT, true)

export const TREE_LEGEND = {
  T: hazed('var(--grass)', 66),
  t: hazed('var(--grass-edge)', 66),
  r: hazed(PIXEL_COLOURS.leatherDeep, 60)
}

// A closer group of trees for the wide sky.
export const GROVE = treesOf([
  { x: 4, radius: 3.6, tall: 12 },
  { x: 11, radius: 4.6, tall: 15 },
  { x: 18, radius: 3.4, tall: 11 },
  { x: 23, radius: 2.6, tall: 8 }
], 27, 15, false)

export const GROVE_LEGEND = {
  T: hazed('var(--grass)', 84),
  t: hazed('var(--grass-edge)', 86),
  r: hazed(PIXEL_COLOURS.leatherDeep, 80)
}

// A far fence: posts and two rails, a tile that repeats.
export const FENCE = [
  'p...',
  'pppp',
  'p...',
  'pppp'
]

export const FENCE_LEGEND = { p: hazed(PIXEL_COLOURS.leather, 70) }

// The landmarks stand on the far hills. Their colours are fixed, dimmed at night.
const BARN = [
  '.........ii..',
  '.........ii..',
  '....kkkkkii..',
  '..kkRRRRRkk..',
  '.kRRRRRRRRRk.',
  'kkkkkkkkkkkkk',
  '.krrrrrrrrrk.',
  '.krrrrnrrrrk.',
  '.krrrrrrrrrk.',
  '.krrkkkkkrrk.',
  '.krrkwrwkrrk.',
  '.krrkrwrkrrk.',
  '.krrkwrwkrrk.',
  '.kkkkkkkkkkk.'
]

const SILO = [
  '.kkk.',
  'kIIik',
  'kkkkk',
  'kccgk',
  'kccgk',
  'kgggk',
  'kccgk',
  'kccgk',
  'kccgk',
  'kgggk',
  'kccgk',
  'kccgk',
  'kccgk',
  'kccgk',
  'kkkkk'
]

const besideOf = (left, right) => {
  const height = Math.max(left.length, right.length)
  const padded = (rows) => [
    ...Array.from({ length: height - rows.length }, () => '.'.repeat(rows[0].length)),
    ...rows
  ]

  const tall = padded(right)

  return padded(left).map((row, index) => `${ row }.${ tall[index] }`)
}

export const BARN_ROWS = besideOf(BARN, SILO)

// The barn's loft window, lit at night, and where its chimney smokes.
export const BARN_LIGHT = { rows: ['y'], at: [6, 8] }
export const CHIMNEY = [9, 1]

const WINDMILL_TOP = 3

const TOWER = [
  '.....kkkkk.....',
  '....kIIIIIk....',
  '...kkkkkkkkk...',
  '....kccccgk....',
  '....kccccgk....',
  '....kcnccgk....',
  '....kccccgk....',
  '...kccccccgk...',
  '...kccccccgk...',
  '...kcccnccgk...',
  '...kccccccgk...',
  '..kccccccccgk..',
  '..kccckkkccgk..',
  '..kccckLkccgk..',
  '..kccckLkccgk..',
  '..kkkkkkkkkkk..'
]

export const WINDMILL_ROWS = [
  ...Array.from({ length: WINDMILL_TOP }, () => '.'.repeat(TOWER[0].length)),
  ...TOWER
]

// The windmill's windows, lit at night.
export const WINDMILL_LIGHTS = [
  { rows: ['y'], at: [6, WINDMILL_TOP + 5] },
  { rows: ['y'], at: [7, WINDMILL_TOP + 9] }
]

// The sails turn in two frames, a plus and a cross, around the hub on the cap.
const HUB = { x: 7, y: WINDMILL_TOP + 2 }
const STRAIGHT = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const CROSS = [[1, -1], [1, 1], [-1, 1], [-1, -1]]

// Each sail is a spine (L) with cloth (w) on one side: two cells wide on the straight arms, and
// filled in between the steps on the slanted ones.
const clothOffsetsOf = (dx, dy) => {
  const [sideX, sideY] = [-dy, dx]
  const slanted = dx !== 0 && dy !== 0

  return slanted
    ? [[sideX, 0], [0, sideY], [sideX, sideY]]
    : [[sideX, sideY], [sideX * 2, sideY * 2]]
}

const sailCellsOf = (directions, length) => directions.flatMap(([dx, dy]) => {
  return Array.from({ length }, (_, index) => {
    const step = index + 1
    const [x, y] = [HUB.x + dx * step, HUB.y + dy * step]
    const cloth = step >= 2 ? clothOffsetsOf(dx, dy).map(([ox, oy]) => [x + ox, y + oy, 'w']) : []

    return [[x, y, 'L'], ...cloth]
  }).flat()
})

const rowsOfCells = (cells, width, height) => {
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => '.'))

  cells.forEach(([x, y, tone]) => {
    if (grid[y]?.[x]) grid[y][x] = tone
  })

  grid[HUB.y][HUB.x] = 'k'

  return grid.map((row) => row.join(''))
}

export const SAILS = [
  rowsOfCells(sailCellsOf(STRAIGHT, 5), TOWER[0].length, WINDMILL_ROWS.length),
  rowsOfCells(sailCellsOf(CROSS, 4), TOWER[0].length, WINDMILL_ROWS.length)
]

// Small company for the landmarks on a wide sky.
export const FAR_HAY = [
  '.kkkkk.',
  'kyYyYyk',
  'kYyYyYk',
  'kyYyYyk',
  '.kkkkk.'
]

export const SCARECROW = [
  '...kkk...',
  '..kLLLk..',
  '.kkkkkkk.',
  '...kck...',
  '...kkk...',
  'LLkrrrkLL',
  '..krrrk..',
  '...kkk...',
  '....L....',
  '....L....',
  '....L....',
  '....L....'
]

export const LANDMARK_LEGEND = {
  k: PIXEL_COLOURS.night,
  R: PIXEL_COLOURS.redDeep,
  r: PIXEL_COLOURS.red,
  w: PIXEL_COLOURS.white,
  n: PIXEL_COLOURS.night,
  I: PIXEL_COLOURS.ironLight,
  i: PIXEL_COLOURS.iron,
  c: PIXEL_COLOURS.bone,
  g: PIXEL_COLOURS.grey,
  L: PIXEL_COLOURS.leatherDeep,
  y: PIXEL_COLOURS.goldLight,
  Y: PIXEL_COLOURS.gold
}

export const SMOKE = ['ss', 'ss']

export const SMOKE_LEGEND = { s: 'color-mix(in srgb, var(--cloud) 75%, var(--haze))' }

export const FAR_CLOUD = [
  '..cccc...',
  '.ccccccc.',
  'ccccccccc'
]

export const FAR_CLOUD_LEGEND = { c: 'color-mix(in srgb, var(--cloud) 80%, var(--haze))' }

// Small things on the hill's edge. Grass in the theme's colours, flowers and stones fixed.
export const TUFT = [
  [
    'e..e.',
    '.e.e.',
    '.e.ee',
    '.eee.'
  ],
  [
    '.e..e',
    '.e.e.',
    'ee.e.',
    '.eee.'
  ]
]

const SMALL = {
  daisies: [
    '.w.....',
    'wyw..w.',
    '.w..wyw',
    '.e...w.',
    '.ee.ee.'
  ],
  flowers: [
    '.p....',
    'pyp.b.',
    '.p.byb',
    '.e..e.',
    'eee.ee'
  ],
  stones: [
    '.AAa....',
    'Aaaaz.Aa',
    'aaazz.az'
  ]
}

export const SMALL_ROWS = { ...SMALL, tuft: TUFT[0] }

export const SMALL_LEGEND = {
  e: 'var(--grass-edge)',
  w: PIXEL_COLOURS.white,
  y: PIXEL_COLOURS.gold,
  p: PIXEL_COLOURS.blush,
  b: PIXEL_COLOURS.blueLight,
  A: PIXEL_COLOURS.cloud,
  a: PIXEL_COLOURS.grey,
  z: PIXEL_COLOURS.cloudDeep
}

// The field's own clusters, placed in the gaps between the pets. Tall grass sways in two frames.
export const TALL_GRASS = [
  [
    '..e...e',
    '.e..e.e',
    '.e.e.e.',
    'e..e.e.',
    'e.eeee.',
    '.eeeee.'
  ],
  [
    'e...e..',
    'e.e..e.',
    '.e.e.e.',
    '.e.e..e',
    '.eeee.e',
    '.eeeee.'
  ]
]

export const CLUSTERS = {
  flowerbed: [
    '.p...w...y..',
    'pyp.wyw.ywy.',
    '.e...e...e..',
    'oOoOoOoOoOoO',
    '.oooooooooo.'
  ],
  tallgrass: TALL_GRASS[0],
  rocks: SMALL.stones,
  bush: [
    '..BBBB....',
    '.BbbbBBB..',
    'BbbBbbbbB.',
    'BbbbbbBbbB',
    'BBbbbbbbBB',
    '.BBBBBBBB.'
  ],
  stump: [
    '..llll..',
    '.lcCCcl.',
    '.lLLLLl.',
    '.lLlLLl.',
    'eLLLlLLe'
  ],
  log: [
    '.llllllllll.',
    'lLLLLLLLLlcl',
    'lLlLLLlLLlCl',
    '.llllllllll.'
  ],
  haybale: [
    '.YYYYYYYY.',
    'YyyLyyLyyY',
    'YyYLyYLyYY',
    'YyyLyyLyyY',
    'YYyLYyLyYY',
    '.YYYYYYYY.'
  ],
  pine: [
    '....B....',
    '...BbB...',
    '...BbB...',
    '..BbbbB..',
    '..BbbbB..',
    '.BbbbbbB.',
    '..BbbbB..',
    '.BbbbbbB.',
    'BbbbbbbbB',
    '.BbbbbbB.',
    'BbbbbbbbB',
    'BBBBBBBBB',
    '....L....',
    '....L....'
  ]
}

export const CLUSTER_LEGEND = {
  ...SMALL_LEGEND,
  o: `color-mix(in srgb, ${ PIXEL_COLOURS.leatherDeep } 45%, var(--grass))`,
  O: `color-mix(in srgb, ${ PIXEL_COLOURS.leather } 45%, var(--grass))`,
  B: 'var(--grass-edge)',
  b: 'var(--grass-deep)',
  l: PIXEL_COLOURS.leatherDeep,
  L: PIXEL_COLOURS.leather,
  c: PIXEL_COLOURS.bone,
  C: PIXEL_COLOURS.leather,
  Y: PIXEL_COLOURS.goldDeep
}

// The field's grass, a big tile that repeats: soft darker (d) and lighter (l) patches of many
// sizes with dithered edges, under the tufts. Odd sizes and spots, so the repeat is hard to see.
const PATCH_WIDTH = 120
const PATCH_HEIGHT = 92

const PATCHES = [
  { x: 14, y: 12, across: 11, down: 5, tone: 'd' },
  { x: 70, y: 8, across: 6, down: 3, tone: 'l' },
  { x: 98, y: 30, across: 13, down: 6, tone: 'd' },
  { x: 40, y: 40, across: 8, down: 4, tone: 'l' },
  { x: 8, y: 62, across: 7, down: 3, tone: 'l' },
  { x: 62, y: 70, across: 14, down: 6, tone: 'd' },
  { x: 108, y: 80, across: 6, down: 3, tone: 'l' },
  { x: 30, y: 86, across: 9, down: 4, tone: 'd' }
]

const patchCellOf = (x, y) => {
  const reach = (patch) => {
    const across = (x - patch.x) / patch.across
    const down = (y - patch.y) / patch.down

    return Math.hypot(across, down)
  }

  const patch = PATCHES.find((each) => reach(each) <= 1.15)
  if (!patch) return '.'

  const edge = reach(patch) > 0.85

  return edge && (x + y) % 2 === 0 ? '.' : patch.tone
}

export const GRASS_PATCHES = rowsOf(PATCH_WIDTH, PATCH_HEIGHT, patchCellOf)

// Wide mown stripes running down to the left, in exact grid pixels, a tile that repeats.
const MOWN_SIZE = 64

export const MOWN = rowsOf(MOWN_SIZE, MOWN_SIZE, (x, y) => {
  return (x + y) % MOWN_SIZE < MOWN_SIZE / 2 ? 'm' : '.'
})

export const MOWN_LEGEND = { m: 'color-mix(in srgb, var(--grass) 95%, #ffffff)' }

export const PATCH_LEGEND = {
  d: 'color-mix(in srgb, var(--grass) 66%, var(--grass-deep))',
  l: 'color-mix(in srgb, var(--grass) 90%, #ffffff)'
}

// The dirt path from the landmark down the field: dirt (p) and a few pebbles (q).
export const PATH_LEGEND = {
  p: `color-mix(in srgb, ${ PIXEL_COLOURS.leather } 26%, var(--grass))`,
  q: `color-mix(in srgb, ${ PIXEL_COLOURS.bone } 30%, var(--grass))`
}

// The pond: an oval of water with a rim, two glints, and a ripple that grows and starts over.
const POND_WIDTH = 26
const POND_HEIGHT = 9

const insidePond = (x, y) => {
  const across = (x + 0.5 - POND_WIDTH / 2) / (POND_WIDTH / 2)
  const down = (y + 0.5 - POND_HEIGHT / 2) / (POND_HEIGHT / 2)

  return across * across + down * down <= 1
}

const GLINTS = [[6, 3], [7, 3], [8, 3], [17, 6], [18, 6]]
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]

const outsideFrom = (x, y) => ([dx, dy]) => !insidePond(x + dx, y + dy)

const isCell = (x, y) => ([cellX, cellY]) => cellX === x && cellY === y

const pondCellOf = (x, y) => {
  if (!insidePond(x, y)) return '.'
  if (SIDES.some(outsideFrom(x, y))) return 'o'
  if (GLINTS.some(isCell(x, y))) return 'h'

  return y <= 2 ? 'd' : 'b'
}

export const POND = rowsOf(POND_WIDTH, POND_HEIGHT, pondCellOf)

export const RIPPLES = [
  { rows: ['hh'], at: [12, 5] },
  { rows: ['.hh.', 'h..h', '.hh.'], at: [11, 4] }
]

export const POND_LEGEND = {
  o: 'color-mix(in srgb, var(--grass-edge) 70%, #1c2e5c)',
  b: 'color-mix(in srgb, var(--sky-clear-top) 62%, var(--grass-edge))',
  d: 'color-mix(in srgb, var(--sky-clear-top) 45%, var(--grass-edge))',
  h: 'color-mix(in srgb, var(--sky-clear-bottom) 70%, #ffffff)'
}

export const LILY = {
  rows: [
    '.ggp',
    'gggg',
    '.gg.'
  ],
  at: [17, 2]
}

export const REEDS = [
  '.L...',
  '.L.L.',
  '.e.L.',
  '.e.e.',
  'e.ee.',
  '.ee.e',
  'eeee.'
]

export const POND_THINGS_LEGEND = {
  g: PIXEL_COLOURS.green,
  p: PIXEL_COLOURS.blush,
  L: PIXEL_COLOURS.leatherDeep,
  e: 'var(--grass-edge)'
}

// A fish that jumps out of the pond, and its splash.
export const FISH = [
  '.oo.o',
  'owoo.',
  '.oo.o'
]

export const SPLASH = [
  '.h...h.',
  'h.h.h.h',
  '.hhhhh.'
]

export const FISH_LEGEND = {
  o: PIXEL_COLOURS.orange,
  w: PIXEL_COLOURS.white,
  h: POND_LEGEND.h
}

// Things that move: birds, a butterfly, a bee, a snail, a firefly, stars and a shooting star.
export const BIRD = [
  [
    'k...k',
    '.k.k.',
    '..k..'
  ],
  [
    '.....',
    '.kkk.',
    'k.k.k'
  ]
]

export const BIRD_LEGEND = { k: 'color-mix(in srgb, var(--ink) 70%, var(--haze))' }

export const BUTTERFLY = [
  [
    'bb.bb',
    'bbkbb',
    '.b.b.'
  ],
  [
    '.....',
    '.bkb.',
    '..b..'
  ]
]

export const BUTTERFLY_TONES = {
  gold: PIXEL_COLOURS.gold,
  pink: PIXEL_COLOURS.blush,
  white: PIXEL_COLOURS.white
}

export const BEE = [
  '.w.',
  'yky'
]

export const SNAIL = [
  '..ooo...',
  '.oOOOo.k',
  '.oOooo.c',
  'cccccccc'
]

export const CRITTER_LEGEND = {
  w: PIXEL_COLOURS.white,
  y: PIXEL_COLOURS.gold,
  k: PIXEL_COLOURS.night,
  o: PIXEL_COLOURS.leather,
  O: PIXEL_COLOURS.leatherDeep,
  c: PIXEL_COLOURS.bone
}

export const FIREFLY = [
  '.h.',
  'hyh',
  '.h.'
]

export const FIREFLY_LEGEND = {
  y: PIXEL_COLOURS.goldLight,
  h: `color-mix(in srgb, ${ PIXEL_COLOURS.gold } 40%, transparent)`
}

export const STAR = [
  '.s.',
  'sss',
  '.s.'
]

export const STAR_DOT = ['s']

// It falls down to the left, its bright head first.
export const SHOOTING_STAR = [
  '....h',
  '...h.',
  '..h..',
  '.s...',
  's....'
]

export const STAR_LEGEND = {
  s: 'color-mix(in srgb, #ffffff 80%, transparent)',
  h: 'color-mix(in srgb, #ffffff 35%, transparent)'
}
