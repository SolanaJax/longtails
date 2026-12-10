// The world's pixel sprites as rows of characters, one character per grid pixel. Shared by the
// scenes in the app (Sky, Ground) and the share card, which draw them with their own colours.

// Which skies get a sun or rain, and how many clouds each sky has.
export const SUN_SKIES = ['sunny', 'clear']
export const CLOUDS = {
  sunny: 1,
  clear: 2,
  cloudy: 3,
  rainy: 3,
  stormy: 4
}

export const RAIN_SKIES = ['rainy', 'stormy']

// A round sun with a dithered glow around it: s is the sun, h the glow.
const SUN_RADIUS = 4.6
const GLOW_RADIUS = 6.6
const SUN_SIZE = 15

const sunCellOf = (x, y) => {
  const middle = (SUN_SIZE - 1) / 2
  const distance = Math.hypot(x - middle, y - middle)

  if (distance <= SUN_RADIUS) return 's'
  if (distance <= GLOW_RADIUS && (x + y) % 2 === 0) return 'h'

  return '.'
}

export const SUN_ROWS = Array.from({ length: SUN_SIZE }, (_, y) => {
  return Array.from({ length: SUN_SIZE }, (__, x) => sunCellOf(x, y)).join('')
})

export const CLOUD_SHAPES = [
  [
    '.....cccc.......',
    '...cccccccc.cc..',
    '..cccccccccccccc',
    'cccccccccccccccc',
    '.ssssssssssssss.'
  ],
  [
    '....ccc....',
    '..ccccccc..',
    '.ccccccccc.',
    'ccccccccccc',
    '.sssssssss.'
  ]
]

export const RAIN_TILE = [
  '.......r...........',
  '.......r...........',
  '...................',
  '...................',
  '..r................',
  '..r.........r......',
  '............r......',
  '...................',
  '................r..',
  '................r..',
  '...................',
  '...................',
  '.....r.............',
  '.....r.......r.....',
  '.............r.....',
  '...................',
  '..........r........',
  '..........r........',
  '...................',
  '...................'
]

// How many grid pixels the hill rises above the ground, column by column. The tile repeats.
const HILL = [
  1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 3, 3,
  2, 2, 2, 2, 1, 1, 1, 1, 2, 2, 3, 3, 3, 2, 2, 1
]

export const HILL_HEIGHT = Math.max(...HILL)

const isFilled = (x, y) => {
  const column = (x + HILL.length) % HILL.length

  return HILL_HEIGHT - y <= HILL[column]
}

// The top cell of each column and the side of each step get the darker edge colour.
const hillCellOf = (x, y) => {
  if (!isFilled(x, y)) return '.'

  const open = !isFilled(x, y - 1) || !isFilled(x - 1, y) || !isFilled(x + 1, y)

  return open ? 'e' : 'g'
}

export const HILL_ROWS = Array.from({ length: HILL_HEIGHT }, (_, y) => {
  return HILL.map((_, x) => hillCellOf(x, y)).join('')
})

export const TUFTS = [
  '........................',
  '.d.d....................',
  '..d.....................',
  '...............d.d......',
  '................d.......',
  '........................',
  '.......d................',
  '........................',
  '....................d.d.',
  '.....................d..',
  '..........d.............',
  '........................',
  '...d.d..................',
  '....d..........d........'
]

export const PEBBLES = [
  '....................',
  '..ss................',
  '..............s.....',
  '........s...........',
  '....................',
  '.................ss.',
  '......s.............',
  '....................',
  '...........ss.......',
  '....................'
]
