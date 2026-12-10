import { formatCount, formatPercent, formatUsd, plural } from '@/app/lib/format'
import { dumpShareOf } from '@/app/lib/pet/engine/conditions'
import { VERDICT } from '@/app/lib/pet/engine/names'
import { sizeLineOf } from '@/app/lib/pet/engine/size'
import { CONDITION_LIMITS, HEALTH_START } from '@/app/lib/pet/engine/thresholds'
import {
  bagShareWords,
  sinceWords,
  soldShareWords,
  windowWords
} from '@/app/lib/pet/engine/words'

// What cost the pet its health points, one plain fact per check.

const sizeFact = ({ value }) => sizeLineOf(value, formatUsd(value))

const DUMP_LINE = formatPercent(CONDITION_LIMITS.packingLiquidityShareFrom * 100)

// The share of its pools the few wallets sold, next to the line the rule counts as dumping, so
// a small looking number like 2.5% reads for what it is.
const sellersFact = (signals) => {
  const pressure = signals.sellPressure
  const share = dumpShareOf(pressure, signals.liquidity)
  const sellers = plural(pressure?.topSellersCount ?? 0, 'wallet')
  const fell = 'and its price fell'
  const line = `Selling ${ DUMP_LINE } or more of its pools that fast counts as dumping.`

  if (share === null || !pressure?.topSellersCount) return `A few wallets sold a lot, ${ fell }.`

  const window = windowWords(pressure.windowMinutes)

  const sold = soldShareWords(share, signals.liquidity)

  return `In ${ window }, ${ sellers } sold ${ sold }, ${ fell }. ${ line }`
}

export const HEALTH_FACTS = {
  liquidity: ({ value }) => `Only ${ formatUsd(value) } in its pools to trade against.`,
  gtScore: ({ value }) => `GT Score, a safety rating, is ${ formatCount(Math.floor(value)) } out of 100.`,
  topHolders: ({ value }) => `The top 10 wallets hold ${ formatPercent(value) } of it.`,
  mintAuthority: () => 'Someone can still mint more of it.',
  freezeAuthority: () => 'Someone can still freeze it in any wallet.',
  liquidityChange: ({ value }, signals) => {
    const since = sinceWords(signals.liquidityTrend.sinceMs)

    return `Liquidity is down ${ formatPercent(value) } ${ since }.`
  },
  bag: ({ value }) => `Your bag is ${ bagShareWords(value) }.`,
  sellers: (judgement, signals) => sellersFact(signals),
  peg: ({ value }) => `It should be worth $1 but has stayed ${ formatPercent(value) } away.`,
  marketCap: sizeFact
}

const costsPoints = (judgement) => judgement.penalty > 0

const byPointsLost = (a, b) => b.penalty - a.penalty

// Health stops at 0, so the parts stop at 100 points too: the smallest ones get cut first.
const withinStart = (parts) => {
  const kept = []
  let left = HEALTH_START

  for (const part of parts) {
    const points = Math.max(part.points, -left)
    if (points === 0) break

    kept.push({ ...part, points })
    left += points
  }

  return kept
}

/**
 * Every check that cost points, biggest first, as { key, label, points, text }. `key` and
 * `label` are those of the check-up row that explains it, `points` is negative, and 100 plus
 * all the points is the pet's health. Empty when nothing cost anything.
 * @param {{ judgements: Object[], vitals: import('@/app/lib/pet/contract').Vital[],
 *   signals: Object }} context
 */
export const healthPartsOf = ({ judgements, vitals, signals }) => {
  const labelOf = (key) => vitals.find((vital) => vital.key === key)?.label ?? key

  const parts = judgements
    .filter(costsPoints)
    .sort(byPointsLost)
    .map((judgement) => ({
      key: judgement.key,
      label: labelOf(judgement.key),
      points: -judgement.penalty,
      text: HEALTH_FACTS[judgement.key](judgement, signals)
    }))

  return withinStart(parts)
}
