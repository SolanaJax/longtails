import {
  FEED_LIMITS, MICRO_LAMPORTS_PER_LAMPORT, SELL_FRACTIONS, SELL_SHARES
} from '@/app/lib/solana/constants'

const PERCENT_BY_FRACTION = new Map(SELL_SHARES.map(({ fraction, percent }) => {
  return [fraction, BigInt(percent)]
}))

export const isSellFraction = (fraction) => SELL_FRACTIONS.includes(fraction)

// Rounds down, so a trim never asks to sell more than the wallet holds. Selling all is exact.
export const fractionOf = (rawAmount, fraction) => {
  const percent = PERCENT_BY_FRACTION.get(fraction)
  if (!percent) throw new Error(`Unsupported fraction: ${ fraction }`)

  return BigInt(rawAmount) * percent / 100n
}

// Drops zeros at the end of a decimal number, and the point when nothing is left after it.
export const trimZeros = (text) => {
  if (!text.includes('.')) return text

  return text.replace(/0+$/, '').replace(/\.$/, '')
}

export const toUiAmount = (rawAmount, decimals) => {
  const raw = BigInt(rawAmount)
  const negative = raw < 0n
  const magnitude = negative ? -raw : raw
  const digits = magnitude.toString().padStart(decimals + 1, '0')
  const whole = digits.slice(0, digits.length - decimals)
  const fraction = digits.slice(digits.length - decimals)
  const sign = negative ? '-' : ''
  const unsigned = decimals > 0
    ? `${ whole }.${ fraction }`
    : whole

  return `${ sign }${ trimZeros(unsigned) }`
}

export const lamportsToSol = (lamports) => toUiAmount(lamports, 9)

// USDC has 6 decimals, so one cent is 10,000 base units.
export const USDC_PER_CENT = 10_000n

const USD_PATTERN = /^\d{1,7}(\.\d{1,2})?$/

/**
 * A dollar amount typed by a person or sent by the browser, in whole cents. Takes "5", "5.2",
 * "5.25" or the number 5.25. More than 2 decimals, signs, spaces inside or anything else is null.
 * @param {string|number} value
 * @returns {bigint|null}
 */
export const usdCentsOf = (value) => {
  const isNumber = typeof value === 'number' && Number.isFinite(value)
  const isReadable = typeof value === 'string' || isNumber
  if (!isReadable) return null

  const text = String(value).trim()
  if (!USD_PATTERN.test(text)) return null

  const [whole, fraction = ''] = text.split('.')

  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}

// Whole cents as dollars with 2 decimals, for example 320n is "3.20".
export const centsText = (cents) => {
  const value = BigInt(cents)

  return `${ value / 100n }.${ (value % 100n).toString().padStart(2, '0') }`
}

/**
 * A typed feed amount the server would take, as dollars with 2 decimals, or null.
 * @param {string|number} typed
 * @returns {string|null}
 */
export const feedUsdOf = (typed) => {
  const cents = usdCentsOf(typed)
  const fits = cents !== null &&
    cents >= FEED_LIMITS.minUsdCents &&
    cents <= FEED_LIMITS.maxUsdCents

  return fits
    ? centsText(cents)
    : null
}

// Use the same upward rounding for the quote and the browser's final fee check.
export const priorityFeeLamports = (units, price) => {
  const micro = BigInt(units) * price

  return (micro + MICRO_LAMPORTS_PER_LAMPORT - 1n) / MICRO_LAMPORTS_PER_LAMPORT
}
