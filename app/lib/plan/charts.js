import { windowOf } from '@/app/lib/plan/round'
import { randomOf } from '@/app/lib/run/charts'

// Made-up day closes: the lab's sample months, the fairness tests' random months and a chart for
// pets in the sample habitat. Seeded, so the same seed is always the same chart.

const DAY_MS = 24 * 60 * 60 * 1000

// The same last day for every made-up chart.
export const SAMPLE_LAST_DAY = Date.UTC(2026, 11, 4, 0, 0, 0)

const SAMPLE_LENGTH = 90

const timesOf = (length) => Array.from({ length }, (_, index) => {
  return SAMPLE_LAST_DAY - (length - 1 - index) * DAY_MS
})

// A price path: a drift a day, noise a day and now and then a shock day. `driftAt` gives a
// day's drift when it changes along the path.
const pathOf = (path) => {
  const { random, start, drift, noise, shocks = 0, shockSize = 0, length } = path
  const { driftAt = () => drift } = path
  let price = start

  return timesOf(length).map((t, index) => {
    if (index > 0) {
      const wobble = (random() - 0.5) * 2 * noise
      const shock = random() < shocks ? (random() - 0.5) * 2 * shockSize : 0

      price = Math.max(price * (1 + driftAt(index) + wobble + shock), start * 0.01)
    }

    return { t, close: price }
  })
}

/**
 * The lab's sample months, 90 days each, by key.
 */
export const SAMPLE_MONTHS = {
  climb: {
    label: 'Steady climb',
    points: () => pathOf({
      random: randomOf(11),
      start: 120,
      drift: 0.008,
      noise: 0.03,
      length: SAMPLE_LENGTH
    })
  },
  dump: {
    label: 'Dump',
    points: () => pathOf({
      random: randomOf(12),
      start: 0.004,
      drift: -0.018,
      noise: 0.05,
      shocks: 0.06,
      shockSize: 0.2,
      length: SAMPLE_LENGTH
    })
  },
  wild: {
    label: 'Wild memecoin',
    points: () => pathOf({
      random: randomOf(13),
      start: 0.8,
      drift: 0.002,
      noise: 0.11,
      shocks: 0.08,
      shockSize: 0.35,
      length: SAMPLE_LENGTH
    })
  },
  sideways: {
    label: 'Sideways',
    points: () => pathOf({
      random: randomOf(14),
      start: 2.4,
      drift: 0,
      noise: 0.035,
      length: SAMPLE_LENGTH
    })
  },
  calm: {
    label: 'Calm stablecoin',
    points: () => pathOf({
      random: randomOf(15),
      start: 1,
      drift: 0,
      noise: 0.0004,
      length: SAMPLE_LENGTH
    })
  }
}

const between = (random, low, high) => low + random() * (high - low)

/**
 * A random month like a real coin's: a drift from -2% to +2% a day, daily swings from 1.5% to
 * 9%, and sometimes a shock day.
 * @param {number} seed
 * @param {number} [length] Days
 * @returns {{ t: number, close: number }[]}
 */
export const randomMonth = (seed, length = 30) => {
  const random = randomOf(seed)

  return pathOf({
    random,
    start: between(random, 0.001, 200),
    drift: between(random, -0.02, 0.02),
    noise: between(random, 0.015, 0.09),
    shocks: between(random, 0, 0.08),
    shockSize: between(random, 0.05, 0.3),
    length
  })
}

// Far apart seeds, so each round's made-up days share nothing with the last.
const ROUND_SEED_STEP = 7919

// The sample's 90 days are three legs of 30 in a seeded order: one that drifts up, one down and
// one level, so a round can play a month of each shape (windowOf in lib/plan/round).
const LEG_DAYS = 30
const LEG_DRIFTS = [[0.006, 0.02], [-0.02, -0.006], [-0.002, 0.002]]

const shuffledOf = (random, items) => {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

const legsMonth = (seed) => {
  const random = randomOf(seed)
  const legs = shuffledOf(random, LEG_DRIFTS).map(([low, high]) => between(random, low, high))
  const legAt = (index) => legs[Math.min(legs.length - 1, Math.floor(index / LEG_DAYS))]

  return pathOf({
    random,
    start: between(random, 0.001, 200),
    driftAt: legAt,
    noise: between(random, 0.015, 0.09),
    shocks: between(random, 0, 0.08),
    shockSize: between(random, 0.05, 0.3),
    length: SAMPLE_LENGTH
  })
}

/**
 * A made-up month for a pet in the sample habitat: 30 days, picked as a real chart's would be
 * (windowOf in lib/plan/round) from 90 made-up days with a rise, a fall and a level stretch, and
 * scaled so its last day is the pet's price today. So the numbers look like the pet's coin and
 * the month ends where the pet is, though the days are made up. Seeded by the pet and the
 * rounds played so far, so each round is a month not seen before. Empty for a pet with no price
 * (null), as there is nothing to end the month at.
 * @param {{ seed?: number, priceUsd?: number|null }} pet
 * @param {number} [round] Rounds played so far
 * @param {number} [now] Milliseconds, for the UTC day, as windowOf takes it
 */
export const sampleMonthOf = ({ seed = 1, priceUsd = 1 }, round = 0, now = Date.now()) => {
  if (!(priceUsd > 0)) return []

  const month = windowOf(legsMonth(seed + round * ROUND_SEED_STEP), now, round)
  const scale = priceUsd / month.at(-1).close

  return month.map((point) => ({ t: point.t, close: point.close * scale }))
}
