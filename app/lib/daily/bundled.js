import MONTHS from '@/app/lib/daily/months.json'
import { DAILY_DAYS, dailyPickOf } from '@/app/lib/daily/pick'

// The daily months bundled with the app, built from the live answers (with the same code
// the route runs): the daily works with no key, offline and in the sample,
// and gives the same month as the live one.

const isPrice = (value) => Number.isFinite(value) && value > 0

const isFullMonth = (prices) => {
  return Array.isArray(prices) && prices.length === DAILY_DAYS && prices.every(isPrice)
}

/**
 * The answer for daily number `number` as /api/daily sends it: { number, day, prices, coin:
 * { symbol, name, mint }, from, to, source }. `prices` are the coin's 30 daily prices in USD,
 * from `from` to `to`.
 * @param {ReturnType<typeof dailyPickOf>} pick
 * @param {number[]} prices
 * @param {'live'|'bundled'} source
 */
export const dailyAnswerOf = (pick, prices, source) => {
  const { symbol, name, mint } = pick.coin

  return {
    number: pick.number,
    day: pick.day,
    prices,
    coin: { symbol, name, mint },
    from: pick.from,
    to: pick.to,
    source
  }
}

// The numbers months.json holds, 1 and up.
export const BUNDLED_NUMBERS = Object.keys(MONTHS).map(Number).sort((a, b) => a - b)

/**
 * The bundled answer for daily number `number`, or null when months.json does not hold it.
 * @param {number} number
 */
export const bundledDailyOf = (number) => {
  const prices = MONTHS[number]?.prices
  if (!isFullMonth(prices)) return null

  return dailyAnswerOf(dailyPickOf(number), prices, 'bundled')
}
