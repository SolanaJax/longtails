// Option B, the pixel sprite, as data: which tone each pixel of a 23 by 24 grid gets. The body
// is a rounded square cut from a formula, the outline is every empty pixel that touches it, and
// ears, faces and props are small hand-placed sets of pixels. Column 11 is the middle, so a
// pixel at x has its mirror at 22 - x.

export const WIDTH = 23
export const HEIGHT = 24
export const MIDDLE = 11

// Rows from here down stay still while the upper body bobs.
export const BOB_ROW = 20

const keyOf = (x, y) => `${ x },${ y }`

const mirrorOf = (x) => 2 * MIDDLE - x

// A rounded square: |dx|^p + |dy|^p <= 1. A higher power is squarer.
const POWER = 2.4

const BODIES = {
  round: { cy: 14.5, rx: 9.2, ry: 7.5 },
  wide: { cy: 15, rx: 10.2, ry: 7 }
}

const isInside = ({ cy, rx, ry }) => (x, y) => {
  const dx = Math.abs((x + 0.5 - (MIDDLE + 0.5)) / rx)
  const dy = Math.abs((y + 0.5 - cy) / ry)

  return Math.pow(dx, POWER) + Math.pow(dy, POWER) <= 1
}

const SHADE_FROM = 0.55

const bodyToneOf = ({ cy, ry }) => (x, y) => {
  const dy = (y + 0.5 - cy) / ry

  return dy > SHADE_FROM ? 'shade' : 'body'
}

const LIGHT_PIXELS = [[5, 10], [6, 9], [7, 9]]

// Pixel art as text: each '#' is a pixel, with the top left corner at (left, top).
const artOf = (rows, left, top) => rows.flatMap((row, y) => {
  const cells = [...row].map((cell, x) => ({ cell, x: left + x, y: top + y }))
  const isPixel = ({ cell }) => cell === '#'

  return cells.filter(isPixel).map(({ x, y: row }) => [x, row])
})

const EARS = {
  cat: {
    tone: 'body',
    pixels: artOf(['#', '##', '###', '####', '#####'], 5, 3),
    inside: { tone: 'pink', pixels: [[6, 5], [6, 6], [7, 6]] }
  },
  dog: {
    tone: 'deep',
    pixels: artOf(['..###', '.####', '####', '####', '####', '####', '###', '.##'], 1, 8)
  },
  bear: {
    tone: 'body',
    pixels: artOf(['.###', '#####', '#####', '.###'], 3, 5),
    inside: { tone: 'shade', pixels: [[5, 6], [5, 7]] }
  },
  frog: {
    tone: 'body',
    pixels: artOf(['.####', '######', '######', '######', '######'], 4, 4)
  }
}

const MUZZLE = artOf(['.###', '#####', '#####', '.###'], 9, 15)

// Under a nose, the mouth starts in the middle and splits both ways.
const SPLIT = [[MIDDLE, 16, 'ink'], [MIDDLE - 1, 17, 'ink']]

const MUZZLE_MOUTHS = {
  happy: [...SPLIT, [MIDDLE + 1, 17, 'ink'], [MIDDLE, 17, 'pink']],
  sad: [...SPLIT, [MIDDLE + 1, 17, 'ink']],
  asleep: [[MIDDLE, 16, 'ink']],
  hungry: [
    ...SPLIT,
    [MIDDLE + 1, 17, 'ink'],
    [MIDDLE, 17, 'pink'],
    [MIDDLE, 18, 'pink'],
    [MIDDLE + 1, 18, 'blue']
  ],
  sick: [...SPLIT, [MIDDLE + 1, 17, 'red'], [MIDDLE + 2, 16, 'white'], [MIDDLE + 3, 15, 'white']]
}

// Where the face sits, by kind of head: the top left pixel of the left eye and the mouth row.
const FACES = {
  round: { eye: [7, 13], mouth: 16, blush: [4, 15] },
  muzzle: { eye: [7, 12], mouth: 17, blush: [4, 14], muzzle: true, nose: 15 },
  frog: { eye: [6, 6], mouth: 15, blush: [3, 13], wide: true },
  plain: { eye: [7, 11], mouth: 14, blush: [4, 13] }
}

const SPECIES = {
  dog: { body: 'round', face: 'muzzle', ears: 'dog' },
  cat: { body: 'round', face: 'round', ears: 'cat', mouth: 'cat' },
  bear: { body: 'round', face: 'muzzle', ears: 'bear' },
  frog: { body: 'wide', face: 'frog', ears: 'frog' },
  plain: { body: 'round', face: 'plain', antenna: true, coin: true }
}

// A 3 by 5 pixel font for the first letter of the symbol on a plain pet's coin.
const LETTERS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111'
}

const letterPixels = (letter, left, top) => {
  const bits = LETTERS[letter] ?? LETTERS.S
  const rows = [0, 3, 6, 9, 12].map((start) => bits.slice(start, start + 3).replaceAll('1', '#'))

  return artOf(rows, left, top)
}

const COIN = artOf(['.###', '####', '####', '####', '####', '####', '.###'], 8, 15)

// Little food sprites for a hungry pet's thought, 5 wide, with their colours.
const FOODS = {
  dog: { tone: 'bone', rows: ['11011', '01110', '11011'] },
  cat: { tone: 'fish', rows: ['01101', '11110', '01101'] },
  frog: { tone: 'fly', rows: ['10101', '01110', '00100'] },
  bear: { tone: 'honey', rows: ['01110', '11111', '11111', '01110'] },
  plain: { tone: 'gold', rows: ['01110', '11111', '11111', '01110'] }
}

const foodPixels = (species) => {
  const food = FOODS[species] ?? FOODS.plain
  const rows = food.rows.map((row) => row.replaceAll('1', '#'))

  return artOf(rows, 17, 1).map(([x, y]) => [x, y, food.tone])
}

const both = (pixels, tone) => {
  return pixels.flatMap(([x, y]) => [[x, y, tone], [mirrorOf(x), y, tone]])
}

const toned = (pixels, tone) => pixels.map(([x, y]) => [x, y, tone])

// Eyes: the open ones blink, so they come with a shut version.
const OPEN = (x, y) => [[x, y, 'white'], ...toned([[x + 1, y], [x, y + 1], [x + 1, y + 1]], 'ink')]
const SHUT = (x, y) => toned([[x, y + 1], [x + 1, y + 1]], 'ink')
const LIDDED = (x, y) => toned([[x, y], [x + 1, y]], 'shade')

const eyesOf = (face, draw) => {
  const [x, y] = face.eye
  const left = draw(x, y)
  const right = draw(mirrorOf(x + 1), y)

  return [...left, ...right]
}

const mouthsOf = (face, mood, kind) => {
  const y = face.mouth
  const m = MIDDLE

  if (face.muzzle) return MUZZLE_MOUTHS[mood]

  if (face.wide) {
    const shape = mood === 'sad'
      ? ['.......', '.#####.', '#.....#']
      : ['#.......#', '.#######.']

    const half = Math.floor(shape[0].length / 2)

    return toned(artOf(shape, m - half, y - 1), 'ink')
  }

  const open = toned([[m - 1, y], [m, y], [m + 1, y]], 'ink')
  const cat = toned(artOf(['#.#.#', '.#.#.'], m - 2, y), 'ink')
  const wavy = toned(artOf(['.#.#', '#.#.'], m - 2, y), 'ink')

  const shapes = {
    happy: kind === 'cat' ? cat : [...open, [m, y + 1, 'pink']],
    sad: toned([[m - 1, y + 1], [m, y], [m + 1, y + 1]], 'ink'),
    asleep: [[m, y, 'ink']],
    hungry: [...open, [m, y + 1, 'pink'], [m + 1, y + 1, 'pink'], [m + 1, y + 2, 'blue']],
    sick: [...wavy, [m + 2, y + 1, 'red'], [m + 3, y, 'white'], [m + 4, y - 1, 'white']]
  }

  return shapes[mood]
}

const SLEEP_Z = artOf(['###', '.#.', '###'], 18, 4)
const SMALL_Z = artOf(['##', '.#', '##'], 21, 1)

const extrasOf = (face, mood, species) => {
  const [x, y] = face.eye

  const byMood = {
    happy: [],
    sad: [[x, y + 2, 'blue'], [x, y + 3, 'blue']],
    asleep: [...toned(SLEEP_Z, 'line'), ...toned(SMALL_Z, 'line')],
    hungry: [...foodPixels(species), [16, 7, 'line'], [15, 9, 'line']],
    sick: [[19, 9, 'blue'], [19, 10, 'blue']]
  }

  return byMood[mood]
}

const EYE_SHAPES = {
  happy: OPEN,
  sad: (x, y) => [...LIDDED(x, y), ...SHUT(x, y), ...SHUT(x, y + 1)],
  hungry: (x, y) => [...OPEN(x, y), [x + 1, y + 1, 'white']],
  asleep: SHUT,
  sick: (x, y) => [...LIDDED(x, y), ...SHUT(x, y)]
}

const BLINKING = ['happy', 'hungry']
const BLUSHING = ['happy', 'hungry', 'asleep']
const ANTENNA = artOf(['.#.', '#.#', '.#.', '.#.'], MIDDLE - 1, 3)

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/**
 * The sprite: a list of [x, y, tone] for each layer. `eyes` and `shut` are the blink frames.
 * @param {{ species: string|null, mood: string, symbol: string }} look
 */
export const spriteOf = ({ species: name, mood, symbol }) => {
  const species = SPECIES[name] ?? SPECIES.plain
  const body = BODIES[species.body]
  const face = FACES[species.face]
  const inside = isInside(body)
  const toneOf = bodyToneOf(body)
  const fill = new Map()
  const put = (x, y, tone) => fill.set(keyOf(x, y), [x, y, tone])

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (inside(x, y)) put(x, y, toneOf(x, y))
    }
  }

  const ears = EARS[species.ears]
  const feet = both([[6, 22], [7, 22]], 'shade')

  if (ears) both(ears.pixels, ears.tone).forEach(([x, y, tone]) => put(x, y, tone))
  feet.forEach(([x, y, tone]) => put(x, y, tone))

  const filled = (x, y) => fill.has(keyOf(x, y))
  const touchesBody = (x, y) => NEIGHBOURS.some(([dx, dy]) => filled(x + dx, y + dy))
  const isEdge = ([x, y]) => !filled(x, y) && touchesBody(x, y)
  const placeOf = (_, index) => [index % WIDTH, Math.floor(index / WIDTH)]
  const everywhere = Array.from({ length: WIDTH * HEIGHT }, placeOf)
  const outline = toned(everywhere.filter(isEdge), 'line')
  const [blushX, blushY] = face.blush
  const letter = String(symbol).slice(0, 1).toUpperCase()

  const muzzle = [
    ...toned(MUZZLE, 'light'),
    ...toned([[MIDDLE - 1, face.nose], [MIDDLE, face.nose], [MIDDLE + 1, face.nose]], 'ink')
  ]

  const coin = [
    ...both(COIN, 'gold'),
    ...toned([[9, 16], [9, 17]], 'goldLight'),
    ...toned(letterPixels(letter, MIDDLE - 1, 16), 'goldInk')
  ]

  const antenna = [...toned(ANTENNA, 'line'), [MIDDLE, 4, 'light']]
  const cheeks = both([[blushX, blushY], [blushX + 1, blushY]], 'pink')
  const blush = BLUSHING.includes(mood) ? cheeks : []

  const details = [
    ...toned(LIGHT_PIXELS, 'light'),
    ...(ears?.inside ? both(ears.inside.pixels, ears.inside.tone) : []),
    ...(face.muzzle ? muzzle : []),
    ...(species.coin ? coin : []),
    ...(species.antenna ? antenna : []),
    ...blush,
    ...mouthsOf(face, mood, species.mouth),
    ...extrasOf(face, mood, name)
  ]

  const blinks = BLINKING.includes(mood)

  return {
    base: [...fill.values(), ...outline, ...details],
    eyes: eyesOf(face, EYE_SHAPES[mood]),
    shut: blinks ? eyesOf(face, SHUT) : []
  }
}
