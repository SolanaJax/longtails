import { STAGE } from '@/app/lib/pet/engine/names'

// Every number the engine judges by lives here, so tuning never means hunting through the code.
// Percentages are 0 to 100, money is in USD.

export const MOOD_LIMITS = {
  ecstatic: 25,
  happy: 8,
  worried: -8,
  sad: -20,
  devastated: -40
}

// A scaled 1h move this big shifts the mood one step in its direction.
export const MOOD_NUDGE_PERCENT = 10

// Stablecoins: percent away from $1. One odd reading is not enough: the price has to be off
// in `readings` readings in a row (ours included) spread over at least `spanMs`.
export const STABLECOIN_LIMITS = {
  worried: 1,
  devastated: 3,
  readings: 3,
  spanMs: 10 * 60 * 1000
}

// Big coins move less, so their changes are divided by a smaller factor before judging: the
// size bands in size.js. Without a market cap a move counts as it reads.
export const DEFAULT_SCALE = 1

// Energy compares the last 24 hours of trading with the token's usual day, the median day of
// the last 30. A usual day is 50, and every doubling adds `perDoubling` (twice is 70, four
// times 90, half 30). Without a usual day it falls back to turnover, 24h volume divided by
// liquidity: 0.05 or less is 10, 1 or more is 90. Busy big coins all hit that top (most of
// their trading is not in their Solana pools), which is why it is only the fallback.
export const ENERGY = {
  usual: 50,
  perDoubling: 20,
  lowTurnover: 0.05,
  highTurnover: 1,
  low: 10,
  high: 90,
  unknown: 50
}

export const ASLEEP = {
  tradesBelow: 10,
  volumeBelow: 1000
}

// The dollar lines below count a pool's money on both sides, as the pool list does. They were
// first set on CoinGecko's token-level total, which counts only the token's own side, so each
// was doubled on 2026-12-09 ($500, $50K and $10K before): the same pool gets the same verdict.
export const GHOST_LIQUIDITY_BELOW = 1000

// Above this market cap an active authority is normal, and the top wallets are mostly
// exchanges and funds, so neither check costs anything.
export const AUTHORITY_SKIP_MARKET_CAP = 1e9

export const HEALTH_START = 100

export const HEALTH_LIMITS = {
  liquidity: { watchBelow: 100_000, badBelow: 20_000, watch: 15, bad: 35 },
  gtScore: { watchBelow: 60, badBelow: 30, watch: 10, bad: 25 },
  top10Percent: { watchAbove: 50, badAbove: 80, watch: 10, bad: 25 },
  mintAuthority: { watch: 10 },
  freezeAuthority: { watch: 10 },
  liquidityDrop: { watchFrom: 10, badFrom: 50, watch: 15, bad: 35 },
  peg: {
    watchAbove: STABLECOIN_LIMITS.worried,
    badAbove: STABLECOIN_LIMITS.devastated,
    perPercent: 10,
    most: 60
  },
  bagShare: { watchAbove: 2, badAbove: 10, watch: 5, bad: 15 },
  packing: { bad: 20 },
  marketCap: {
    watchBelow: AUTHORITY_SKIP_MARKET_CAP,
    badBelow: 10e6,
    tinyBelow: 1e6,
    watch: 15,
    bad: 25,
    tiny: 35
  }
}

export const HEADLINE_POOR_HEALTH_BELOW = 40

// A pool that lost a tenth of its money in a day is one to watch (HEALTH_LIMITS.liquidityDrop):
// MRKT's -13% day read "Good". Draining, the thin condition that sends the player to the Pools
// lesson, stays at a fifth.
const THIN_DROP_FROM = 20

// Packing its bags means a few wallets are dumping a real part of the market. A few wallets
// make most of the sales in almost any short window (88% and 95% in ordinary BONK/USDC trading),
// so that share alone proves nothing. The top sellers must also sell at least
// packingLiquidityShareFrom of the token's liquidity (ordinary BONK flow was 0.12% of it, 0.9%
// of its pool), across at least packingMinSells sells. Stablecoins never pack their bags.
//
// A small pool of a coin priced elsewhere (bridged coins, xStocks, staked SOL) is kept in line
// by a few bots, so one-sided hours of that size are normal there: LIT's bots sold $7.3K in an
// hour, 2.6% of its pool, and the price did not move. So the sales must also be unusual for
// the token, packingVolumeShareFrom of its own 24 hour volume (an average hour is 4.2%), and
// the price must show it, down packingHourDropFrom percent or more in the last hour. Each of
// these two is skipped when its number is not known.
export const CONDITION_LIMITS = {
  thinDropFrom: THIN_DROP_FROM,
  packingSellToBuy: 1.5,
  packingTopShareFrom: 0.5,
  packingMinSells: 10,
  packingLiquidityShareFrom: 0.02,
  packingVolumeShareFrom: 0.1,
  packingHourDropFrom: 1,
  nervousFrom: MOOD_NUDGE_PERCENT,
  newsWithinMs: 24 * 60 * 60 * 1000,
  crowdFrom: 5,
  stuckAbove: HEALTH_LIMITS.bagShare.badAbove
}

// Trades that cover less time than this say nothing about who is selling: 300 trades of SOL
// across all its pools took 2 seconds. The row then says not known and the pet never packs.
export const SELLERS_MIN_WINDOW_MINUTES = 10

// Not in the spec: holders falling this much in 7 days turns the holders vital to 'watch'.
export const HOLDERS_SHRINK_WATCH = -5

// A top pool younger than this means the token is new: its '24h' change is the change since
// launch, and when it is under `hourMs` old the 1h change is that same number.
export const NEW_TOKEN = {
  dayMs: 24 * 60 * 60 * 1000,
  hourMs: 60 * 60 * 1000
}

// Appetite, whether the pet asks to be fed (appetite.js). Hungry is a dip deep enough to make
// it worried or worse, so the face and the bowl always agree. A last hour that moved as much as
// the mood nudge (the same move that makes it nervous) means the price has not settled yet,
// so it waits instead of asking.
// A scaled day at or under the crash line is a crash, not a dip: 3 times the hungry line, -24%.
export const APPETITE_LIMITS = {
  sickHealthBelow: 50,
  hungryAtOrBelow: MOOD_LIMITS.worried,
  crashAtOrBelow: 3 * MOOD_LIMITS.worried,
  settledHourBelow: MOOD_NUDGE_PERCENT
}

export const HISTORY = {
  targetAgeMs: 24 * 60 * 60 * 1000,
  minAgeMs: 60 * 60 * 1000
}

export const STAGE_DAYS = [
  { stage: STAGE.EGG, below: 1 },
  { stage: STAGE.BABY, below: 7 },
  { stage: STAGE.KID, below: 30 },
  { stage: STAGE.ADULT, below: 180 },
  { stage: STAGE.ELDER, below: Infinity }
]
