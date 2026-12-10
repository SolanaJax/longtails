import { GHOST_LIQUIDITY_BELOW } from '@/app/lib/pet/engine/thresholds'
import {
  liquidityOf,
  trades24Of,
  volume24Of
} from '@/app/lib/pet/engine/signals'

// A null pool can mean 'no pool' or 'the call failed'. We only call it 'no pool' when the
// market data call answered (it left a source for topPoolAddress) or liquidity is exactly 0.
const noPoolFound = (snapshot) => {
  const liquidity = liquidityOf(snapshot)
  const hasPool = Boolean(snapshot?.topPoolAddress)
  const lookupAnswered = Boolean(snapshot?.sources?.topPoolAddress)

  if (hasPool) return false
  if (liquidity === 0) return true

  return liquidity === null && lookupAnswered
}

const noTradesToday = (snapshot) => {
  const trades = trades24Of(snapshot)

  if (trades !== null) return trades === 0

  return volume24Of(snapshot) === 0
}

const drainedAndQuiet = (snapshot) => {
  const liquidity = liquidityOf(snapshot)
  const drained = liquidity !== null && liquidity < GHOST_LIQUIDITY_BELOW

  return drained && noTradesToday(snapshot)
}

const DEATH_ROWS = [
  { reason: 'noPool', isMatch: noPoolFound },
  { reason: 'drained', isMatch: drainedAndQuiet }
]

// Only a token Coingecko lists can be called dead. One it does not list (pool shares, lending
// receipts, brand-new tokens) is unknown, whatever its numbers say.
const isListed = (snapshot) => snapshot?.listed === true

export const deathOf = (snapshot) => {
  if (!isListed(snapshot)) return null

  const row = DEATH_ROWS.find((death) => death.isMatch(snapshot))

  return row ? row.reason : null
}

export const isDead = (snapshot) => deathOf(snapshot) !== null
