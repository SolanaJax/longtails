import { priceBesideOf } from '@/app/lib/plan/price'
import { datesWordsOf } from '@/app/lib/plan/words'

// The daily month, the parts the browser may use. The live loader is in live.js (server only);
// GET /api/daily serves it.

export { BUNDLED_NUMBERS, bundledDailyOf } from '@/app/lib/daily/bundled'
export {
  DAILY_COINS,
  DAILY_DAYS,
  DAILY_FIRST_DAY,
  dailyDayOf,
  dailyNumberOf,
  dailyPickOf,
  indexedOf
} from '@/app/lib/daily/pick'

// Said on every reveal: a month that is over says nothing about the next one.
export const DAILY_REVEAL_LINE = 'A past month says nothing about the next one.'

/**
 * What the reveal says once the round is over: { title, dates, line, honest }. "This was BONK",
 * "3 Nov to 2 Dec 2025", "Bonk (BONK), 3 Nov to 2 Dec 2025: from $0.00002 to $0.00003." with the
 * real first and last price, printed with the same digits (plan/price.js priceBesideOf), and
 * DAILY_REVEAL_LINE.
 * @param {{ coin: { symbol: string, name: string }, from: string, to: string,
 *   prices: number[] }} answer The /api/daily answer
 */
export const dailyRevealOf = (answer) => {
  const { coin, prices } = answer
  const dates = datesWordsOf({ from: answer.from, to: answer.to })
  const ends = [prices[0], prices.at(-1)]

  // Both with the same digits, so two tiny prices never print the same.
  const [first, last] = ends.map((price) => priceBesideOf(price, ends))

  return {
    title: `This was ${ coin.symbol }`,
    dates,
    line: `${ coin.name } (${ coin.symbol }), ${ dates }: from ${ first } to ${ last }.`,
    honest: DAILY_REVEAL_LINE
  }
}
