import {
  formatCents,
  formatChange,
  formatCount,
  formatPrice,
  formatPriceFull,
  roundSignificant
} from '@/app/lib/format'

// The meal plan's lines. Each is true whatever the market did: none says the plan is winning or
// what it would have made. Moved here from the practice plan, which the meal plan replaced.

// From this many meals the plan looks back over its prices.
export const LOOK_BACK_FROM = 7

// Coins to 4 significant digits at least, as the average price prints: "302 coins" for 301.89
// made $20 at $0.06625 look like $19.95 at $0.06605, where the meal is worth $19.94
// (a tester). From 1,000 on, whole coins.
const mealCoinsOf = (coins) => {
  return coins >= 1000
    ? formatCount(coins)
    : String(roundSignificant(coins, 4))
}

const coinsText = (coins) => `${ mealCoinsOf(coins) } ${ coins === 1 ? 'coin' : 'coins' }`

/**
 * The meal plan's one money format: whole dollars as "$27", anything else in cents, "$31.32".
 * @param {number} usd
 */
export const mealUsdText = (usd) => (Number.isInteger(usd) ? `$${ usd }` : formatCents(usd))

const moneyText = mealUsdText

// The number a person reads in a printed amount: "$1,235" is 1235.
const readNumber = (text) => Number(text.replace(/[$,]/g, ''))

/**
 * What `coins` are worth at `priceUsd`, worked out from the two numbers as they print: "3,062
 * coins" at "$0.003428" is $10.50, where the unrounded numbers give $10.49. So a worth shown
 * next to its parts is always their product. Null without both.
 * @param {number} coins
 * @param {number} priceUsd
 */
export const shownWorthOf = (coins, priceUsd) => {
  if (!Number.isFinite(coins) || !Number.isFinite(priceUsd)) return null

  return readNumber(mealCoinsOf(coins)) * readNumber(formatPriceFull(priceUsd))
}

// "$6 bought 41.2 coins. Average price: $0.146." With "Pretend: " in front for a pretend plan.
const spentLine = ({ spent, coins, average, pretend }) => {
  const bought = `${ moneyText(spent) } bought ${ coinsText(coins) }.`
  const line = `${ bought } Average price: ${ formatPrice(average) }.`

  return pretend ? `Pretend: ${ line }` : line
}

// "Plain average of the 6 prices: $0.149. Cheap days bought more coins." Only true when every
// meal spent the same dollars, so only said then.
const plainLine = ({ buys, plainAverage }) => {
  const plain = `Plain average of the ${ buys.length } prices: ${ formatPrice(plainAverage) }.`

  return `${ plain } Cheap days bought more coins.`
}

// "Pretend meals pay what a real buy would: the 0.3% pool fee, and a bit more in small pools.
// So each one buys a little above the price at that moment." Why a pretend average sits over
// the prices shown (pretendBuyOf).
const pretendCostLine = ({ feeRate }) => {
  const fee = `${ Number((feeRate * 100).toFixed(2)) }%`

  return `Pretend meals pay what a real buy would: the ${ fee } pool fee, and a bit more in ` +
    'small pools. So each one buys a little above the price at that moment.'
}

// "Paused: MRKT stopped trading, so there is nothing to buy, and the coins it ate can't be sold."
// Before its first meal there are no coins to talk about: "Paused: MRKT stopped trading, so
// there is nothing to buy." A pet that can't eat brings its own reason: "Paused: SOL is never
// bought here."
const pausedLine = ({ symbol, pausedReason, meals }) => {
  if (pausedReason) return pausedReason

  const stopped = `Paused: ${ symbol } stopped trading, so there is nothing to buy`

  return meals > 0 ? `${ stopped }, and the coins it ate can't be sold.` : `${ stopped }.`
}

// "Worth $10.21 now (+2.1%)."
const worthLine = ({ worthNow, changePercent }) => {
  const change = changePercent === null ? '' : ` (${ formatChange(changePercent) })`

  return `Worth ${ moneyText(worthNow) } now${ change }.`
}

const isOnePrice = (buys) => buys.every((buy) => buy.price === buys[0].price)

const showsPlain = ({ buys, meals, sameAmounts }) => {
  return sameAmounts && buys.length > 1 && buys.length === meals && !isOnePrice(buys)
}

const isWorthShown = ({ meals, worthNow, paused }) => meals > 0 && worthNow !== null && !paused

const LINE_ROWS = [
  { isMatch: ({ meals }) => meals > 0, line: spentLine },
  { isMatch: ({ meals, pretend }) => meals > 0 && pretend, line: pretendCostLine },
  { isMatch: showsPlain, line: plainLine },
  { isMatch: isWorthShown, line: worthLine },
  { isMatch: ({ paused }) => paused, line: pausedLine }
]

/**
 * What the plan's meals add up to, in order: what was spent and bought, for a pretend plan why
 * it paid a bit over the price, the plain average when it says something, what it is worth
 * now. A paused plan (its pet is a ghost, or can't eat) says so instead of what it is worth.
 * Empty before the first meal, unless paused.
 * @param {Object} bought mealBuysOf, with `meals`, `pretend`, `sameAmounts`, `feeRate`,
 *   `paused`, `pausedReason` (null for a ghost) and `symbol`
 */
export const mealLinesOf = (bought) => {
  return LINE_ROWS.filter((row) => row.isMatch(bought)).map((row) => row.line(bought))
}

const rangeOf = (prices) => {
  const [low, high] = [formatPrice(Math.min(...prices)), formatPrice(Math.max(...prices))]

  return low === high ? `every price was ${ low }.` : `prices ran from ${ low } to ${ high }.`
}

// "9 meals in: prices ran from $0.5843 to $0.7425." Over the same meals as the spent line.
const lookBackLine = (entries) => {
  return `${ entries.length } meals in: ${ rangeOf(entries.map((entry) => entry.priceUsd)) }`
}

/**
 * The look back, from LOOK_BACK_FROM meals on: the price range over every meal so far, the same
 * meals the spent line adds up, as [{ meals, line }]. Empty before that, and when the first
 * meals left the log.
 * @param {{ entries: Object[], meals: number }} settings `entries` the fed log entries, oldest
 *   first, `meals` every meal fed
 */
export const mealLookBacksOf = ({ entries, meals }) => {
  if (meals !== entries.length || meals < LOOK_BACK_FROM) return []

  return [{ meals, line: lookBackLine(entries) }]
}
