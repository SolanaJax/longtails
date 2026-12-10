import { chunk } from '@/app/lib/coingecko/cache'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { DETAIL_LEVEL } from '@/app/lib/habitat/memory'
import { MAX_LIVING_PETS } from '@/app/lib/holdings'
import { WSOL } from '@/app/lib/holdings/parse'
import { NOT_SOLD_HERE } from '@/app/lib/habitat/cards'

// How a wallet is split into passes. Pure, so the order can be tested without the network.

// Full detail costs several calls per token. The first chunk is small so the most valuable
// pets get their full check-up early, the second fills in the rest.
export const DETAIL_CHUNKS = [5, MAX_LIVING_PETS - 5]

// Well-known tokens that are often worth something. Without a price yet, they are priced
// first. This only decides the order of the price calls: a value always comes from the API.
const LIKELY_VALUABLE = new Set([
  WSOL,
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
  'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1',
  'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v',
  '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr',
  '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
  '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv'
])

const isHeld = (holding) => holding.amount > 0

export const heldOnly = (holdings) => holdings.filter(isHeld)

const isLikelyValuable = (address) => LIKELY_VALUABLE.has(address) || isStablecoin(address, null)

// Tiers, first match wins. A value we know beats a guess. Tokens we already looked at and found
// worth nothing come before ones never looked at, so the set of tokens a wallet shows stays the
// same from one refresh to the next instead of swapping its ghosts for new unknowns.
const TIERS = [
  { tier: 0, isMatch: ({ estimate }) => estimate > 0 },
  { tier: 2, isMatch: ({ estimate }) => estimate === 0 },
  { tier: 1, isMatch: ({ address }) => isLikelyValuable(address) },
  { tier: 3, isMatch: () => true }
]

const tierOf = (row) => TIERS.find((candidate) => candidate.isMatch(row)).tier

const byTierThenValue = (a, b) => {
  return a.tier - b.tier || (b.estimate ?? 0) - (a.estimate ?? 0) || a.index - b.index
}

/**
 * The order to price a wallet's tokens in, most likely valuable first. `estimateOf(holding)`
 * gives a value we already know (from the holding, or from an earlier answer), 0 for a token
 * already looked at and worth nothing, or null when we know nothing yet.
 */
export const scanOrder = (holdings, { estimateOf }) => holdings
  .map((holding, index) => {
    const row = { holding, index, address: holding.address, estimate: estimateOf(holding) }

    return { ...row, tier: tierOf(row) }
  })
  .sort(byTierThenValue)
  .map((row) => row.holding)

export const wavesOf = chunk

const isComplete = ({ entry }) => entry?.level === DETAIL_LEVEL.full

const isIncomplete = (row) => !isComplete(row)

const byOldest = (a, b) => a.entry.at - b.entry.at

const addressOfRow = ({ address }) => address

/**
 * Pets that need a detail pass. `missing`: no detail yet, or only part of it, in the order
 * given (most valuable first), leaving out those whose next try is not due yet (`entry.retry`).
 * `stale`: full detail older than `maxAgeMs`, oldest first.
 */
export const pickForDetail = ({ addresses, detailOf, now, maxAgeMs }) => {
  const rows = addresses.map((address) => ({ address, entry: detailOf(address) }))
  const isStale = (row) => isComplete(row) && now - row.entry.at > maxAgeMs
  const isDue = (row) => (row.entry?.retry?.at ?? 0) <= now

  return {
    missing: rows.filter(isIncomplete).filter(isDue).map(addressOfRow),
    stale: rows.filter(isStale).sort(byOldest).map(addressOfRow)
  }
}

// Matches the lay to rest code: anything still worth more than $1 should be sold instead.
export const BURN_MAX_VALUE_USD = 1

const isCheap = (holding) => holding.valueUsd === null || holding.valueUsd <= BURN_MAX_VALUE_USD

const isProtected = (holding) => Boolean(NOT_SOLD_HERE[holding.address])

// Holdings that could be ghosts worth burning. The engine still has to call each one dead.
export const isBurnCandidate = (holding) => isHeld(holding) &&
  isCheap(holding) &&
  !isProtected(holding)
