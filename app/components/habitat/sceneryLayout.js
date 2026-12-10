// A wallet's scenery is the same on every visit: its layout comes from a small seeded random
// number generator fed with the wallet's address. Shares are parts of the width (0 to 1), so one
// layout fits a phone and a desktop. The field's clusters and path are placed around the pets
// that are on screen, with the same seed, so the same field always gets the same scenery.

const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619

/**
 * A 32-bit number from any text, the same every time (FNV-1a).
 * @param {string} text
 */
export const seedOf = (text) => [...String(text ?? '')].reduce((hash, char) => {
  return Math.imul(hash ^ char.charCodeAt(0), FNV_PRIME) >>> 0
}, FNV_OFFSET)

/**
 * Numbers from 0 up to 1 that always come out in the same order for one seed (mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
export const randomOf = (seed) => {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0

    const first = Math.imul(state ^ (state >>> 15), 1 | state)
    const second = (first + Math.imul(first ^ (first >>> 7), 61 | first)) ^ first

    return ((second ^ (second >>> 14)) >>> 0) / 4294967296
  }
}

const LANDMARKS = ['barn', 'windmill']
const CREST_KINDS = ['tuft', 'daisies', 'tuft', 'flowers']
const BUTTERFLY_TONES = ['gold', 'pink', 'white']

const CREST_SLOTS = 4
const STAR_COUNT = 10

const pick = (random, list) => list[Math.floor(random() * list.length)]

const between = (random, low, high) => low + random() * (high - low)

// At most one item in each of `count` equal slots, away from the slot's edges, so two items
// never touch. Some slots stay empty.
const slotsOf = (random, count, kinds, fill) => {
  const slots = Array.from({ length: count }, (_, index) => ({
    kind: pick(random, kinds),
    at: (index + between(random, 0.2, 0.8)) / count,
    shown: random() < fill
  }))

  return slots.filter((slot) => slot.shown).map(({ kind, at }) => ({ kind, at }))
}

/**
 * The scenery for one wallet: its landmark and where it stands, the grove on a wide sky, the
 * small things on the hill's edge, the pond's look, the butterflies' colours, when the birds,
 * the fish and the snail go, the night's stars, and the seed for the field's clusters.
 * @param {string} wallet
 */
export const sceneOf = (wallet) => {
  const seed = seedOf(wallet)
  const random = randomOf(seed)

  return {
    seed,
    landmark: pick(random, LANDMARKS),
    landmarkAt: between(random, 0.36, 0.54),
    groveAt: between(random, 0.15, 0.22),
    crest: slotsOf(random, CREST_SLOTS, CREST_KINDS, 0.75),
    lily: random() < 0.7,
    reedsLeft: random() < 0.5,
    butterflies: Array.from({ length: 3 }, () => pick(random, BUTTERFLY_TONES)),
    birdRow: Math.round(between(random, 3, 8)),
    birdDelay: Math.round(between(random, 3, 30)),
    fishDelay: Math.round(between(random, 2, 9)),
    snailDelay: Math.round(between(random, 0, 90)),
    stars: Array.from({ length: STAR_COUNT }, () => ({ x: random(), y: random() }))
  }
}

/**
 * Where a row of landmark pieces starts, in screen pixels: the first piece's middle at `share`
 * of the width, but never so far right that the row reaches into `right` pixels at the end.
 * @param {{ width: number, share: number, first: number, row: number, right: number }} sizes
 *   first: the first piece's width, row: the whole row's width
 */
export const rowLeftOf = ({ width, share, first, row, right }) => {
  return Math.max(0, Math.min(share * width - first / 2, width - right - row))
}

/**
 * The value in a list nearest to `value`, or `value` itself for an empty list.
 * @param {number[]} list
 * @param {number} value
 */
export const nearestOf = (list, value) => list.reduce((best, each) => {
  return Math.abs(each - value) < Math.abs(best - value) ? each : best
}, list[0] ?? value)

const PATH_STEP = 2
const PEBBLES = 0.06
const DRIFT = 0.12

/**
 * The dirt path's cells, in grid pixels: from the landmark at `fromX` it slopes down to the gap
 * between two columns of pets at `toX`, then runs down that gap to `rows`, drifting a cell now
 * and then. Three cells wide: dirt 'p' and the odd pebble 'q'.
 * @param {{ fromX: number, toX: number, top: number, rows: number, seed: number }} options
 * @returns {[number, number, string][]}
 */
export const pathCellsOf = ({ fromX, toX, top, rows, seed }) => {
  const random = randomOf(seed)
  const cells = []

  const lay = (x, y) => [x - 1, x, x + 1].forEach((cellX) => {
    cells.push([cellX, y, random() < PEBBLES ? 'q' : 'p'])
  })

  let x = Math.round(fromX)
  let y = Math.round(top)
  const goal = Math.round(toX)

  while (x !== goal && y < rows) {
    lay(x, y)
    x += Math.sign(goal - x) * Math.min(PATH_STEP, Math.abs(goal - x))
    y += 1
  }

  let drift = 0

  for (; y < rows; y += 1) {
    if (random() < DRIFT) drift = Math.max(-1, Math.min(1, drift + (random() < 0.5 ? -1 : 1)))
    lay(goal + drift, y)
  }

  return cells
}

/**
 * Boxes around the path's cells, one per run of rows with the same cells, in screen pixels.
 * @param {[number, number, string][]} cells
 * @param {number} px
 */
export const pathBoxesOf = (cells, px) => {
  const rows = new Map()

  cells.forEach(([x, y]) => {
    const row = rows.get(y) ?? { y, low: x, high: x }

    rows.set(y, { y, low: Math.min(row.low, x), high: Math.max(row.high, x) })
  })

  return [...rows.values()].map(({ y, low, high }) => ({
    x: low * px,
    y: y * px,
    w: (high - low + 1) * px,
    h: px
  }))
}

const overlaps = (a, b, gap) => {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap &&
    a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
}

const AREA_PER_CLUSTER = 30000
const TRIES = 500

// One kind, the heavier ones more often.
const weightedOf = (random, kinds) => {
  const ends = kinds.reduce((list, kind) => [...list, (list.at(-1) ?? 0) + kind.weight], [])
  const roll = random() * ends.at(-1)

  return kinds[ends.findIndex((end) => roll < end)]
}

/**
 * Clusters of scenery placed in the field's free spots, in screen pixels on whole grid pixels.
 * Each is clear of every blocked box (pets, name tags, bubbles, things, the pond, the path) and
 * of the others. The same inputs always give the same clusters.
 * @param {{ width: number, height: number, px: number, seed: number,
 *   blocked: { x: number, y: number, w: number, h: number }[],
 *   kinds: { kind: string, width: number, height: number, weight: number }[],
 *   allowed?: (x: number, width: number) => boolean }} options kinds in grid pixels. allowed:
 *   whether a cluster may stand at that x
 * @returns {{ kind: string, x: number, y: number, w: number, h: number }[]}
 */
export const placeClusters = (options) => {
  const { width, height, px, seed, blocked, kinds, allowed = () => true } = options
  const random = randomOf(seed)
  const limit = Math.max(2, Math.round((width * height) / AREA_PER_CLUSTER))
  const placed = []

  for (let attempt = 0; attempt < TRIES && placed.length < limit; attempt += 1) {
    const kind = weightedOf(random, kinds)
    const w = kind.width * px
    const h = kind.height * px
    const x = Math.round((random() * (width - w)) / px) * px
    const y = Math.round((px * 2 + random() * (height - h - px * 3)) / px) * px
    const box = { kind: kind.kind, x, y, w, h }

    const free = x >= 0 && y >= 0 && x + w <= width && y + h <= height && allowed(x, w)
    const clear = free &&
      !blocked.some((other) => overlaps(box, other, px * 2)) &&
      !placed.some((other) => overlaps(box, other, px * 4))

    if (clear) placed.push(box)
  }

  return placed
}
