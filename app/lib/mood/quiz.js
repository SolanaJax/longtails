import { canBasket } from '@/app/lib/basket/basket'
import { DAY } from '@/app/lib/format'

// Market mood: CoinGecko's Fear and Greed index, one value a UTC day from 0 (very scared) to 100
// (very bold), and the frog's daily question: over the last year, was a coin cheaper to feed on
// the index's 30 lowest days or its 30 highest? It shows what happened, never what to do. Pure.

export const QUIZ_DAYS = 30

// Fewer days than this and the lowest and highest 30 would overlap: no question.
export const MIN_QUIZ_DAYS = 2 * QUIZ_DAYS

const YEAR_DAYS = 365

export const STRIP_DAYS = 30

// Averages this close are the same answer, so both taps are right.
const TIE_SHARE = 0.0005

const dayOf = (t) => new Date(t).toISOString().slice(0, 10)

const isIndexValue = (value) => Number.isFinite(value) && value >= 0 && value <= 100

const isPrice = (value) => Number.isFinite(value) && value > 0

const isTime = (value) => Number.isFinite(value) && value > 0 && value <= 8.64e15

// Keep missing readings distinct from a real zero (extreme fear).
const readingOf = (value) => {
  if (typeof value === 'string' && value.trim()) return Number(value)

  return typeof value === 'number' ? value : null
}

// One value per UTC day, the last one of the day kept.
const lastPerDay = (rows) => {
  const byDay = new Map(rows.map((row) => [dayOf(row.t), row]))

  return [...byDay.values()].sort((a, b) => a.t - b.t)
}

/**
 * The index's past days from CoinGecko's `fear_and_greed` rows of [timeMs, value, sentiment]:
 * [{ t, value }], one per UTC day, oldest first. Rows that do not read are dropped.
 * @param {Array|null} rows
 */
export const indexDaysOf = (rows) => {
  const asDay = (row) => ({ t: readingOf(row?.[0]), value: readingOf(row?.[1]) })
  const isDay = (row) => isTime(row.t) && isIndexValue(row.value)

  return lastPerDay((Array.isArray(rows) ? rows : []).map(asDay).filter(isDay))
}

/**
 * The index now from GET /global's `fear_and_greed_index`: { value } or null.
 * @param {Object|null} body
 */
export const indexNowOf = (body) => {
  const value = readingOf(body?.data?.fear_and_greed_index?.value)

  return isIndexValue(value) ? { value: Math.round(value) } : null
}

/**
 * The strip under the frog: the last 30 days, oldest first.
 * @param {{ t: number, value: number }[]} days
 */
export const stripOf = (days) => days.slice(-STRIP_DAYS)

const hasPrice = (point) => isTime(point?.t) && isPrice(point.close)

const pricesByDayOf = (prices) => {
  const daily = lastPerDay(prices.filter(hasPrice))

  return new Map(daily.map((point) => [dayOf(point.t), point.close]))
}

// The days with both an index value and a price, within the last year of index days.
const joinedOf = ({ index, prices }) => {
  const priceByDay = pricesByDayOf(prices)
  const withPrice = (day) => priceByDay.has(dayOf(day.t))
  const lastYear = index.slice(-YEAR_DAYS)

  return lastYear.filter(withPrice).map((day) => ({
    day: dayOf(day.t),
    value: day.value,
    price: priceByDay.get(dayOf(day.t))
  }))
}

// $1 a day: the dollars spent over the coins they bought.
const paidOf = (days) => days.length / days.reduce((sum, day) => sum + 1 / day.price, 0)

// Lowest index first; equal values by date, older first, so the pick never changes.
const byIndex = (a, b) => a.value - b.value || a.day.localeCompare(b.day)

const answerOf = (low, high) => {
  if (Math.abs(low - high) <= TIE_SHARE * Math.max(low, high)) return 'tie'

  return low < high ? 'low' : 'high'
}

/**
 * The frog's question for one coin: { from, to, days, low, high, plan, answer }, or null with
 * fewer than 60 days that have both an index value and a price. `low`, `high` and `plan` hold
 * `paid`, the average price $1 meals paid on the index's 30 lowest days, its 30 highest and on
 * every day. `answer` is 'low', 'high' or 'tie'.
 * @param {{ index: { t: number, value: number }[], prices: { t: number, close: number }[] }} input
 */
export const frogQuizOf = ({ index, prices }) => {
  const days = joinedOf({ index: index ?? [], prices: prices ?? [] })
  if (days.length < MIN_QUIZ_DAYS) return null

  const sorted = [...days].sort(byIndex)
  const low = paidOf(sorted.slice(0, QUIZ_DAYS))
  const high = paidOf(sorted.slice(-QUIZ_DAYS))

  return {
    from: days[0].day,
    to: days.at(-1).day,
    days: days.length,
    low: { paid: low },
    high: { paid: high },
    plan: { paid: paidOf(days) },
    answer: answerOf(low, high)
  }
}

/**
 * Whether a tap ('low' or 'high') is right. On a tie both are.
 * @param {string} answer
 * @param {string} pick
 */
export const isRightPick = (answer, pick) => answer === 'tie' || answer === pick

export const FALLBACK_COIN = { coinId: 'solana', symbol: 'SOL' }

const hasCoinId = (pet) => typeof pet.card?.coinId === 'string' && pet.card.coinId.length > 0

const byAddress = (a, b) => a.state.address.localeCompare(b.state.address)

/**
 * Today's coin for the question: the wallet's pets that eat and have a CoinGecko coin id take
 * turns by UTC day, SOL when there are none. { coinId, symbol }.
 * @param {{ state: Object, card: Object }[]} pets
 * @param {number} now
 */
export const quizCoinOf = (pets, now) => {
  const isChoice = (pet) => canBasket(pet.state) && hasCoinId(pet)
  const choices = (pets ?? []).filter(isChoice).sort(byAddress)
  if (choices.length === 0 || !Number.isFinite(now)) return FALLBACK_COIN

  const pet = choices[Math.floor(now / DAY) % choices.length]

  return { coinId: pet.card.coinId, symbol: pet.state.symbol }
}
