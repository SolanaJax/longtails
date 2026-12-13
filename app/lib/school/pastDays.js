import { DAY, HOUR, formatLocalDay } from '@/app/lib/format'

// A coin's own past days, from its daily prices: `pet.dailyPrices`, [{ t, close }] oldest
// first, the last 30 days as Coingecko's coins/{id}/market_chart (interval daily) gives them, one
// price at 00:00 UTC each day. A day is two prices a day apart: the last price is the one now,
// part way into today, so it never makes a day of its own.

// Coingecko's daily prices sit on 00:00 UTC, so a day is 24 hours, give or take a little.
const DAY_SLACK = 2 * HOUR

const isPriced = (point) => {
  return Number.isFinite(point?.t) && Number.isFinite(point?.close) && point.close > 0
}

const isWholeDay = ([start, end]) => Math.abs(end.t - start.t - DAY) <= DAY_SLACK

const utcDayOf = (ms) => new Date(ms).toISOString().slice(0, 10)

const pastDayOf = ([start, end]) => ({
  day: utcDayOf(start.t),
  t: start.t,
  from: start.close,
  to: end.close,
  change: (end.close / start.close - 1) * 100
})

const dayStartOf = (ms) => Math.floor(ms / DAY) * DAY

// The UTC day a pair starts in is over at its last price. From 22:00 UTC on, today's start and
// the price now are a day apart within the slack, but today is not finished.
const isFinished = ([start, end]) => end.t >= dayStartOf(start.t) + DAY

const daysOf = (prices) => {
  const points = prices.filter(isPriced).toSorted((a, b) => a.t - b.t)
  const pairs = points.slice(1).map((end, index) => [points[index], end]).filter(isWholeDay)
  const all = pairs.map(pastDayOf)
  const finished = all.filter((past, index) => isFinished(pairs[index]))

  return { all, finished }
}

const NO_DAYS = { all: [], finished: [] }

// The lessons ask for the same pet's days many times while they build a round.
const KNOWN_DAYS = new WeakMap()

const knownDaysOf = (pet) => {
  const prices = pet.dailyPrices
  if (!Array.isArray(prices)) return NO_DAYS
  if (!KNOWN_DAYS.has(prices)) KNOWN_DAYS.set(prices, daysOf(prices))

  return KNOWN_DAYS.get(prices)
}

/**
 * Every whole past day in a pet's daily prices, oldest first: { day, t, from, to, change }, the
 * day 'YYYY-MM-DD' (UTC), its first and last price and its move in percent.
 * @param {Object} pet A PetState with `dailyPrices`
 */
export const pastDaysOf = (pet) => knownDaysOf(pet).all

/**
 * The same days (the very same objects), without a today that is not over yet: what a chart of
 * whole days draws.
 * @param {Object} pet A PetState with `dailyPrices`
 */
export const finishedDaysOf = (pet) => knownDaysOf(pet).finished

// The day with the biggest fall, or null when no day fell.
export const worstDayOf = (pet) => {
  const falls = pastDaysOf(pet).filter((past) => past.change < 0)

  return falls.toSorted((a, b) => a.change - b.change)[0] ?? null
}

// The day with the biggest rise, or null when no day rose.
export const bestDayOf = (pet) => {
  const rises = pastDaysOf(pet).filter((past) => past.change > 0)

  return rises.toSorted((a, b) => b.change - a.change)[0] ?? null
}

// The whole day right after `past`, or null when that day is not over yet.
export const dayAfterOf = (pet, past) => {
  const isNext = (other) => Math.abs(other.t - past.t - DAY) <= DAY_SLACK

  return pastDaysOf(pet).find(isNext) ?? null
}

// The day as a person reads it, "Dec 4": the UTC day, the way the prices count it.
export const dateOf = (past) => formatLocalDay(past.t, 'UTC')
