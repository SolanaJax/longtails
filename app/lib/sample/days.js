import { DAY } from '@/app/lib/format'
import { FIXTURE_NOW, makeHistory, makeSnapshot } from '@/app/lib/pet/fixtures'
import { rngOf } from '@/app/lib/seeded'

// The sample habitat's days. Day 1 is the engine's fixtures (with the numbers below), and
// every later day moves each sample coin by a seeded amount, so the same day always gives the
// same numbers. Some coins are calm and some wild, so some moods change from day to day and a
// guess about tomorrow is a real guess. On top of that the sample has a story (STORY), so a
// player who comes back finds something new to work out. Pure.

// Numbers that make every sample coin its own: the fixtures share one price, size, volume,
// trade count, pool, holder count and score. A holding's value is always its amount times the
// price, so the bags add up. Each coin has its own supply (market cap ÷ price), so the price
// alone never says which coin is bigger: FALL and HRLD are cheap but big, BEAM and JTTR dear
// but small. Every market cap stays between $10M and $100M, so the moods and health are the
// same as with one supply.
const OWN_PRICES = {
  happyToken: { priceUsd: 0.042, marketCapUsd: 42_000_000, volume24: 420_000 },
  moonToken: { priceUsd: 0.058, marketCapUsd: 11_600_000, volume24: 610_000 },
  sadToken: { priceUsd: 0.0302, marketCapUsd: 60_400_000, volume24: 390_000 },
  devastatedToken: { priceUsd: 0.0189, marketCapUsd: 75_600_000, volume24: 520_000 },
  sleepyToken: { priceUsd: 0.021, marketCapUsd: 31_500_000, amount: 10_000 },
  newsToken: { priceUsd: 0.0168, marketCapUsd: 92_400_000, volume24: 280_000, amount: 5_000 },
  nervousToken: { priceUsd: 0.07, marketCapUsd: 14_000_000, volume24: 450_000, amount: 1_200 },
  depeggedStablecoin: { priceUsd: 0.962, marketCapUsd: 80_000_000, volume24: 360_000 }
}

// trades: in the last 24 hours. pools: in dollars. holders: [count, top 10 percent, change this
// week in percent]. score: CoinGecko's trust score.
const OWN_FACTS = {
  healthyLarge: { trades: 38_400 },
  pumpingMeme: { trades: 21_300 },
  slowRug: { trades: 870 },
  whaleDump: { trades: 12_600 },
  thinToken: { trades: 9_800 },
  stuckBag: { trades: 340, holders: [3_900, 47, -0.8], score: 63 },
  happyToken: { trades: 1_900, pools: 1_400_000, holders: [18_600, 33, 2.4], score: 74 },
  moonToken: { trades: 3_200, pools: 2_600_000, holders: [27_400, 27, 4.1], score: 66 },
  sadToken: { trades: 2_700, pools: 1_100_000, holders: [15_200, 35, -1.1], score: 71 },
  devastatedToken: { trades: 6_100, pools: 860_000, holders: [22_800, 39, -2.7], score: 57 },
  sleepyToken: { holders: [6_700, 52, 0.6], score: 69 },
  newsToken: { trades: 1_100, pools: 940_000, holders: [12_900, 31, 1.8], score: 76 },
  nervousToken: { trades: 5_400, pools: 3_300_000, holders: [33_500, 24, 0.9], score: 79 },
  stablecoin: { trades: 61_000, holders: [4_000_000, 48, 0.3] },
  depeggedStablecoin: { trades: 3_300, holders: [41_000, 44, -3.2], score: 58 }
}

// In the fixtures the pond coin and the news coin move the same on day 1.
const OWN_CHANGES = {
  stuckBag: { m5: 0.05, h1: 0.3, h6: 0.9, h24: 1.6 }
}

// The sample's story after day 1. Each row holds from its day on, until a later row of the
// same coin changes it. pools: dollars in its pools. trades: in the last 24 hours (0 is a coin
// nobody trades). volume: dollars traded in the last 24 hours. top10: percent the top 10
// wallets hold. sellers 'calm': the big sellers of day 1 have stopped. sells: the last hour's
// selling, `top` dollars by its 3 biggest sellers of `all` sold, against `buys` bought. hour:
// the last hour's price move in percent.
// Day 2: BISK's big sellers stop. DRIP's pools drain again, less than on day 1. MRKT's sellers
//   slow down and its price bounces.
// Day 3: DRIP's pools hold, so it is not draining any more and its health is back. MRKT's
//   sellers are back: $12.4K in an hour, 38% of its pools, and the price falls.
// Day 4: MRKT's pools drop by 42% in a day, while its sellers take another $8.9K.
// Day 5: SUNNY gets sick: its pools drain by 46% and its top 10 wallets go from 33% to 58%.
//   MRKT's sellers have little left to sell. DRIP's pools fill back up.
// Day 6: SUNNY's pools drain again, MRKT's drop to $2.4K.
// Day 7: nobody trades MRKT and its pools are almost empty: it is a ghost. SUNNY stops draining.
// Day 8: DRIP's pools grow again.
// Day 9: SUNNY's top 10 wallets are back to 41%, so it is healthy again.
// Day 10: SNOOZE wakes up: 1,400 trades and $52K traded in a day.
// MRKT's last hour of selling from day 2: day 1's dump of $32.1K (84% of its $38K pools) slows
// down on day 2, comes back smaller as its pools shrink on days 3 and 4, then the sellers have
// little left to sell, and on day 7 nobody trades it.
const MRKT_SELLS = {
  2: { top: 4_100, all: 7_600, buys: 6_900 },
  3: { top: 12_400, all: 15_900, buys: 1_600 },
  4: { top: 8_900, all: 11_400, buys: 900 },
  5: { top: 1_100, all: 2_300, buys: 2_600 },
  6: { top: 140, all: 260, buys: 310 },
  7: { top: 0, all: 0, buys: 0 }
}

const STORY = {
  slowRug: [
    { day: 2, pools: 33_000, trades: 620, volume: 150_000, sells: MRKT_SELLS[2], hour: 1.2 },
    { day: 3, volume: 60_000, sells: MRKT_SELLS[3], hour: -4 },
    { day: 4, pools: 19_000, trades: 380, volume: 40_000, sells: MRKT_SELLS[4], hour: -6 },
    { day: 5, trades: 210, volume: 22_000, sells: MRKT_SELLS[5], hour: 0.4 },
    { day: 6, pools: 2_400, trades: 45, volume: 3_100, sells: MRKT_SELLS[6] },
    { day: 7, pools: 300, trades: 0, volume: 0, sells: MRKT_SELLS[7] }
  ],
  whaleDump: [{ day: 2, sellers: 'calm' }],
  thinToken: [
    { day: 2, pools: 1_620_000 },
    { day: 5, pools: 2_300_000 },
    { day: 8, pools: 2_900_000 }
  ],
  happyToken: [
    { day: 5, pools: 760_000, top10: 58 },
    { day: 6, pools: 520_000 },
    { day: 9, top10: 41 }
  ],
  sleepyToken: [{ day: 10, trades: 1_400, volume: 52_000 }]
}

/**
 * Where a sample coin's story stands on a day: its rows up to that day, later ones winning.
 * Empty on day 1 and for a coin with no story.
 * @param {string} key The fixture key
 * @param {number} day
 */
export const storyOn = (key, day) => {
  const isUpTo = (row) => row.day <= day

  return Object.assign({}, ...(STORY[key] ?? []).filter(isUpTo))
}

// A coin nobody trades any more has stopped moving.
const isStillOn = (key, day) => storyOn(key, day).trades === 0

const CALM_SELLERS = makeSnapshot().sellPressure

const SHARE_DIGITS = 2

const sellsOf = (pressure, { top, all, buys }) => ({
  ...pressure,
  buyCount: buys > 0 ? pressure.buyCount : 0,
  sellCount: all > 0 ? pressure.sellCount : 0,
  buyVolumeUsd: buys,
  sellVolumeUsd: all,
  topSellersVolumeUsd: top,
  topSellersShare: all > 0 ? roundTo(top / all, SHARE_DIGITS) : 0
})

const NO_TRADES = { buys: 0, sells: 0, buyers: 0, sellers: 0 }

const toldTradesOf = (txns, trades) => {
  return trades === 0 ? { h1: NO_TRADES, h24: NO_TRADES } : tradesOf(txns, trades)
}

// A coin's day 1 numbers with its story so far: the numbers every later day starts from.
const toldOn = (key, base, day) => {
  const { pools, trades, volume, top10, sellers, sells } = storyOn(key, day)

  return {
    ...base,
    ...(pools === undefined ? {} : { liquidityUsd: pools }),
    ...(trades === undefined ? {} : { txns: toldTradesOf(base.txns, trades) }),
    ...(volume === undefined ? {} : { volumeUsd: { h1: Math.round(volume / 24), h24: volume } }),
    ...(top10 === undefined ? {} : { holders: { ...base.holders, top10Percent: top10 } }),
    ...(sellers === 'calm' ? { sellPressure: CALM_SELLERS } : {}),
    ...(sells ? { sellPressure: sellsOf(base.sellPressure, sells) } : {})
  }
}

// How far each coin moves in a day: `swing` is how wide its usual day is in percent (before
// the size scaling the moods use), `drift` where it leans, `hour` how wide its last hour is.
// Coins not listed (stablecoins, ghosts, the one with no data) keep their day 1 numbers.
// `size` is the engine's size scaling for the coin, so `swing` reads like the moods do.
const TEMPERS = {
  healthyLarge: { swing: 11, drift: 2, hour: 1, size: 0.6 },
  whaleDump: { swing: 11, drift: 0.5, hour: 1.5, size: 0.6 },
  sleepyToken: { swing: 12, drift: 1.5, hour: 0.5, size: 1 },
  stuckBag: { swing: 12, drift: 0.5, hour: 2, size: 1 },
  thinToken: { swing: 14, drift: 1, hour: 1.5, size: 0.8 },
  slowRug: { swing: 16, drift: -3, hour: 3, size: 1 },
  happyToken: { swing: 18, drift: 3, hour: 2, size: 1 },
  newsToken: { swing: 16, drift: 2, hour: 2, size: 1 },
  nervousToken: { swing: 16, drift: 2, hour: 7, size: 1 },
  sadToken: { swing: 20, drift: 1, hour: 3, size: 1 },
  moonToken: { swing: 24, drift: 4, hour: 4, size: 1 },
  devastatedToken: { swing: 25, drift: 2, hour: 4, size: 1 },
  pumpingMeme: { swing: 28, drift: 5, hour: 5, size: 1 }
}

// A day never takes more than this off a coin's price, so a sample coin never hits zero.
const WORST_DAY = -80

const roundTo = (value, digits) => Number(value.toFixed(digits))

const rngFor = (key, day) => rngOf(`sample|${ key }|${ day }`)

/**
 * The 24 hour price move of a sample coin on a day: the fixture's own on day 1, a seeded one
 * on any other day (before day 1 too, for the long charts).
 */
export const dayChangeOf = (key, base, day) => {
  const temper = TEMPERS[key]
  if (day === 1 || !temper) return base.change.h24
  if (isStillOn(key, day)) return 0

  const rng = rngFor(key, day)
  const scaled = temper.drift + rng.normal() * temper.swing

  return roundTo(Math.max(WORST_DAY, scaled * temper.size), 2)
}

/**
 * A sample coin's price at the end of a day, from day 1's price and the moves in between.
 * @param {string} key The fixture key
 * @param {Object} base Its day 1 snapshot
 * @param {number} day 1 is the first sample day. Earlier days are the history before it.
 */
export const priceOn = (key, base, day) => {
  let price = base.priceUsd
  if (!Number.isFinite(price)) return null
  if (!TEMPERS[key]) return price

  for (let step = 2; step <= day; step += 1) price *= 1 + dayChangeOf(key, base, step) / 100
  for (let step = 1; step > day; step -= 1) price /= 1 + dayChangeOf(key, base, step) / 100

  return price
}

// The sample coin's own closes for the 30 days up to `day`, oldest first, for "pick the plan".
// Null for a coin with no price.
const SAMPLE_MONTH_DAYS = 30

const sampleMonthOn = (key, base, day) => {
  if (!Number.isFinite(base.priceUsd)) return null

  return Array.from({ length: SAMPLE_MONTH_DAYS }, (_, index) => {
    return priceOn(key, base, day - SAMPLE_MONTH_DAYS + 1 + index)
  })
}

const withOwnPrices = (key, snapshot) => {
  const own = OWN_PRICES[key]
  if (!own) return snapshot

  const volume = own.volume24
    ? { h1: Math.round(own.volume24 / 24), h24: own.volume24 }
    : snapshot.volumeUsd

  return {
    ...snapshot,
    priceUsd: own.priceUsd,
    marketCapUsd: own.marketCapUsd,
    fdvUsd: own.marketCapUsd,
    volumeUsd: volume
  }
}

const holdersOf = (snapshot, holders) => {
  if (!holders) return {}

  const [count, top10Percent, change] = holders

  return { holders: { ...snapshot.holders, count, top10Percent }, holdersChange7d: change }
}

const withOwnFacts = (key, snapshot) => {
  const { trades, pools, holders, score } = OWN_FACTS[key] ?? {}

  return {
    ...snapshot,
    ...(trades ? { txns: tradesOf(snapshot.txns, trades) } : {}),
    ...(pools ? { liquidityUsd: pools } : {}),
    ...(score ? { gtScore: score } : {}),
    ...holdersOf(snapshot, holders),
    change: OWN_CHANGES[key] ?? snapshot.change
  }
}

const withOwnNumbers = (key, snapshot) => withOwnFacts(key, withOwnPrices(key, snapshot))

// A day's trades, a little more buys than sells, as in the fixtures.
const tradesOf = (txns, trades) => {
  const buys = Math.round(trades * 0.52)

  return { ...txns, h24: { ...txns?.h24, buys, sells: trades - buys } }
}

const withValue = (holding, priceUsd, amount) => {
  if (!holding) return null

  const coins = amount ?? holding.amount
  const valueUsd = Number.isFinite(priceUsd) ? roundTo(coins * priceUsd, 6) : holding.valueUsd

  return { ...holding, amount: coins, valueUsd }
}

// Times in the fixtures move with the day, so the numbers stay as fresh as on day 1. Launch
// and purchase dates stay, so the coins and pets grow older.
const shiftSources = (sources, by) => {
  const shift = ([field, source]) => [field, { ...source, fetchedAt: source.fetchedAt + by }]

  return Object.fromEntries(Object.entries(sources ?? {}).map(shift))
}

const STILL = { m5: 0, h1: 0, h6: 0, h24: 0 }

const changesOn = (key, base, day) => {
  const temper = TEMPERS[key]
  const h24 = dayChangeOf(key, base, day)
  if (day === 1 || !temper) return { ...base.change, h24 }
  if (isStillOn(key, day)) return STILL

  const rng = rngFor(`${ key }|hour`, day)
  const told = storyOn(key, day).hour
  const seeded = roundTo(rng.normal() * temper.hour * temper.size, 2)
  const h1 = told ?? seeded
  const h6 = roundTo(h24 * (0.3 + rng.next() * 0.4), 2)

  return { m5: roundTo(h1 / 6, 2), h1, h6, h24 }
}

// How busy a day is against day 1 (or the story's day): 1 on day 1 and for a coin that does not
// move. A day of the story that says its volume keeps it.
const busyOn = (key, day) => {
  const temper = TEMPERS[key]
  if (day === 1 || !temper || storyOn(key, day).volume !== undefined) return 1

  const rng = rngFor(`${ key }|volume`, day)

  return Math.exp(rng.normal() * (temper.swing > 10 ? 0.5 : 0.25))
}

const volumeOn = (key, base, day) => {
  const volume = base.volumeUsd
  if (!Number.isFinite(volume?.h24)) return volume

  const times = busyOn(key, day)

  return { h1: Math.round(volume.h1 * times), h24: Math.round(volume.h24 * times) }
}

const scaledTrades = (trades, times) => {
  if (!trades) return trades

  const scaled = (value) => (Number.isFinite(value) ? Math.round(value * times) : value)

  return Object.fromEntries(Object.entries(trades).map(([field, value]) => [field, scaled(value)]))
}

// A busier day has more trades too, not only more dollars: DRIP's 9,800 trades stood still on
// every sample day while its volume moved.
const tradesOn = (key, base, day) => {
  const times = busyOn(key, day)
  if (times === 1 || !base.txns) return base.txns

  return { ...base.txns, h24: scaledTrades(base.txns.h24, times) }
}

// A pool holds the coin and the coin it trades against, so when the price moves the pool's
// dollars move by the square root of it: FALL's -55% day takes a third off its pools. Only that
// crash day, and only FALL: after it the pools stay put, so a liquidity change still shows only
// on a day the story moves the pools, and FALL is not thin every time its wild price falls.
const POOLS_FOLLOW_PRICE = ['devastatedToken']
const CRASH_DAY = 1

const poolsOn = (key, own, day) => {
  const pools = toldOn(key, own, day).liquidityUsd
  if (!POOLS_FOLLOW_PRICE.includes(key) || !Number.isFinite(pools)) return pools

  const ratio = priceOn(key, own, Math.min(day, CRASH_DAY)) / own.priceUsd

  return Math.round(pools * Math.sqrt(ratio))
}

const usualDayOn = (usual, volume) => {
  if (!usual || !Number.isFinite(volume?.h24)) return usual

  return { ...usual, todayUsd: volume.h24 }
}

const hasPoolReadings = (history) => (history ?? []).some((row) => row.liquidityUsd !== null)

// From day 2 our own pool readings go from yesterday's pools to today's, so "Liquidity is down
// 42% since yesterday" shows only on the day the pools change. Other readings (a stablecoin's
// prices) move with the day.
const historyOn = ({ key, input, base, day, now }) => {
  const by = (day - 1) * DAY
  const isTold = day > 1 && (hasPoolReadings(input.history) || STORY[key])
  const isRebuilt = isTold || POOLS_FOLLOW_PRICE.includes(key)
  if (!isRebuilt) return (input.history ?? []).map((row) => ({ ...row, t: row.t + by }))

  return makeHistory({ from: poolsOn(key, base, day - 1), to: poolsOn(key, base, day), now })
}

/**
 * One sample coin's engine input on a sample day, from its fixture scenario.
 * @param {string} key The fixture key
 * @param {{ input: Object }} scenario
 * @param {number} day 1 or more
 */
export const sampleInputOn = (key, { input }, day = 1) => {
  const own = withOwnNumbers(key, input.snapshot)
  const base = toldOn(key, own, day)
  const by = (day - 1) * DAY
  const priceUsd = priceOn(key, base, day)
  const ratio = Number.isFinite(priceUsd) ? priceUsd / base.priceUsd : 1
  const capOf = (value) => (Number.isFinite(value) ? Math.round(value * ratio) : value)
  const volumeUsd = volumeOn(key, base, day)

  const snapshot = {
    ...base,
    priceUsd,
    change: changesOn(key, base, day),
    liquidityUsd: poolsOn(key, own, day),
    txns: tradesOn(key, base, day),
    volumeUsd,
    marketCapUsd: capOf(base.marketCapUsd),
    fdvUsd: capOf(base.fdvUsd),
    usualVolume: usualDayOn(base.usualVolume, volumeUsd),
    sampleMonth: sampleMonthOn(key, base, day),
    sources: shiftSources(base.sources, by),
    fetchedAt: base.fetchedAt + by
  }

  const history = historyOn({ key, input, base: own, day, now: FIXTURE_NOW + by })

  return {
    ...input,
    snapshot,
    holding: withValue(input.holding, priceUsd, OWN_PRICES[key]?.amount),
    history,
    now: FIXTURE_NOW + by
  }
}

// The sample coins that move from day to day.
export const MOVING_SAMPLES = Object.keys(TEMPERS)
