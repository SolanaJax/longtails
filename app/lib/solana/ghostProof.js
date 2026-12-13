import { isDead } from '@/app/lib/pet/engine/death'
import { LAY_TO_REST_LIMITS } from '@/app/lib/solana/constants'
import { firstProblem, isNumber } from '@/app/lib/solana/rules'

// The habitat may show a ghost a little early. Burning is final, so a burn needs positive proof
// from a Coingecko answer, not just missing data. Jupiter's prices are checked later as well.

// Coingecko answered and knows this token. A token it does not know (a pool share, a lending
// receipt, a brand-new token) says nothing about being dead, so it is never burned.
const isListed = (snapshot) => snapshot?.listed === true

// tokens/multi answered for this token: it either named a pool or said there is none.
const marketAnswered = (snapshot) => Boolean(snapshot?.sources?.topPoolAddress)

const noTopPool = (snapshot) => isListed(snapshot) &&
  marketAnswered(snapshot) &&
  !snapshot.topPoolAddress

const noPoolFound = (snapshot) => noTopPool(snapshot) && snapshot.liquidityUsd === 0

// No top pool, and at most the cap in all of the token's pools together. Selling every token
// could not bring in more than that liquidity, so it is the most the holding can be worth.
// Jupiter still has to agree before anything is burned.
const tinyLiquidityOf = (snapshot) => {
  if (!noTopPool(snapshot)) return null

  const liquidity = snapshot.liquidityUsd
  const tiny = isNumber(liquidity) && liquidity > 0 && liquidity <= LAY_TO_REST_LIMITS.maxValueUsd

  return tiny
    ? liquidity
    : null
}

/**
 * What the holding is worth for the burn rule, or null when we cannot say. Only infer zero from
 * no pool when there is no holding value to contradict it. With no price but only a
 * tiny amount of liquidity left, it counts as worth that liquidity.
 * @param {{ holding: Object, snapshot: Object }} ghost
 */
export const checkedValueOf = ({ holding, snapshot }) => {
  if (holding?.valueUsd != null) {
    return isNumber(holding.valueUsd) && holding.valueUsd >= 0 ? holding.valueUsd : null
  }
  if (noPoolFound(snapshot)) return 0

  return tinyLiquidityOf(snapshot)
}

const PROOF_RULES = [
  {
    problem: 'CoinGecko does not know this token, so we cannot tell if it is dead. It is left ' +
      'alone.',
    fails: ({ snapshot }) => !isListed(snapshot)
  },
  {
    problem: 'CoinGecko did not give a clear answer about this token, so it is left alone.',
    fails: ({ snapshot }) => !marketAnswered(snapshot)
  },
  {
    problem: 'CoinGecko still sees a market for this token, so it is left alone.',
    fails: ({ snapshot }) => !isDead(snapshot)
  },
  {
    problem: 'CoinGecko has no price for this token, so we cannot tell what yours is worth. ' +
      'It is left alone to be safe.',
    fails: (ghost) => checkedValueOf(ghost) === null
  },
  {
    problem: `This token is still worth more than $${ LAY_TO_REST_LIMITS.maxValueUsd }. ` +
      'Sell it instead of burning it.',
    fails: (ghost) => checkedValueOf(ghost) > LAY_TO_REST_LIMITS.maxValueUsd
  }
]

/**
 * Why this ghost may not be burned, or null when the proof holds: Coingecko knows the token
 * and its market call answered for it, the engine calls it dead (no pool, or under $1,000 of
 * liquidity and no trades in 24h), and the holding is known to be worth $1 or less (see
 * checkedValueOf).
 * @param {{ holding: Object, snapshot: Object }} ghost from deadHoldingsOf
 */
export const burnProofProblemOf = (ghost) => firstProblem(PROOF_RULES, ghost)
