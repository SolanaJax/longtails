// Made-up 24 hour charts: the lab's samples and the fairness tests' random days. Seeded, so a
// failing day can be played again.

const HOUR = 60 * 60 * 1000
const CANDLE = 15 * 60 * 1000
const CANDLES = 96

// The same end time for every sample, so the hour signs read the same.
export const SAMPLE_END = Date.UTC(2026, 11, 4, 12, 0, 0)

/**
 * A small seeded random number generator (mulberry32). Returns numbers from 0 to 1.
 * @param {number} seed
 */
export const randomOf = (seed) => {
  let value = seed >>> 0

  return () => {
    value = (value + 0x6d2b79f5) >>> 0

    let mixed = Math.imul(value ^ (value >>> 15), 1 | value)

    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const timesOf = (count = CANDLES) => Array.from({ length: count }, (_, index) => {
  return SAMPLE_END - (count - 1 - index) * (24 * HOUR / (count - 1))
})

// A price path from a start price, with a drift over the day and some noise per candle.
const walkOf = ({ random, start, drift, noise, shocks = 0, shockSize = 0 }) => {
  let price = start

  return timesOf().map((t, index) => {
    if (index > 0) {
      const wobble = (random() - 0.5) * 2 * noise
      const shock = random() < shocks ? (random() - 0.5) * 2 * shockSize : 0

      price = Math.max(price * (1 + drift / CANDLES + wobble + shock), start * 0.02)
    }

    return { t, close: price }
  })
}

// Two dumps on the "Down 54%" day, the way a big fall usually comes: all at once.
const DUMPS = [{ from: 30, keep: 0.7 }, { from: 62, keep: 0.78 }]

const crashOf = (index) => DUMPS.reduce((share, dump) => {
  return index >= dump.from ? share * dump.keep : share
}, 1)

/**
 * The lab's sample days, by key.
 */
export const SAMPLE_DAYS = {
  calm: {
    label: 'Calm stablecoin',
    points: () => walkOf({ random: randomOf(1), start: 1, drift: 0.0002, noise: 0.0002 })
  },
  climb: {
    label: 'Steady climb',
    points: () => walkOf({ random: randomOf(2), start: 140, drift: 0.12, noise: 0.004 })
  },
  dump: {
    label: 'Dump',
    points: () => timesOf().map((t, index) => {
      const random = randomOf(3 + index)
      const crash = index > 40 ? 0.62 : 1
      const slide = 1 - Math.max(0, index - 44) * 0.002

      return { t, close: 0.8 * crash * slide * (1 + (random() - 0.5) * 0.03) }
    })
  },
  stroll: {
    label: 'A 1% day',
    points: () => walkOf({ random: randomOf(372), start: 85, drift: 0.01, noise: 0.0012 })
  },
  crash: {
    label: 'Down 54%',
    points: () => walkOf({ random: randomOf(207), start: 0.05, drift: -0.15, noise: 0.006 })
      .map(({ t, close }, index) => ({ t, close: close * crashOf(index) }))
  },
  moon: {
    label: 'Up 62%',
    points: () => walkOf({
      random: randomOf(314),
      start: 2.4,
      drift: 0.5,
      noise: 0.008,
      shocks: 0.05,
      shockSize: 0.06
    })
  },
  wild: {
    label: 'Wild',
    points: () => walkOf({
      random: randomOf(4),
      start: 0.0012,
      drift: 0.25,
      noise: 0.03,
      shocks: 0.06,
      shockSize: 0.18
    })
  }
}

const KINDS = [
  { kind: 'calm', make: (random) => ({ start: 1, drift: 0, noise: 0.0004 * random() }) },
  {
    kind: 'trending',
    make: (random) => ({
      start: 10,
      drift: (random() - 0.5) * 0.8,
      noise: 0.002 + random() * 0.006
    })
  },
  {
    kind: 'wild',
    make: (random) => ({
      start: 0.001,
      drift: (random() - 0.5) * 1.2,
      noise: 0.01 + random() * 0.04,
      shocks: random() * 0.1,
      shockSize: 0.1 + random() * 0.3
    })
  }
]

// Takes a few runs of candles out, like a pool with no trades for a while.
const withGaps = (points, random) => {
  const holes = 1 + Math.floor(random() * 4)
  let kept = points

  for (let hole = 0; hole < holes; hole += 1) {
    const from = Math.floor(random() * kept.length)
    const length = 3 + Math.floor(random() * 20)

    const outsideHole = (_, index) => index < from || index >= from + length

    kept = kept.filter(outsideHole)
  }

  return kept.length >= 2 ? kept : points.slice(0, 2)
}

const fewOf = (points, random, count) => {
  const picked = new Set([0, points.length - 1])

  while (picked.size < count) picked.add(Math.floor(random() * points.length))

  return [...picked].sort((a, b) => a - b).map((index) => points[index])
}

const SHAPES = [
  { shape: 'full', make: (points) => points },
  { shape: 'gaps', make: withGaps },
  { shape: 'five', make: (points, random) => fewOf(points, random, 5) }
]

/**
 * A random day: calm, trending or wild, with full data, gaps in it, or only 5 points.
 * @param {number} seed
 * @returns {{ seed: number, kind: string, shape: string, points: { t: number, close: number }[] }}
 */
export const randomDay = (seed) => {
  const random = randomOf(seed)
  const { kind, make } = KINDS[seed % KINDS.length]
  const { shape, make: shapeOf } = SHAPES[Math.floor(seed / KINDS.length) % SHAPES.length]
  const points = walkOf({ random, ...make(random) })

  return { seed, kind, shape, points: shapeOf(points, random) }
}
