import { isGhost } from '@/app/lib/attention'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { formatPrice } from '@/app/lib/format'

// "How it was bought": what a wallet's own buys and sales of a coin looked like, from
// CoinGecko's wallet PnL call. Pure. Only trades on exchanges are in it: a coin that came in by
// transfer is not, and there are no dates. Facts only, no advice and no verdict.

// The answer holds numbers as strings with long decimals, and null where nothing is known.
const numberOf = (value) => {
  if (value === null || value === undefined || value === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

const countOf = (value) => {
  const number = numberOf(value)

  return Number.isInteger(number) && number > 0 ? number : 0
}

const priceOf = (value) => {
  const number = numberOf(value)

  return number > 0 ? number : null
}

const tradeRowOf = (stat) => ({
  mint: stat.address,
  buys: countOf(stat.total_buy_count),
  sells: countOf(stat.total_sell_count),
  averageBuyUsd: priceOf(stat.average_buy_price_usd),
  averageSellUsd: priceOf(stat.average_sell_price_usd)
})

const hasMint = (stat) => typeof stat?.address === 'string' && stat.address.length > 0

/**
 * One row per token the wallet traded, from `GET /onchain/wallets/{address}/pnl`: how many buys
 * and sales, and their average prices in USD (null when not known or not above 0).
 * @returns {{ mint: string, buys: number, sells: number, averageBuyUsd: number|null,
 *   averageSellUsd: number|null }[]}
 */
export const tradeRowsOf = (body) => {
  const stats = body?.data?.attributes?.token_stats

  return Array.isArray(stats)
    ? stats.filter(hasMint).map(tradeRowOf)
    : []
}

// The stamp ties the buys to the app's words for feeding: a buy is a meal.
const STAMP_ROWS = [
  { from: 4, stamp: 'Fed in steps' },
  { from: 2, stamp: 'A few meals' },
  { from: 1, stamp: 'One meal' }
]

export const stampOf = (buys) => STAMP_ROWS.find((row) => buys >= row.from)?.stamp ?? null

const goesOf = (count) => (count === 1 ? 'one go' : `${ count } goes`)

// One buy has a price, not an average.
const buyNameOf = (buys) => (buys === 1 ? 'the buy price' : 'the average buy')

// From twice the average buy the gap reads as a multiple, "2.4 times", not "140% over".
const TIMES_FROM = 2

const timesOf = (ratio) => {
  return ratio < 10
    ? Math.round(ratio * 10) / 10
    : Math.round(ratio)
}

// Under the average buy never reads "100% under" for a price that is still above 0.
const MOST_UNDER = 99

const GAP_ROWS = [
  { isMatch: ({ ratio }) => ratio >= TIMES_FROM, text: ({ ratio }) => `${ timesOf(ratio) } times` },
  { isMatch: ({ percent }) => percent === 0, text: () => 'about the same as' },
  { isMatch: ({ ratio }) => ratio > 1, text: ({ percent }) => `${ percent }% over` },
  { isMatch: () => true, text: ({ percent }) => `${ Math.min(percent, MOST_UNDER) }% under` }
]

/**
 * How the price now sits next to the average buy, in one number: "41% under the average buy",
 * "12% over the average buy", "2.4 times the average buy". With one buy, "the buy price".
 */
export const gapTextOf = (priceUsd, averageBuyUsd, buys = 2) => {
  if (!(priceUsd > 0) || !(averageBuyUsd > 0)) return null

  const ratio = priceUsd / averageBuyUsd
  const percent = Math.round(Math.abs(ratio - 1) * 100)
  const gap = { ratio, percent }

  return `${ GAP_ROWS.find((row) => row.isMatch(gap)).text(gap) } ${ buyNameOf(buys) }`
}

const isStable = (state) => state.isStablecoin === true || isStablecoin(state.address, null)

// Stablecoins, ghosts and coins that likely can't be sold get no section, and neither does a
// coin this wallet never bought on an exchange.
const isLeftOut = ({ state, cantSell }) => isStable(state) || isGhost(state) || Boolean(cantSell)

// ", at $0.65" for one go, ", at $104.57 on average" for more.
const atOf = (priceUsd, count) => {
  if (!priceUsd) return ''

  return count === 1
    ? `, at ${ formatPrice(priceUsd) }`
    : `, at ${ formatPrice(priceUsd) } on average`
}

const boughtLineOf = (who, row) => {
  return `${ who } bought it in ${ goesOf(row.buys) }${ atOf(row.averageBuyUsd, row.buys) }.`
}

const soldLineOf = (who, row) => {
  if (row.sells === 0) return null

  return `${ who } sold in ${ goesOf(row.sells) }${ atOf(row.averageSellUsd, row.sells) }.`
}

const nowLineOf = (priceUsd, row) => {
  const gap = gapTextOf(priceUsd, row.averageBuyUsd, row.buys)

  return gap ? `Price now ${ formatPrice(priceUsd) }, ${ gap }.` : null
}

/**
 * The section's words for one pet, or null when it has none.
 * @param {{ rows: Object[]|null, state: Object, cantSell?: Object|null, priceUsd: number|null,
 *   owner: boolean }} facts `rows` from tradeRowsOf. `owner`: the connected wallet is the one
 *   on screen, so the words say "You", else "This wallet".
 * @returns {{ stamp: string, lines: string[] }|null}
 */
export const boughtViewOf = ({ rows, state, cantSell = null, priceUsd = null, owner = false }) => {
  if (!Array.isArray(rows) || !state || isLeftOut({ state, cantSell })) return null

  const row = rows.find((item) => item.mint === state.address)
  if (!row || row.buys === 0 || !row.averageBuyUsd) return null

  const who = owner ? 'You' : 'This wallet'
  const lines = [
    boughtLineOf(who, row),
    nowLineOf(priceUsd, row),
    soldLineOf(who, row)
  ].filter(Boolean)

  return { stamp: stampOf(row.buys), lines }
}

// Under the lines, once: what the numbers cover.
export const BOUGHT_NOTE = 'Counts buys and sales on exchanges only, not coins sent in.'
