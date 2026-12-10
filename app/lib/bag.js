import { formatUsd } from '@/app/lib/format'

// A bag's value is capped at what its pools can pay: one sale can take out at most the other side
// of them, about half their money (capToLiquidity). `listedValueUsd` is amount times the listed
// price, before that cap. Under 1% apart is rounding, not a cap worth mentioning. A bag from 10%
// to 100% of its pools is worth what one sale of it fetches when that is less (`saleUsd`, set in
// habitat/cards.js), so it says "about".
const CAP_MARGIN = 1.01

export const isCappedBag = (holding) => {
  const listed = holding?.listedValueUsd
  const value = holding?.valueUsd
  if (!Number.isFinite(listed) || !Number.isFinite(value)) return false

  return listed > value * CAP_MARGIN
}

const isSaleValue = (holding) => {
  return Number.isFinite(holding?.saleUsd) && holding.valueUsd === holding.saleUsd
}

const isSaleBag = (holding) => isCappedBag(holding) && isSaleValue(holding)

// A ghost's card marks its bag (cards.js): with its pools empty and no trades, no number of
// dollars is true for it.
const isGhostBag = (holding) => holding?.valueKind === 'ghost'

/**
 * What a bag's `valueUsd` is: 'sale' (what one sale of it fetches, say "about"), 'pools' (capped
 * at what its pools can pay, say "up to"), 'listed' (amount times the listed price) or 'ghost'
 * (a ghost's bag, which can't be sold, so it shows no dollars).
 * @param {Object|null} holding
 * @returns {'sale'|'pools'|'listed'|'ghost'}
 */
export const valueKindOf = (holding) => {
  if (isGhostBag(holding)) return 'ghost'
  if (isSaleBag(holding)) return 'sale'

  return isCappedBag(holding) ? 'pools' : 'listed'
}

const VALUE_WORDS = { sale: 'about ', pools: 'up to ', listed: '' }

export const GHOST_BAG_TEXT = 'Can\'t be sold'

export const GHOST_BAG_NOTE = 'Its pools are empty or nearly empty and nobody traded it today, ' +
  'so there is no one to sell to.'

export const bagValueText = (holding) => {
  if (isGhostBag(holding)) return GHOST_BAG_TEXT

  return `${ VALUE_WORDS[valueKindOf(holding)] }${ formatUsd(holding.valueUsd) }`
}

export const capNoteOf = (holding) => {
  if (isGhostBag(holding)) return GHOST_BAG_NOTE
  if (!isCappedBag(holding)) return null

  if (isSaleBag(holding)) {
    return `The listed price says ${ formatUsd(holding.listedValueUsd) }, but sold in one go it ` +
      `would fetch about ${ formatUsd(holding.valueUsd) }.`
  }

  return `The listed price says ${ formatUsd(holding.listedValueUsd) }, but one sale can take ` +
    `out at most the other side of its pools, about ${ formatUsd(holding.valueUsd) }.`
}
