import { has, spotsOf } from '@/app/components/pet/pixel/grid'

// The pet's round body on the grid: one blob for head and tummy, lit from the top left, with
// small feet. Its size comes from the life stage, its shape from the seed.

// How wide and tall each life stage is, in grid pixels. Widths are odd, so a body has a middle
// column and both halves mirror.
export const STAGE_SIZES = {
  egg: { width: 13, height: 16 },
  baby: { width: 13, height: 12 },
  kid: { width: 17, height: 15 },
  adult: { width: 19, height: 17 },
  elder: { width: 19, height: 17 },
  ghost: { width: 19, height: 17 }
}

// `grow` adds width, `taller` height. `top` and `bottom` set how square each end is: 2 is an
// ellipse, higher is flatter. `narrowTop` below 1 makes the head narrower than the tummy.
export const BODY_SHAPES = {
  round: { grow: 0, taller: 0, top: 2.2, bottom: 2.6, narrowTop: 1 },
  bean: { grow: 2, taller: -1, top: 2.4, bottom: 3, narrowTop: 1 },
  pear: { grow: 2, taller: 0, top: 2.1, bottom: 3, narrowTop: 0.8 },
  mochi: { grow: 2, taller: -1, top: 2.1, bottom: 4.2, narrowTop: 1 },
  tall: { grow: -2, taller: 1, top: 2.4, bottom: 2.8, narrowTop: 1 },
  box: { grow: 0, taller: 0, top: 4.5, bottom: 5, narrowTop: 1 }
}

// A full belly is wider and a little lower.
const FULL = { grow: 2, taller: -1 }

/**
 * @param {Object} options
 * @param {string} options.stage
 * @param {string} options.shape A key of BODY_SHAPES
 * @param {boolean} [options.full]
 * @param {{ width?: number, height?: number }} [options.extra] Species that need more room
 */
export const bodySizeOf = ({ stage, shape, full = false, extra = {} }) => {
  const size = STAGE_SIZES[stage] ?? STAGE_SIZES.adult
  const look = BODY_SHAPES[shape] ?? BODY_SHAPES.round

  return {
    width: size.width + look.grow + (extra.width ?? 0) + (full ? FULL.grow : 0),
    height: size.height + look.taller + (extra.height ?? 0) + (full ? FULL.taller : 0),
    look
  }
}

// Half the width of each row, from the top row down. A row is middle - half to middle + half.
const halvesOf = ({ width, height, look }) => Array.from({ length: height }, (_, row) => {
  const v = ((row + 0.5) / height) * 2 - 1
  const power = v < 0 ? look.top : look.bottom
  const narrow = v < 0 ? look.narrowTop + (1 - look.narrowTop) * (1 + v) : 1
  const half = (width / 2) * narrow * Math.pow(1 - Math.pow(Math.abs(v), power), 1 / power)

  return Math.max(1, Math.round(half - 0.5))
})

/**
 * The body as rows, standing on `ground` (the row of its feet), centred on `middle`.
 * @returns {{ top: number, bottom: number, middle: number, halves: number[],
 *   leftAt: (y: number) => number, rightAt: (y: number) => number, cells: Array }}
 */
export const bodyOf = ({ size, middle, ground }) => {
  const halves = halvesOf(size)
  const bottom = ground - 1
  const top = bottom - halves.length + 1
  const halfAt = (y) => halves[Math.min(halves.length - 1, Math.max(0, y - top))]

  const cells = halves.flatMap((half, row) => {
    const across = Array.from({ length: half * 2 + 1 }, (_, index) => middle - half + index)

    return across.map((x) => [x, top + row, 'body'])
  })

  return {
    top,
    bottom,
    middle,
    halves,
    width: size.width,
    leftAt: (y) => middle - halfAt(y),
    rightAt: (y) => middle + halfAt(y),
    cells
  }
}

// Light from the top left: the bottom two rows of every column and the right edge go into
// shade, and a small shine sits high on the left.
export const shadingOf = (body) => {
  const spots = spotsOf(body.cells)
  const eyeLine = body.top + Math.round(body.halves.length * 0.45)

  const isLow = ([x, y]) => !has(spots, x, y + 2)
  const isRight = ([x, y]) => y > eyeLine && !has(spots, x + 1, y)
  const isShaded = (cell) => isLow(cell) || isRight(cell)
  const shade = body.cells.filter(isShaded)

  const shineRow = body.top + 2
  const shineX = body.leftAt(shineRow) + 2

  const shine = [
    [shineX, shineRow, 'light'],
    [shineX + 1, shineRow, 'light'],
    [shineX, shineRow + 1, 'light']
  ]

  return [
    ...shade.map(([x, y]) => [x, y, 'shade']),
    ...shine
  ]
}

const SPOTS = [[0.55, 0.25], [-0.72, 0.62], [0.68, 0.7]]

// Where an orca's white starts, as a share of its height: its belly from here down, a little in
// from its sides, and a white patch high on each side behind the eyes.
const ORCA_BELLY = 0.58
const ORCA_PATCH = { down: 0.24, across: 0.72 }

const orcaOf = (body) => {
  const from = body.top + Math.round(body.halves.length * ORCA_BELLY)
  const isBelly = ([x, y]) => y >= from && x > body.leftAt(y) + 1 && x < body.rightAt(y) - 1
  const belly = body.cells.filter(isBelly).map(([x, y]) => [x, y, 'white'])

  const y = body.top + Math.round(body.halves.length * ORCA_PATCH.down)
  const reach = Math.round((body.rightAt(y) - body.middle) * ORCA_PATCH.across)
  const patches = [-1, 1].flatMap((side) => {
    const x = body.middle + side * reach

    return [[x, y, 'white'], [x - side, y, 'white'], [x, y + 1, 'white']]
  })

  return [...belly, ...patches]
}

// Markings from the seed, so two pets of one kind are not twins.
const MARKINGS = {
  none: () => [],
  spots: (body) => SPOTS.flatMap(([across, down]) => {
    const y = body.top + Math.round(body.halves.length * down)
    const x = body.middle + Math.round((body.rightAt(y) - body.middle) * across)

    return [[x, y, 'deep'], [x + 1, y, 'deep'], [x, y + 1, 'deep'], [x + 1, y + 1, 'deep']]
  }),
  stripes: (body) => [-2, 0, 2].flatMap((dx) => [
    [body.middle + dx, body.top, 'deep'],
    [body.middle + dx, body.top + 1, 'deep']
  ]),
  cap: (body) => body.cells.filter(([, y]) => y < body.top + 3).map(([x, y]) => [x, y, 'deep']),
  orca: (body) => orcaOf(body),
  patch: () => [],
  socks: () => []
}

export const markingOf = (body, marking) => (MARKINGS[marking] ?? MARKINGS.none)(body)

// Two little feet under the body, `gap` columns either side of the middle.
export const feetOf = (body, { width = 3, tone = 'shade' } = {}) => {
  const y = body.bottom + 1
  const gap = Math.max(2, body.halves.at(-1) - 2)
  const left = body.middle - gap - Math.floor(width / 2)

  return Array.from({ length: width }, (_, index) => [
    [left + index, y, tone],
    [2 * body.middle - (left + index), y, tone]
  ]).flat()
}
