import { CONDITION } from '@/app/lib/pet/engine/names'
import { isAsleep } from '@/app/lib/pet/engine/energy'
import { CONDITION_LIMITS, SELLERS_MIN_WINDOW_MINUTES } from '@/app/lib/pet/engine/thresholds'

export const isSellHeavy = (pressure) => {
  const sellLimit = CONDITION_LIMITS.packingSellToBuy * pressure.buyVolumeUsd

  return pressure.sellVolumeUsd > sellLimit
}

// The share of the token's liquidity the top sellers sold, or null when we cannot tell.
export const dumpShareOf = (pressure, liquidity) => {
  const sold = pressure?.topSellersVolumeUsd ?? null
  const canCompare = sold !== null && liquidity !== null && liquidity > 0

  return canCompare
    ? sold / liquidity
    : null
}

export const isTooShortWindow = (pressure) => {
  const minutes = pressure?.windowMinutes ?? null

  return minutes !== null && minutes < SELLERS_MIN_WINDOW_MINUTES
}

// A few wallets sold a real share of the money in its pools. On its own this also matches the
// bots that keep a small pool in line with a price set elsewhere.
export const isBigSelling = (signals) => {
  const pressure = signals.sellPressure
  if (!pressure || signals.isStablecoin || isTooShortWindow(pressure)) return false

  const fewSellers = pressure.topSellersShare >= CONDITION_LIMITS.packingTopShareFrom
  const enoughSells = (pressure.sellCount ?? 0) >= CONDITION_LIMITS.packingMinSells
  const dumpShare = dumpShareOf(pressure, signals.liquidity)
  const bigDump = dumpShare !== null && dumpShare >= CONDITION_LIMITS.packingLiquidityShareFrom

  return isSellHeavy(pressure) && fewSellers && enoughSells && bigDump
}

// The share of the token's own 24 hour volume the top sellers sold, or null when we cannot tell.
export const volumeShareOf = (pressure, volume24) => {
  const sold = pressure?.topSellersVolumeUsd ?? null
  const canCompare = sold !== null && volume24 !== null && volume24 > 0

  return canCompare
    ? sold / volume24
    : null
}

// Bigger than an ordinary hour for this token. True when its 24 hour volume is not known.
export const isUnusualForIt = (signals) => {
  const share = volumeShareOf(signals.sellPressure, signals.volume24)

  return share === null || share >= CONDITION_LIMITS.packingVolumeShareFrom
}

// The price fell in the last hour. True when the last hour is not known.
export const isPriceFalling = (signals) => {
  const change = signals.change1

  return change === null || change <= -CONDITION_LIMITS.packingHourDropFrom
}

// Big selling that is unusual for the token and moved its price.
export const isPacking = (signals) => {
  return isBigSelling(signals) && isUnusualForIt(signals) && isPriceFalling(signals)
}

export const isThin = (signals) => {
  const trend = signals.liquidityTrend

  return trend !== null && trend.dropPercent >= CONDITION_LIMITS.thinDropFrom
}

export const isStuck = (signals) => {
  return signals.bagShare !== null && signals.bagShare > CONDITION_LIMITS.stuckAbove
}

export const hasLeash = (signals) => {
  const active = signals.hasMint === true || signals.hasFreeze === true

  return active && !signals.authoritySkipped
}

export const hasNews = (signals) => signals.freshNews.length > 0

export const isNervous = (signals) => {
  return signals.scaled1 !== null && Math.abs(signals.scaled1) >= CONDITION_LIMITS.nervousFrom
}

export const hasCrowd = (signals) => {
  const change = signals.holdersChange7d

  return change !== null && change >= CONDITION_LIMITS.crowdFrom
}

// Most important first, the same order the headline uses.
const CONDITION_RULES = [
  { condition: CONDITION.PACKING, isMatch: isPacking },
  { condition: CONDITION.THIN, isMatch: isThin },
  { condition: CONDITION.STUCK, isMatch: isStuck },
  { condition: CONDITION.LEASH, isMatch: hasLeash },
  { condition: CONDITION.NEWS, isMatch: hasNews },
  { condition: CONDITION.NERVOUS, isMatch: isNervous },
  { condition: CONDITION.ASLEEP, isMatch: isAsleep },
  { condition: CONDITION.CROWD, isMatch: hasCrowd }
]

export const conditionsOf = (signals) => {
  return CONDITION_RULES
    .filter((rule) => rule.isMatch(signals))
    .map((rule) => rule.condition)
}
