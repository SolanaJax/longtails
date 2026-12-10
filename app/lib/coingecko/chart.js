import { chartDrawOf } from '@/app/lib/chart'
import { DAY, HOUR, MINUTE } from '@/app/lib/format'
import { isNotFound, orNull } from '@/app/lib/coingecko/client'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import {
  fetchCoinPriceChart,
  fetchPoolOhlcv,
  fetchTokenPools
} from '@/app/lib/coingecko/endpoints'
import {
  candlesOf,
  coinPricePointsOf,
  isSanePool,
  tokenPoolsOf
} from '@/app/lib/coingecko/parse'
import { PRIORITY } from '@/app/lib/coingecko/queue'

// Someone is looking at the chart right now, so it goes ahead of background detail calls.
const CHART_CALL = { priority: PRIORITY.market }

// Chart ranges the UI can ask for, the candles that cover each one, how long the range is, and
// the coin's own price chart that can stand in for a pool that is too young (`coin`, with the
// step its prices are thinned to). The last hour has no stand-in: a pool that young still has it.
const RANGES = {
  '1h': {
    timeframe: 'minute',
    aggregate: 1,
    limit: 60,
    spanMs: HOUR,
    coin: null
  },
  '24h': {
    timeframe: 'minute',
    aggregate: 15,
    limit: 96,
    spanMs: DAY,
    coin: { days: 1, stepMs: 15 * MINUTE }
  },
  '7d': {
    timeframe: 'hour',
    aggregate: 1,
    limit: 168,
    spanMs: 7 * DAY,
    coin: { days: 7, stepMs: HOUR }
  },
  '30d': {
    timeframe: 'hour',
    aggregate: 4,
    limit: 180,
    spanMs: 30 * DAY,
    coin: { days: 30, stepMs: 4 * HOUR }
  },
  '90d': {
    timeframe: 'day',
    aggregate: 1,
    limit: 90,
    spanMs: 90 * DAY,
    coin: { days: 90, interval: 'daily', stepMs: DAY }
  }
}

export const CHART_RANGES = Object.keys(RANGES)

// The stand-in pool is picked once per token, for the longest range, so every range borrows from
// the same pool. BRUV's month came from a pool with $1.27 in it, priced well over its own pool.
const LONGEST_SPAN_MS = Math.max(...Object.values(RANGES).map((range) => range.spanMs))

const HISTORY_POOL_MIN_USD = 1_000

// On 2026-12-08 SOL's top pool was a KAS / SOL pool 15 hours old: 12 candles for '24h' and 2
// for '90d'. A chart that covers less than half its range, or has less than half its candles,
// looks for a source with more history.
const THIN_SHARE = 0.5

const spanOf = (points) => (points.length < 2 ? 0 : points.at(-1).t - points[0].t)

const isThin = (points, range) => {
  const short = spanOf(points) < THIN_SHARE * range.spanMs
  const few = points.length < THIN_SHARE * range.limit

  return short || few
}

// Longer history wins, then more points.
const isBetter = (next, best) => {
  if (!next || next.points.length < 2) return false

  const [nextSpan, bestSpan] = [spanOf(next.points), spanOf(best.points)]

  return nextSpan > bestSpan || (nextSpan === bestSpan && next.points.length > best.points.length)
}

const daysOf = (points) => (points.length < 2 ? null : Math.round(spanOf(points) / DAY * 10) / 10)

const answerOf = ({ points, from, pool, endpoint }) => ({
  points,
  failed: false,
  days: daysOf(points),
  from,
  pool,
  endpoint,
  ...chartDrawOf(points)
})

const failedAnswer = (pool) => ({
  points: [],
  failed: true,
  days: null,
  from: 'pool',
  pool,
  endpoint: ENDPOINTS.poolOhlcv,
  drawable: false,
  why: null,
  line: null
})

/**
 * The points inside the range's own window, the last `spanMs` up to now. Candles only exist
 * when there are trades, so 96 of them for '24h' went back 37 hours on JUP. When the window
 * has under 2 points, the last close before it starts the window: nothing traded in between,
 * so that was still the price.
 */
export const windowedPointsOf = (points, spanMs, now) => {
  const start = now - spanMs
  const isInside = (point) => point.t >= start
  const inside = points.filter(isInside)
  if (inside.length >= 2) return inside

  const before = points.findLast((point) => point.t < start)

  return before ? [{ t: start, close: before.close }, ...inside] : inside
}

// A pool Coingecko does not know (404) has no candles: that is an empty chart, so the stand-ins
// get their turn and "Try again" is not offered for a call that would only fail the same way.
const noCandles = (error) => {
  if (isNotFound(error)) return { body: null }

  return null
}

const poolCandlesOf = async (pool, range, token) => {
  const candles = { ...range, token, ttlKind: 'chart' }
  const response = await fetchPoolOhlcv(pool, candles, CHART_CALL).catch(noCandles)

  return response ? windowedPointsOf(candlesOf(response.body), range.spanMs, Date.now()) : null
}

const byReserve = (a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0)

const byCreatedAt = (a, b) => a.createdAt - b.createdAt

const hasCreatedAt = (pool) => pool.createdAt !== null

/**
 * The token's pool to borrow history from, or null: another sane pool of the same token that
 * was there for the whole range, the one with the most money in it, else the oldest one.
 * `body` is a tokens/{address}/pools answer.
 */
export const historyPoolOf = ({ body, token, asked, spanMs, now }) => {
  const isOther = (pool) => pool.address !== asked
  const isSane = (pool) => isSanePool(pool, { liquidityUsd: null })
  const holdsMoney = (pool) => (pool.reserveUsd ?? 0) >= HISTORY_POOL_MIN_USD
  const wasThere = (pool) => pool.createdAt <= now - spanMs

  const pools = tokenPoolsOf(body, token)
    .filter(isOther)
    .filter(isSane)
    .filter(holdsMoney)
    .filter(hasCreatedAt)

  const oldEnough = pools.filter(wasThere).sort(byReserve)

  return oldEnough[0] ?? [...pools].sort(byCreatedAt)[0] ?? null
}

const otherPoolAnswerOf = async ({ pool, range, token }) => {
  const response = await orNull(fetchTokenPools(token, CHART_CALL))
  const now = Date.now()
  const spanMs = LONGEST_SPAN_MS
  const other = historyPoolOf({ body: response?.body, token, asked: pool, spanMs, now })
  if (!other) return null

  const points = await poolCandlesOf(other.address, range, token)
  if (!points) return null

  return answerOf({ points, from: 'otherPool', pool: other.address, endpoint: ENDPOINTS.poolOhlcv })
}

/**
 * Prices thinned to one per `stepMs`, the last of each step, newest `limit` kept: a coin chart
 * has 288 prices for a day and 720 for 30 days, more than the pool candles it stands in for.
 */
export const thinnedPointsOf = (points, stepMs, limit) => {
  const steps = new Map(points.map((point) => [Math.floor(point.t / stepMs), point]))

  return [...steps.values()].slice(-limit)
}

const coinAnswerOf = async ({ coinId, range }) => {
  const response = await orNull(fetchCoinPriceChart(coinId, range.coin, CHART_CALL))
  if (!response) return null

  const prices = coinPricePointsOf(response.body)
  const thinned = thinnedPointsOf(prices, range.coin.stepMs, range.limit)
  const points = windowedPointsOf(thinned, range.spanMs, Date.now())

  return answerOf({ points, from: 'coin', pool: null, endpoint: ENDPOINTS.coinChart })
}

// The other pool first: its list is usually still cached from the habitat build. Then the
// coin's own chart, for a listed coin.
const standInsOf = ({ pool, range, token, coinId }) => [
  token ? () => otherPoolAnswerOf({ pool, range, token }) : null,
  coinId ? () => coinAnswerOf({ coinId, range }) : null
].filter(Boolean)

const scaledBy = (scale) => (point) => {
  const scaled = { ...point, close: point.close * scale }
  if (Number.isFinite(point.low)) scaled.low = point.low * scale
  if (Number.isFinite(point.high)) scaled.high = point.high * scale

  return scaled
}

/**
 * What the stand-in's prices are multiplied by so its last point before the pool's own first
 * one meets that point: 1 when they already meet, or when there is nothing to join.
 */
export const joinScaleOf = (before, own) => {
  const join = before.at(-1)
  const meets = !join || !own[0] || join.close <= 0 || join.close === own[0].close

  return meets ? 1 : own[0].close / join.close
}

/**
 * A stand-in's prices from before the pool's own first point, then the pool's own: so a short
 * range drawn from the pool and a longer one that borrows show the same prices where they
 * overlap, and the shorter range's low and high sit inside the longer one's. Another pool or the
 * coin's chart can sit at another price: MeiMei's other pool said $0.00003013 next to its own
 * $0.0004362 and drew a cliff (a tester). So the borrowed part is scaled to meet the pool's
 * own first point (joinScaleOf): one line never jumps from one market's price to another's.
 */
const stitchOf = (standIn, own) => {
  const ownStart = own[0]?.t ?? Infinity
  const isBefore = (point) => point.t < ownStart
  const before = standIn.filter(isBefore)
  const scale = joinScaleOf(before, own)

  return { points: [...before.map(scaledBy(scale)), ...own], scaled: scale !== 1 }
}

export const stitchedPointsOf = (standIn, own) => stitchOf(standIn, own).points

const stitchedAnswerOf = (standIn, first) => {
  if (!standIn) return null

  const { points, scaled } = stitchOf(standIn.points, first.points)

  return { ...answerOf({ ...standIn, points }), ownFrom: first.points[0]?.t ?? null, scaled }
}

const bestOf = async (first, standIns) => {
  let best = first

  for (const load of standIns) {
    if (!isThin(best.points, best.range)) break

    const next = stitchedAnswerOf(await load(), first)
    if (isBetter(next, best)) best = { ...next, range: best.range }
  }

  const { range, ...answer } = best

  return answer
}

/**
 * Closing prices in USD, oldest first, and whether the call failed, so an empty chart can be
 * told apart from a failed one. Pass `token` (a mint address) when that token is the quote
 * side of the pool, so the prices are for it and not for the other token.
 * When the pool's chart covers less than half the range (a young pool), and `token` or
 * `coinId` is given, it borrows a longer history: another pool of the same token that was
 * there for the range, else the coin's own price chart (`coinId`, a listed coin, not on the
 * keyless plan). Only when someone opens the chart.
 * A borrowed chart keeps the pool's own points and takes the stand-in's only from before them,
 * scaled to meet the pool's own first point (stitchedPointsOf). `ownFrom` says when the pool's
 * own start (null when it has none), and `scaled` whether the borrowed part was moved to meet.
 * The stand-in pool is the same for every range, and must hold $1,000 or more.
 * `days` is how many days the points cover (one decimal, null under 2 points), `from` where
 * they came from ('pool' the pool asked, 'otherPool', 'coin'), `pool` the pool they came from
 * (null for the coin), `endpoint` the Coingecko path that answered. `drawable`, `why` and
 * `line` say whether there are enough points to draw (chartDrawOf in app/lib/chart.js).
 * With `reach` (the chart route), the answer also says which ranges draw (`drawableRanges`, keys
 * of CHART_RANGES, the one asked in when it draws), and when none does `line` is NO_RANGE_LINE.
 * Null when the call failed.
 * @param {string} poolAddress
 * @param {'1h'|'24h'|'7d'|'30d'|'90d'} timeframe
 * @param {{ token?: string, coinId?: string, reach?: boolean }} [options]
 * @returns {Promise<{ points: { t: number, close: number }[], failed: boolean,
 *   days: number|null, from: 'pool'|'otherPool'|'coin', pool: string|null, endpoint: string,
 *   drawable: boolean, why: 'fewPoints'|null, line: string|null, ownFrom?: number|null,
 *   scaled?: boolean, drawableRanges?: string[]|null }>}
 */
const rangeChartOf = async (poolAddress, timeframe, { token, coinId }) => {
  if (!poolAddress) return answerOf({ points: [], from: 'pool', pool: null, endpoint: null })

  const range = RANGES[timeframe] ?? RANGES['24h']
  const points = await poolCandlesOf(poolAddress, range, token)
  if (!points) return failedAnswer(poolAddress)

  const first = answerOf({ points, from: 'pool', pool: poolAddress, endpoint: ENDPOINTS.poolOhlcv })
  const standIns = range.coin ? standInsOf({ pool: poolAddress, range, token, coinId }) : []

  return bestOf({ ...first, range }, standIns)
}

export const NO_RANGE_LINE = 'Too few trades in any range to draw a price line.'

// The ranges that draw: TROLY's Price row drew none of the five (a tester), so the sheet
// can say so once instead of a range switch that shows nothing. Asked also when the range asked
// draws: MeiMei's 24h drew, so the answer said nothing and the sheet offered 1H, which had 5
// points and said "Too few trades" once tapped.
const withReachOf = async (answer, poolAddress, timeframe, sources) => {
  if (answer.failed) return { ...answer, drawableRanges: null }

  const others = CHART_RANGES.filter((key) => key !== timeframe)
  const charts = await Promise.all(others.map((key) => rangeChartOf(poolAddress, key, sources)))
  const drawn = new Map(others.map((key, index) => [key, charts[index].drawable]))
  const isDrawn = (key) => (key === timeframe ? answer.drawable : drawn.get(key))
  const drawableRanges = CHART_RANGES.filter(isDrawn)
  const line = drawableRanges.length === 0 ? NO_RANGE_LINE : answer.line

  return { ...answer, drawableRanges, line }
}

export const loadPriceChart = async (poolAddress, timeframe = '24h', options = {}) => {
  const { token = null, coinId = null, reach = false } = options
  const sources = { token, coinId }
  const answer = await rangeChartOf(poolAddress, timeframe, sources)

  return reach && poolAddress
    ? withReachOf(answer, poolAddress, timeframe, sources)
    : answer
}

/**
 * Closing prices in USD, oldest first. Empty when the pool is unknown or the call fails.
 * @param {string} poolAddress
 * @param {'1h'|'24h'|'7d'|'30d'|'90d'} timeframe
 * @param {{ token?: string, coinId?: string }} [options]
 * @returns {Promise<{ t: number, close: number }[]>}
 */
export const getPriceChart = async (poolAddress, timeframe = '24h', options = {}) => {
  const { points } = await loadPriceChart(poolAddress, timeframe, options)

  return points
}
