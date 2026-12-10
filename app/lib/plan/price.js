import {
  formatCents,
  formatPrice,
  formatPriceFull,
  longZerosOf,
  shortZerosOf
} from '@/app/lib/format'

// How a price is printed on the plan's cards and the walk's question: one helper, so every
// price on a screen has the same decimals and a tiny price can be read.

const decimalsIn = (printed) => printed.split('.')[1]?.length ?? 0

// formatPriceFull keeps 4 significant digits down to a millionth of a dollar and 2 under it. A
// plan card keeps 4 for every price, so the percents it works out from its printed prices are as
// close for a tiny coin as for any other: $0.0₉7712 against $0.0₉7602 is 1.4%, as the prices are.
const FULL_DIGITS_FROM = 1e-6
const DIGITS = 4

const trimZerosOf = (text) => text.replace(/(\.\d*?[1-9])0+$/, '$1')

const tinyPriceOf = (price) => {
  const amount = Math.abs(price)
  const decimals = DIGITS - 1 - Math.floor(Math.log10(amount))
  const sign = price < 0 ? '-' : ''

  return `${ sign }$${ trimZerosOf(amount.toFixed(decimals)) }`
}

const isTiny = (price) => price !== 0 && Math.abs(price) < FULL_DIGITS_FROM

/**
 * A price with every digit written out and 4 significant digits, tiny ones too:
 * "$0.0000000007712". What a plan card prints before its zeros are counted, and what printedOf
 * reads back.
 * @param {number} price
 */
export const priceFullOf = (price) => {
  return Number.isFinite(price) && isTiny(price) ? tinyPriceOf(price) : formatPriceFull(price)
}

/**
 * A price printed with as many decimals as the most precise of the prices beside it, so they
 * compare at a glance: $0.0172 next to $0.01716 is $0.01720. Only zeros are added, so the value
 * is still the one printedOf reads. A tiny price has its zeros counted (shortZerosOf).
 * @param {number} price
 * @param {number[]} [beside] The prices on the same screen, this one too
 */
export const priceBesideOf = (price, beside = [price]) => {
  const printed = priceFullOf(price)
  const shown = beside.filter(Number.isFinite).map(priceFullOf)
  const decimals = Math.max(...shown.map(decimalsIn))
  const missing = decimals - decimalsIn(printed)
  if (missing <= 0) return shortZerosOf(printed)

  const padded = `${ printed }${ printed.includes('.') ? '' : '.' }${ '0'.repeat(missing) }`

  return shortZerosOf(padded)
}

/**
 * Dollars a round's coins are worth: money, so two decimals ($2.18), and a price's own digits
 * under a cent ($0.0042).
 * @param {number} usd
 */
export const worthOf = (usd) => (Math.abs(usd) >= 0.01 ? formatCents(usd) : priceBesideOf(usd))

// "$0.0₄2445" read out: the small digit is how many zeros follow the point.
const zerosIn = (printed) => longZerosOf(printed).match(/^-?\$0\.(0*)/)?.[1].length ?? 0

/**
 * One line that says what a counted-zeros price means: "$0.0₄2445 is $0.00002445: the small 4
 * counts the zeros after the point." It quotes the price as the screen printed it: as
 * formatPrice prints it, or with `beside` as priceBesideOf does on a plan card. Null for a price
 * printed in full.
 * @param {number} price
 * @param {number[]} [beside] The prices on the same card, so the note shows the card's digits
 * @returns {string|null}
 */
export const zerosNoteOf = (price, beside = null) => {
  const short = beside ? priceBesideOf(price, beside) : formatPrice(price)
  const long = longZerosOf(short)
  if (short === long) return null

  return `${ short } is ${ long }: the small ${ zerosIn(long) } counts the zeros after the point.`
}

/**
 * The note for the first price on a card that has its zeros counted, or null (zerosNoteOf).
 * @param {number[]} prices The prices the card prints
 * @param {number[]} [beside]
 */
export const cardZerosNoteOf = (prices, beside = prices) => {
  return prices.map((price) => zerosNoteOf(price, beside)).find(Boolean) ?? null
}
