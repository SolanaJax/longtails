import { formatUsd, plural } from '@/app/lib/format'

// What a basket would be worth today had it been fed on its schedule for the last 30 days, from
// each pet's real daily closes. Before fees. Past prices only: it says nothing about the next
// month and never says which way prices go. Pure.

export const BACKTEST_DAYS = 30

const MEAL_DAYS = {
  day: [...Array(BACKTEST_DAYS).keys()],
  week: [0, 7, 14, 21, 28]
}

const isPrice = (value) => Number.isFinite(value) && value > 0

const closesOf = (points) => (points ?? []).map((point) => point?.close)

// The last 30 daily closes, when every one of them is a price.
const lastMonthOf = (points) => {
  const closes = closesOf(points).slice(-BACKTEST_DAYS)

  return closes.length === BACKTEST_DAYS && closes.every(isPrice) ? closes : null
}

/**
 * The basket fed on `every` over the last 30 days: { inUsd, worthUsd, used, leftOut, meals },
 * or null when no pet has 30 days of prices. Each meal splits `amountUsd` evenly over the pets
 * that have prices, buys at that day's close, and the coins are valued at the last close.
 * @param {{ series: { mint: string, points: { t: number, close: number }[]|null }[],
 *   amountUsd: number, every: 'day'|'week' }} input
 */
export const backtestOf = ({ series, amountUsd, every }) => {
  const months = (series ?? []).map((one) => lastMonthOf(one.points))
  const priced = months.filter(Boolean)
  if (priced.length === 0 || !(amountUsd > 0)) return null

  const days = MEAL_DAYS[every] ?? MEAL_DAYS.day
  const share = amountUsd / priced.length

  const worthOf = (closes) => {
    const coins = days.reduce((sum, day) => sum + share / closes[day], 0)

    return coins * closes.at(-1)
  }

  const worthUsd = priced.reduce((sum, closes) => sum + worthOf(closes), 0)

  return {
    inUsd: amountUsd * days.length,
    worthUsd,
    used: priced.length,
    leftOut: months.length - priced.length,
    meals: days.length
  }
}

const SCHEDULE_WORDS = { day: 'every day', week: 'every week' }

/**
 * "Fed every day for 30 days: $300 in, worth $287 now." Null with no backtest.
 * @param {Object|null} test backtestOf's answer
 * @param {'day'|'week'} every
 */
export const backtestLineOf = (test, every) => {
  if (!test) return null

  const when = SCHEDULE_WORDS[every] ?? SCHEDULE_WORDS.day

  return `Fed ${ when } for ${ BACKTEST_DAYS } days: ${ formatUsd(test.inUsd) } in, ` +
    `worth ${ formatUsd(test.worthUsd) } now.`
}

/**
 * "1 pet left out, too few days of prices." Null when every pet was in.
 * @param {Object|null} test
 */
export const leftOutLineOf = (test) => {
  if (!test || test.leftOut === 0) return null

  return `${ plural(test.leftOut, 'pet') } left out, too few days of prices.`
}
