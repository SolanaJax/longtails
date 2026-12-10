import { PLAN, averageOf } from '@/app/lib/plan/round'
import { int, list, record } from '@/app/lib/share/fields'

// A round's buys in a code: the days fed and the dollars fed on each, as PlanRun gives them
// (`spend`, `rival.buys`): [{ day, usd }], day 0 to 29, the 10 dollars in all. The last day
// carries the dollars left over. So a friend sees the sender's buys and the price they paid
// can be worked out again from the days, never taken on trust.

const ONE_BUY = record([['day', int(0, PLAN.DAYS - 1)], ['usd', int(1, PLAN.MEALS)]])

const LIST = list(ONE_BUY, PLAN.DAYS)

const totalOf = (buys) => buys.reduce((sum, buy) => sum + buy.usd, 0)

const isAfterLast = (buy, index, buys) => index === 0 || buy.day > buys[index - 1].day

const isInOrder = (buys) => buys.every(isAfterLast)

export const BUYS = {
  ...LIST,
  isValue: (value) => {
    return LIST.isValue(value) && totalOf(value) === PLAN.MEALS && isInOrder(value)
  }
}

const byDay = (a, b) => a.day - b.day

/**
 * The buys as a code keeps them: whole dollars, one row a day in day order, no empty days.
 * Null when they are not a whole round's 10 dollars.
 * @param {{ day: number, usd: number }[]|null|undefined} spend PlanRun's `spend`
 * @returns {{ day: number, usd: number }[]|null}
 */
export const buysOf = (spend) => {
  if (!Array.isArray(spend)) return null

  const perDay = new Map()

  spend.forEach(({ day, usd }) => perDay.set(day, (perDay.get(day) ?? 0) + Math.round(usd)))

  const buys = [...perDay].map(([day, usd]) => ({ day, usd })).filter((buy) => buy.usd > 0)
  const ordered = buys.sort(byDay)

  return BUYS.isValue(ordered) ? ordered : null
}

/**
 * The day of each dollar fed, as plan/round.js counts buys: [2, 2, 5, ...].
 * @param {{ day: number, usd: number }[]} buys
 */
export const mealDaysOf = (buys) => buys.flatMap(({ day, usd }) => Array(usd).fill(day))

/**
 * The price a coin the buys paid on these days (plan/round.js averageOf).
 * @param {{ close: number }[]} days
 * @param {{ day: number, usd: number }[]} buys
 */
export const paidOfBuys = (days, buys) => averageOf(days, mealDaysOf(buys))

/**
 * Which of the days had a buy, true or false, for the row of squares.
 * @param {{ day: number }[]} buys
 * @param {number} [count]
 */
export const boughtDaysOf = (buys, count = PLAN.DAYS) => {
  const bought = new Set(buys.map((buy) => buy.day))

  return Array.from({ length: count }, (_, day) => bought.has(day))
}
