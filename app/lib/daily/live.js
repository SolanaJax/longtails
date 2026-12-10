import { planOf } from '@/app/lib/coingecko/config'
import { fetchCoinPriceChart } from '@/app/lib/coingecko/endpoints'
import { coinPricePointsOf } from '@/app/lib/coingecko/parse'
import { PRIORITY } from '@/app/lib/coingecko/queue'
import { bundledDailyOf, dailyAnswerOf } from '@/app/lib/daily/bundled'
import { DAILY_DAYS, dailyPickOf } from '@/app/lib/daily/pick'
import { DAY } from '@/app/lib/format'
import { utcDayOf } from '@/app/lib/pet/care'

// The daily month from Coingecko, server only: the coin's daily prices (coins/{id}/market_chart
// with interval 'daily', the call the pets' dailyPrices come from) reaching back to the month,
// then the 30 days of it. A past month never changes, so each answer is kept for good.

const CALL = { priority: PRIORITY.detail }

// The keyless plan has no coin charts.
const PLANS_WITH_CHARTS = ['demo', 'pro']

const answers = new Map()

const daysBack = (from, now) => Math.ceil((now - Date.parse(`${ from }T00:00:00Z`)) / DAY) + 1

// Coingecko's daily point for a day is at 00:00 UTC. The first point of each day wins.
const pricesByDayOf = (points) => {
  const byDay = new Map()

  for (const point of points) {
    const day = utcDayOf(point.t)
    if (!byDay.has(day)) byDay.set(day, point.close)
  }

  return byDay
}

const isPrice = (value) => Number.isFinite(value) && value > 0

/**
 * The live answer for daily number `number`, or null when the plan has no coin charts, the call
 * failed, or a day of the month is missing (a coin is never picked for a month it did not trade
 * in whole).
 * @param {number} number
 * @param {number} [now]
 */
export const liveDailyOf = async (number, now = Date.now()) => {
  if (!PLANS_WITH_CHARTS.includes(planOf())) return null

  const pick = dailyPickOf(number)
  const query = { days: daysBack(pick.from, now), interval: 'daily' }

  try {
    const response = await fetchCoinPriceChart(pick.coin.coinId, query, CALL)
    const byDay = pricesByDayOf(coinPricePointsOf(response.body))
    const prices = pick.days.map((day) => byDay.get(day) ?? null)
    const whole = prices.length === DAILY_DAYS && prices.every(isPrice)

    return whole ? dailyAnswerOf(pick, prices, 'live') : null
  } catch {
    return null
  }
}

/**
 * The daily month for `number`: live from Coingecko when the plan has coin charts, else (or
 * when that fails) the bundled one. Null when neither has it.
 * @param {number} number
 */
export const dailyMonthOf = async (number) => {
  if (answers.has(number)) return answers.get(number)

  const live = await liveDailyOf(number)
  if (live) answers.set(number, live)

  return live ?? bundledDailyOf(number)
}

// For tests.
export const resetDaily = () => answers.clear()
