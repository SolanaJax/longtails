import { indexedOf } from '@/app/lib/daily/pick'
import { DAY } from '@/app/lib/format'

/**
 * The daily month's points for PlanRun: its prices scaled so day 1 is $1.00 (indexedOf in
 * lib/daily), one a day from its first day. Empty without prices.
 * @param {{ prices: number[], from: string }} answer /api/daily's answer
 * @returns {{ t: number, close: number }[]}
 */
export const dailyPointsOf = (answer) => {
  const start = Date.parse(`${ answer.from }T00:00:00Z`)

  return indexedOf(answer.prices ?? []).map((close, index) => ({ t: start + index * DAY, close }))
}
