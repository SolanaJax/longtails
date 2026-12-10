import { DAY } from '@/app/lib/format'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { BACKING, backingOf } from '@/app/lib/pet/engine/backing'
import { utcDayOf } from '@/app/lib/pet/care'
import { POPULAR_COINS } from '@/app/lib/popular'
import { rngOf } from '@/app/lib/seeded'

// The daily month: the same real month for every player each day, like a daily puzzle. Which
// coin and which 30 days are worked out from the day's number alone, never from today or from
// live data, so every server, the bundled months and a friend's link agree. Pure.

// Day 1 of the daily month.
export const DAILY_FIRST_DAY = '2026-12-01'

export const DAILY_DAYS = 30

// Every month lies inside the 12 months before day 1, so the pick never depends on today.
const WINDOWS_FROM = '2025-12-01'
const WINDOWS_TO = '2026-11-30'

// Shown on the reveal, never before: the screens print the symbol and name only then.
const NAMES = {
  SOL: 'Solana',
  JUP: 'Jupiter',
  JTO: 'Jito',
  PYTH: 'Pyth Network',
  RAY: 'Raydium',
  ORCA: 'Orca',
  BONK: 'Bonk',
  WIF: 'dogwifhat',
  TRUMP: 'Official Trump',
  PENGU: 'Pudgy Penguins',
  FARTCOIN: 'Fartcoin',
  POPCAT: 'Popcat',
  PUMP: 'Pump.fun'
}

// A stablecoin's month is flat and a staking token's is SOL's, so they teach nothing here.
const LEFT_OUT = [BACKING.stablecoin, BACKING.staking]

const isBacked = (coin) => {
  const backing = isStablecoin(coin.mint, coin.coinId)
    ? BACKING.stablecoin
    : backingOf({ coinId: coin.coinId })

  return LEFT_OUT.includes(backing)
}

const isPlayable = (coin) => !isBacked(coin)

/**
 * The coins a daily month can be: the popular coins without stablecoins and staking tokens.
 * Each { symbol, name, mint, coinId }. All of them traded on every day of the 12 months the
 * windows come from (checked when months.json was built, and in daily.test.js).
 */
export const DAILY_COINS = POPULAR_COINS.filter(isPlayable).map((coin) => ({
  symbol: coin.symbol,
  name: NAMES[coin.symbol] ?? coin.symbol,
  mint: coin.mint,
  coinId: coin.coinId
}))

const timeOf = (day) => Date.parse(`${ day }T00:00:00Z`)

export const dayAfterBy = (day, days) => utcDayOf(timeOf(day) + days * DAY)

const daysBetween = (from, to) => Math.round((timeOf(to) - timeOf(from)) / DAY)

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

/**
 * The daily month's number on `day` ('YYYY-MM-DD'): 1 on DAILY_FIRST_DAY, then one more each
 * UTC day. Null for a day before day 1 or not a day.
 * @param {string} day
 */
export const dailyNumberOf = (day) => {
  if (!isDay(day) || Number.isNaN(timeOf(day))) return null

  const number = daysBetween(DAILY_FIRST_DAY, day) + 1

  return number >= 1 ? number : null
}

export const dailyDayOf = (number) => dayAfterBy(DAILY_FIRST_DAY, number - 1)

// The coins go round in turns of one each, shuffled per turn: a coin comes back at most twice
// in any 7 days in a row.
const coinOf = (number) => {
  const turn = Math.floor((number - 1) / DAILY_COINS.length)
  const order = rngOf(['daily', 'coins', turn].join('|')).shuffle(DAILY_COINS)

  return order[(number - 1) % DAILY_COINS.length]
}

const FIRST_STARTS = daysBetween(WINDOWS_FROM, WINDOWS_TO) - DAILY_DAYS + 2

const windowOf = (number) => {
  const start = Math.floor(rngOf(['daily', 'window', number].join('|')).next() * FIRST_STARTS)
  const from = dayAfterBy(WINDOWS_FROM, start)

  return { from, to: dayAfterBy(from, DAILY_DAYS - 1) }
}

/**
 * The month for daily number `number` (1 and up): { number, day, coin: { symbol, name, mint,
 * coinId }, from, to, days }, `days` the 30 'YYYY-MM-DD' days from `from` to `to`. The same for
 * everyone: a hash of the number, never random and never from today.
 * @param {number} number
 */
export const dailyPickOf = (number) => {
  const { from, to } = windowOf(number)
  const days = Array.from({ length: DAILY_DAYS }, (_, index) => dayAfterBy(from, index))

  return { number, day: dailyDayOf(number), coin: coinOf(number), from, to, days }
}

/**
 * The month scaled so day 1 is exactly $1.00: the round plays on these, so the price level does
 * not give the coin away. The reveal prints the real first and last price.
 * @param {number[]} prices
 */
export const indexedOf = (prices) => {
  const first = prices[0]
  if (!(first > 0)) return []

  return prices.map((price, index) => (index === 0 ? 1 : price / first))
}
