import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetClient } from '@/app/lib/coingecko/client'
import { fixture, mockFetch, ok } from '@/app/lib/coingecko/fixtures'
import { chartOf } from '@/app/lib/chart'
import {
  NO_RANGE_LINE,
  historyPoolOf,
  loadPriceChart,
  stitchedPointsOf,
  thinnedPointsOf,
  windowedPointsOf
} from '@/app/lib/coingecko/chart'

// Recorded on 2026-12-08. SOL's top pool was KAS / SOL, made 15 hours before: 12 candles for
// '24h' and 2 for '90d'. The SOL / USDC Orca pool had all 96 and 90.
const SOL = 'So11111111111111111111111111111111111111112'
const YOUNG_POOL = 'CXLbHMCgPz3UAe9WV64N1yGxQpxpFeZjQMVaqS14XBph'
const OLD_POOL = 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE'
const NOW = Date.parse('2026-12-08T12:30:00Z')
const DAY = 24 * 60 * 60 * 1000

const COIN_CHART = '/coins/wrapped-solana/market_chart'

const POOLS_ROUTE = {
  url: `/tokens/${ SOL }/pools`,
  respond: ok(fixture('token-pools-sol-young.json'))
}

const ohlcvRoute = (pool, unit, age) => ({
  url: `/pools/${ pool }/ohlcv/${ unit }`,
  respond: ok(fixture(`pool-ohlcv-${ age }-${ unit }.json`))
})

const routes = ({ pools = true } = {}) => [
  ohlcvRoute(YOUNG_POOL, 'minute', 'young'),
  ohlcvRoute(YOUNG_POOL, 'day', 'young'),
  ohlcvRoute(OLD_POOL, 'minute', 'old'),
  ohlcvRoute(OLD_POOL, 'day', 'old'),
  { url: COIN_CHART, respond: ok(fixture('coin-chart-sol-90d.json')) },
  ...(pools ? [POOLS_ROUTE] : [])
]

const usePlan = (key, plan) => {
  vi.stubEnv('COINGECKO_API_KEY', key)
  vi.stubEnv('COINGECKO_API_PLAN', plan)
}

const isCoinCall = (call) => call.url.includes(COIN_CHART)

beforeEach(() => {
  resetClient({ gapMs: 0, backoffMs: 1 })
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  usePlan('test-key', 'pro')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('loadPriceChart on a young pool', () => {
  it('borrows the 24 hours of an older pool of the same token, up to its own', async () => {
    const { calls } = mockFetch(routes())

    const own = await loadPriceChart(YOUNG_POOL, '1h', { token: SOL })
    const chart = await loadPriceChart(YOUNG_POOL, '24h', { token: SOL })
    const isOwn = (point) => point.t >= chart.ownFrom

    expect(chart).toMatchObject({ failed: false, days: 0.9, from: 'otherPool', pool: OLD_POOL })
    expect(chart.points.length).toBeGreaterThan(40)
    expect(chart.points.filter(isOwn).length).toBeGreaterThanOrEqual(own.points.length)
    expect(chart.endpoint).toBe('/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}')
    expect(calls[0].url).toContain(`/pools/${ YOUNG_POOL }/ohlcv/minute`)
    expect(calls.at(-1).url).toContain(`/pools/${ OLD_POOL }/ohlcv/minute`)
    expect(calls.at(-1).url).toContain(`token=${ SOL }`)
    expect(calls.some(isCoinCall)).toBe(false)
  })

  it('borrows 90 days of daily candles, and says how many days they hold', async () => {
    mockFetch(routes())

    const chart = await loadPriceChart(YOUNG_POOL, '90d', { token: SOL, coinId: 'wrapped-solana' })

    expect(chart).toMatchObject({ days: 89, from: 'otherPool', pool: OLD_POOL })
    expect(chart.points).toHaveLength(90)
    expect(chart.points[0].t).toBeLessThan(chart.points[89].t)
  })

  it('uses the coin\'s own price chart when no other pool has the history', async () => {
    const { calls } = mockFetch(routes({ pools: false }))

    const chart = await loadPriceChart(YOUNG_POOL, '90d', { token: SOL, coinId: 'wrapped-solana' })

    expect(chart).toMatchObject({ failed: false, from: 'coin', pool: null, days: 89 })
    expect(chart.endpoint).toBe('/coins/{id}/market_chart')
    expect(chart.points).toHaveLength(90)

    const coinCall = calls.find(isCoinCall)

    expect(coinCall.url).toContain('days=90')
    expect(coinCall.url).toContain('interval=daily')
  })

  it('keeps the young pool\'s chart when nothing has more history', async () => {
    mockFetch(routes({ pools: false }))

    const chart = await loadPriceChart(YOUNG_POOL, '90d', { token: SOL })

    expect(chart).toMatchObject({ failed: false, days: 1, from: 'pool', pool: YOUNG_POOL })
    expect(chart.points).toHaveLength(2)
  })

  it('makes no extra call for a pool with the whole range', async () => {
    const { calls } = mockFetch(routes())

    const chart = await loadPriceChart(OLD_POOL, '90d', { token: SOL, coinId: 'wrapped-solana' })

    expect(chart).toMatchObject({ days: 89, from: 'pool', pool: OLD_POOL })
    expect(calls).toHaveLength(1)
  })

  it('never borrows for the last hour', async () => {
    const { calls } = mockFetch(routes())

    await loadPriceChart(YOUNG_POOL, '1h', { token: SOL, coinId: 'wrapped-solana' })

    expect(calls).toHaveLength(1)
  })

  it('skips the coin chart on the keyless plan', async () => {
    usePlan('', '')
    const { calls } = mockFetch(routes({ pools: false }))

    const chart = await loadPriceChart(YOUNG_POOL, '90d', { token: SOL, coinId: 'wrapped-solana' })

    expect(chart.from).toBe('pool')
    expect(calls.some(isCoinCall)).toBe(false)
  })
})

describe('loadPriceChart on a pool Coingecko does not know', () => {
  const UNKNOWN_POOL = 'Unknown1111111111111111111111111111111111111'

  it('answers an empty chart, not a failed one, and tries the coin chart', async () => {
    const { calls } = mockFetch(routes({ pools: false }))

    const chart = await loadPriceChart(UNKNOWN_POOL, '90d', { coinId: 'wrapped-solana' })

    expect(chart).toMatchObject({ failed: false, from: 'coin' })
    expect(calls.some(isCoinCall)).toBe(true)
  })

  it('answers no points when there is nothing to borrow from', async () => {
    mockFetch(routes({ pools: false }))

    const chart = await loadPriceChart(UNKNOWN_POOL, '24h')

    expect(chart).toMatchObject({ failed: false, points: [], from: 'pool' })
  })

  it('still fails when Coingecko does not answer', async () => {
    mockFetch([{ url: '/ohlcv/', respond: () => ({ status: 500, body: {} }) }])

    const chart = await loadPriceChart(UNKNOWN_POOL, '24h')

    expect(chart.failed).toBe(true)
  })
})

describe('historyPoolOf', () => {
  const body = fixture('token-pools-sol-young.json')
  const pick = (spanMs) => historyPoolOf({ body, token: SOL, asked: YOUNG_POOL, spanMs, now: NOW })

  it('picks the pool with the most money of those there for the whole range', () => {
    expect(pick(DAY).address).toBe(OLD_POOL)
    expect(pick(90 * DAY).address).toBe(OLD_POOL)
  })

  // Without the Orca pool, the 15 hour old KAS / SOL pool holds more money than any pool that
  // was there for the whole day, when the chart asked for is another pool's.
  it('passes over a bigger pool that was not there for the whole range', () => {
    const isNotOld = (pool) => !pool.id.includes(OLD_POOL)
    const others = { ...body, data: body.data.filter(isNotOld) }
    const settings = { body: others, token: SOL, asked: 'AnotherPool', now: NOW }
    const picked = historyPoolOf({ ...settings, spanMs: DAY })

    expect(picked.address).not.toBe(YOUNG_POOL)
    expect(picked.createdAt).toBeLessThanOrEqual(NOW - DAY)
  })

  it('never picks the pool asked, a fake big pool or another token\'s pool', () => {
    const settings = { body, token: SOL, now: NOW, spanMs: DAY }

    expect(historyPoolOf({ ...settings, asked: OLD_POOL }).address).not.toBe(OLD_POOL)
    expect(historyPoolOf({ ...settings, asked: OLD_POOL }).reserveUsd).toBeLessThan(100e6)
    expect(historyPoolOf({ ...settings, token: 'Other', asked: YOUNG_POOL })).toBeNull()
  })
})

describe('thinnedPointsOf', () => {
  it('keeps one price per step, the last, and the newest ones', () => {
    const fiveMinutes = Array.from({ length: 288 }, (item, index) => {
      return { t: NOW - DAY + index * 5 * 60 * 1000, close: index }
    })

    const thinned = thinnedPointsOf(fiveMinutes, 15 * 60 * 1000, 96)

    expect(thinned).toHaveLength(96)
    expect(thinned.at(-1).close).toBe(287)
    expect(thinnedPointsOf(fiveMinutes, 15 * 60 * 1000, 10)).toHaveLength(10)
  })
})

// JUP's 96 candles for '24h' went back about 37 hours: candles only exist when there are trades.
describe('windowedPointsOf', () => {
  const HOUR = 60 * 60 * 1000
  const hoursAgo = (hours, close) => ({ t: NOW - hours * HOUR, close })

  it('keeps only the points of the last 24 hours', () => {
    const points = [hoursAgo(37, 1), hoursAgo(30, 2), hoursAgo(20, 3), hoursAgo(1, 4)]

    expect(windowedPointsOf(points, DAY, NOW)).toEqual([hoursAgo(20, 3), hoursAgo(1, 4)])
  })

  it('starts a quiet window with the last price before it, since nothing traded in between', () => {
    const points = [hoursAgo(37, 1), hoursAgo(30, 2), hoursAgo(1, 4)]

    expect(windowedPointsOf(points, DAY, NOW)).toEqual([hoursAgo(24, 2), hoursAgo(1, 4)])
    expect(windowedPointsOf([hoursAgo(30, 2)], DAY, NOW)).toEqual([hoursAgo(24, 2)])
    expect(windowedPointsOf([], DAY, NOW)).toEqual([])
  })

  // 96 candles 23 minutes apart, newest first as Coingecko sends them: about 37 hours.
  const quietCandles = () => {
    const rows = Array.from({ length: 96 }, (item, index) => {
      const t = Math.floor(NOW / 1000) - index * 23 * 60

      return [t, 1, 1, 1, 100 + index, 10]
    })

    return { data: { attributes: { ohlcv_list: rows } } }
  }

  it('cuts a pool\'s chart to its range when someone opens it', async () => {
    usePlan('test-key', 'pro')
    mockFetch([{ url: `/pools/${ OLD_POOL }/ohlcv/minute`, respond: ok(quietCandles()) }])

    const answer = await loadPriceChart(OLD_POOL, '24h', { token: SOL })
    const isOld = (point) => point.t < NOW - DAY

    expect(answer.points.filter(isOld)).toEqual([])
    expect(answer.days).toBeLessThanOrEqual(1)
  })
})

// Recorded on 2026-12-08. BRUV's own pool ($67K) trades a few times a week; its other pool holds
// $1.27, priced well over it. The month came from that pool, 3 points, with a high over the
// 3 months' high, and the week's low sat under the month's.
describe('loadPriceChart on a quiet coin like BRUV', () => {
  const BRUV = fixture('chart-bruv-dec8.json')
  const RANGE_CALLS = {
    '1h': ['minute', 1],
    '24h': ['minute', 15],
    '7d': ['hour', 1],
    '30d': ['hour', 4],
    '90d': ['day', 1]
  }

  const ohlcvRoutesOf = ([pool, ranges]) => Object.entries(ranges).map(([key, body]) => {
    const [unit, aggregate] = RANGE_CALLS[key]
    const url = new RegExp(`/pools/${ pool }/ohlcv/${ unit }\\?aggregate=${ aggregate }&`)

    return { url, respond: ok(body) }
  })

  const bruvRoutes = () => [
    { url: `/tokens/${ BRUV.mint }/pools`, respond: ok(BRUV.pools) },
    ...Object.entries(BRUV.ohlcv).flatMap(ohlcvRoutesOf)
  ]

  const chartsOf = async () => {
    vi.setSystemTime(BRUV.recordedAt)
    mockFetch(bruvRoutes())

    const keys = Object.keys(RANGE_CALLS)
    const load = (key) => loadPriceChart(BRUV.pool, key, { token: BRUV.mint })
    const answers = await Promise.all(keys.map(load))

    return new Map(keys.map((key, index) => [key, answers[index]]))
  }

  const boxOf = (points) => chartOf(points, { width: 100, height: 50 })

  it('never borrows from a pool with almost nothing in it', async () => {
    const charts = await chartsOf()

    for (const chart of charts.values()) {
      expect(chart.failed).toBe(false)
      expect(chart.pool).toBe(BRUV.pool)
    }
  })

  it('draws no chart from under 10 points, and says why', async () => {
    const charts = await chartsOf()

    for (const chart of charts.values()) {
      const few = chart.points.length < 10

      expect(chart.drawable).toBe(!few)
      expect(chart.why).toBe(few ? 'fewPoints' : null)
      expect(chart.line).toBe(few ? 'Too few trades in this range to draw a line.' : null)
    }

    const drawn = [...charts].filter(([, chart]) => chart.drawable).map(([key]) => key)

    expect(drawn).toEqual(['30d', '90d'])
  })

  it('says which ranges draw, also when the one asked draws, and when none do', async () => {
    vi.setSystemTime(BRUV.recordedAt)
    mockFetch(bruvRoutes())

    const day = await loadPriceChart(BRUV.pool, '24h', { token: BRUV.mint, reach: true })
    const month = await loadPriceChart(BRUV.pool, '30d', { token: BRUV.mint, reach: true })

    expect(day.drawableRanges).toEqual(['30d', '90d'])
    expect(day.line).toBe('Too few trades in this range to draw a line.')
    expect(month.drawableRanges).toEqual(['30d', '90d'])

    // A pool with one trade in 3 months, and no other pool or coin to borrow from.
    const lonely = 'Lone1yPoo1111111111111111111111111111111111'
    const candle = [BRUV.recordedAt / 1000, 1, 1, 1, 1, 5]
    const oneCandle = { data: { attributes: { ohlcv_list: [candle] } } }

    mockFetch([{ url: new RegExp(`/pools/${ lonely }/ohlcv/`), respond: ok(oneCandle) }])

    const none = await loadPriceChart(lonely, '24h', { reach: true })

    expect(none.drawableRanges).toEqual([])
    expect(none.line).toBe(NO_RANGE_LINE)
  })

  it('keeps each range\'s low and high inside every longer range\'s', async () => {
    const charts = await chartsOf()
    const boxes = [...charts.values()].map((chart) => boxOf(chart.points)).filter(Boolean)

    expect(boxes.length).toBeGreaterThanOrEqual(3)

    boxes.forEach((box, index) => {
      for (const longer of boxes.slice(index + 1)) {
        expect(box.min).toBeGreaterThanOrEqual(longer.min)
        expect(box.max).toBeLessThanOrEqual(longer.max)
      }
    })
  })
})

describe('stitchedPointsOf', () => {
  it('takes the stand-in only from before the pool\'s own first point', () => {
    const standIn = [{ t: 1, close: 5 }, { t: 2, close: 6 }, { t: 3, close: 9 }]
    const own = [{ t: 3, close: 6 }, { t: 4, close: 8 }]

    expect(stitchedPointsOf(standIn, own).map((point) => point.close)).toEqual([5, 6, 6, 8])
    expect(stitchedPointsOf(standIn, [])).toEqual(standIn)
  })

  // A tester, MeiMei's 1D: one point from another pool at $0.00003013, then its own pool
  // from $0.0004362. The line fell off a cliff, and the 1D low sat under the 1W low.
  it('scales the stand-in to meet the pool\'s own first point, lows and highs too', () => {
    const standIn = [
      { t: 1, close: 0.00002, low: 0.000019, high: 0.000021 },
      { t: 2, close: 0.00003013 },
      { t: 5, close: 0.00003 }
    ]

    const own = [{ t: 3, close: 0.0004362 }, { t: 4, close: 0.000446 }]
    const points = stitchedPointsOf(standIn, own)
    const scale = 0.0004362 / 0.00003013

    expect(points.map((point) => point.t)).toEqual([1, 2, 3, 4])
    expect(points[1].close).toBeCloseTo(0.0004362, 12)
    expect(points[0].close).toBeCloseTo(0.00002 * scale, 12)
    expect(points[0].low).toBeCloseTo(0.000019 * scale, 12)
    expect(points[0].high).toBeCloseTo(0.000021 * scale, 12)
    expect(Math.min(...points.map((point) => point.close))).toBeGreaterThan(0.0002)
  })
})
