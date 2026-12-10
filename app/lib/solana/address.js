import { isAddress } from '@solana/kit'

// Strict on purpose: trim pasted input before checking, so the checked value is the used value.
export const isSolanaAddress = (value) => typeof value === 'string' && isAddress(value)

export const shortAddress = (value, size = 4) => {
  if (typeof value !== 'string') return ''

  const trimmed = value.trim()
  const tooShortToCut = trimmed.length <= size * 2 + 1

  return tooShortToCut
    ? trimmed
    : `${ trimmed.slice(0, size) }…${ trimmed.slice(-size) }`
}
