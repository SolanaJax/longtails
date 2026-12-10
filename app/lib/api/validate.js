import { isSignature } from '@solana/kit'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { usdCentsOf } from '@/app/lib/solana/amounts'
import { LAY_TO_REST_LIMITS, SELL_SHARES } from '@/app/lib/solana/constants'

// Checks for everything the browser sends. Each returns the clean value, or null.

const FRACTION_BY_PERCENT = new Map(SELL_SHARES.map(({ percent, fraction }) => {
  return [percent, fraction]
}))

export const MAX_MINTS = LAY_TO_REST_LIMITS.maxHoldings

export const cleanAddress = (value) => {
  if (typeof value !== 'string') return null

  const trimmed = value.trim()

  return isSolanaAddress(trimmed)
    ? trimmed
    : null
}

export const fractionOfPercent = (percent) => {
  const isAllowed = Number.isInteger(percent) && FRACTION_BY_PERCENT.has(percent)

  return isAllowed
    ? FRACTION_BY_PERCENT.get(percent)
    : null
}

// A feed's dollar amount, as a decimal string or a number with at most 2 decimals, in whole
// cents. The limits are the builder's, so it can say them in words.
export const cleanUsdCents = (value) => usdCentsOf(value)

export const cleanChoice = (value, choices) => (choices.includes(value) ? value : null)

// An optional list of mint addresses. Missing means "all", anything broken means null.
export const cleanMintList = (value) => {
  if (value === undefined || value === null) return { all: true, mints: [] }
  if (!Array.isArray(value) || value.length > MAX_MINTS) return null

  const mints = value.map(cleanAddress)
  if (mints.some((mint) => mint === null)) return null

  return { all: false, mints: [...new Set(mints)] }
}

export const MAX_SIGNATURES = 10

const isCleanSignature = (value) => typeof value === 'string' && isSignature(value)

// A comma separated list of transaction signatures, from a query string.
export const cleanSignatureList = (value) => {
  if (typeof value !== 'string' || value.length === 0) return null

  const signatures = value.split(',').map((item) => item.trim())
  const isValid = signatures.length <= MAX_SIGNATURES && signatures.every(isCleanSignature)

  return isValid
    ? [...new Set(signatures)]
    : null
}

const MAX_BLOCK_HEIGHT_DIGITS = 15

// A block height as digits. Missing or broken means "unknown", which is null.
export const cleanBlockHeight = (value) => {
  const isDigits = typeof value === 'string' &&
    value.length <= MAX_BLOCK_HEIGHT_DIGITS &&
    /^\d+$/.test(value)

  return isDigits
    ? BigInt(value)
    : null
}
