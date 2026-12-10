import { isPacking } from '@/app/lib/pet/engine/conditions'
import { steadyPegOffOf } from '@/app/lib/pet/engine/mood'
import { VERDICT } from '@/app/lib/pet/engine/names'
import { HEALTH_LIMITS, HEALTH_START } from '@/app/lib/pet/engine/thresholds'

// Each check reads one signal and lists its tiers, worst first. The first tier that matches
// gives the verdict and the points taken off. No tier means 'good', no signal means 'unknown'.

const below = (limit) => (value) => value < limit
const above = (limit) => (value) => value > limit
const atLeast = (limit) => (value) => value >= limit
const isActive = (value) => value === true

const watchOrBad = (limits, test, watchLimit, badLimit) => [
  { verdict: VERDICT.BAD, penalty: limits.bad, isMatch: test(badLimit) },
  { verdict: VERDICT.WATCH, penalty: limits.watch, isMatch: test(watchLimit) }
]

const watchWhenActive = (limits) => [
  { verdict: VERDICT.WATCH, penalty: limits.watch, isMatch: isActive }
]

const {
  liquidity,
  gtScore,
  top10Percent,
  mintAuthority,
  freezeAuthority,
  liquidityDrop,
  bagShare,
  marketCap,
  peg,
  packing
} = HEALTH_LIMITS

// A small coin can lose most of its value in a day, and a few wallets can move it. Without this
// a healthy memecoin and SOL both scored 100. A backed token is as big as what backs it, so it
// is not judged by its own market cap.
const SIZE_TIERS = [
  { verdict: VERDICT.BAD, penalty: marketCap.tiny, isMatch: below(marketCap.tinyBelow) },
  ...watchOrBad(marketCap, below, marketCap.watchBelow, marketCap.badBelow)
]

// The top wallets of a big coin, a stablecoin or a backed token are mostly exchanges, pools,
// apps and custodians, so how much they hold says little.
const isHeldByApps = (signals) => {
  return signals.isStablecoin || signals.bigCoin || signals.backing !== null
}

// A stablecoin that stays off its $1 costs 10 points for every percent it is off, at most 60:
// 2% off costs 20, 3.8% off 38. Within 1% it costs nothing, as for its mood.
const pegPenaltyOf = (offPercent) => Math.min(peg.most, Math.round(offPercent * peg.perPercent))

const PEG_TIERS = [
  { verdict: VERDICT.BAD, penaltyOf: pegPenaltyOf, isMatch: above(peg.badAbove) },
  { verdict: VERDICT.WATCH, penaltyOf: pegPenaltyOf, isMatch: above(peg.watchAbove) }
]

export const HEALTH_CHECKS = [
  {
    key: 'liquidity',
    read: (signals) => signals.liquidity,
    tiers: watchOrBad(liquidity, below, liquidity.watchBelow, liquidity.badBelow)
  },
  {
    key: 'gtScore',
    read: (signals) => signals.gtScore,
    tiers: watchOrBad(gtScore, below, gtScore.watchBelow, gtScore.badBelow)
  },
  {
    key: 'topHolders',
    read: (signals) => signals.top10Percent,
    skip: isHeldByApps,
    tiers: watchOrBad(top10Percent, above, top10Percent.watchAbove, top10Percent.badAbove)
  },
  {
    key: 'mintAuthority',
    read: (signals) => signals.hasMint,
    skip: (signals) => signals.authoritySkipped,
    tiers: watchWhenActive(mintAuthority)
  },
  {
    key: 'freezeAuthority',
    read: (signals) => signals.hasFreeze,
    skip: (signals) => signals.authoritySkipped,
    tiers: watchWhenActive(freezeAuthority)
  },
  {
    key: 'liquidityChange',
    read: (signals) => signals.liquidityTrend?.dropPercent ?? null,
    tiers: watchOrBad(liquidityDrop, atLeast, liquidityDrop.watchFrom, liquidityDrop.badFrom)
  },
  {
    key: 'bag',
    read: (signals) => signals.bagShare,
    tiers: watchOrBad(bagShare, above, bagShare.watchAbove, bagShare.badAbove)
  },
  {
    key: 'marketCap',
    read: (signals) => signals.sizeUsd,
    skip: (signals) => signals.backing !== null,
    tiers: SIZE_TIERS
  },
  {
    key: 'sellers',
    read: (signals) => isPacking(signals),
    tiers: [{ verdict: VERDICT.BAD, penalty: packing.bad, isMatch: isActive }]
  },
  {
    key: 'peg',
    read: (signals) => (signals.isStablecoin ? steadyPegOffOf(signals) : 0),
    skip: (signals) => !signals.isStablecoin,
    tiers: PEG_TIERS
  }
]

const judge = (check, signals) => {
  const value = check.read(signals)
  const base = { key: check.key, value, penalty: 0, skipped: false }

  if (value === null) return { ...base, verdict: VERDICT.UNKNOWN }
  if (check.skip?.(signals)) return { ...base, verdict: VERDICT.GOOD, skipped: true }

  const tier = check.tiers.find((row) => row.isMatch(value))

  if (!tier) return { ...base, verdict: VERDICT.GOOD }

  const penalty = tier.penaltyOf ? tier.penaltyOf(value) : tier.penalty

  return { ...base, verdict: tier.verdict, penalty }
}

// One judgement per check: { key, value, verdict, penalty, skipped }.
export const judgeHealth = (signals) => HEALTH_CHECKS.map((check) => judge(check, signals))

export const healthOf = (judgements) => {
  const lost = judgements.reduce((total, judgement) => total + judgement.penalty, 0)

  return Math.max(0, HEALTH_START - lost)
}

// All four come from one token info call. Until it has answered, health only counts the pool,
// so the number means nothing yet: a token anyone can mint more of would still show 100.
const TOKEN_INFO_KEYS = ['gtScore', 'topHolders', 'mintAuthority', 'freezeAuthority']

const isTokenInfoKnown = (vital) => {
  return TOKEN_INFO_KEYS.includes(vital.key) && vital.verdict !== VERDICT.UNKNOWN
}

/**
 * Whether a pet's health number means anything yet: at least one token info check is known.
 * Takes a PetState, or anything with its `vitals`.
 */
export const isHealthKnown = (state) => (state?.vitals ?? []).some(isTokenInfoKnown)

export const judgementOf = (judgements, key) => {
  return judgements.find((judgement) => judgement.key === key)
}
