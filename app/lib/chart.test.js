import { describe, expect, it } from 'vitest'
import { chartDrawOf, chartOf, endingAt } from '@/app/lib/chart'
import { windowedPointsOf } from '@/app/lib/coingecko/chart'
import { fixture } from '@/app/lib/coingecko/fixtures'
import { candlesOf } from '@/app/lib/coingecko/parse'

// Recorded on 2026-12-08 from SOL's SOL / USDC Orca pool: 90 daily and 96 quarter hour candles,
// the newest starting at 12:30. The bag showed SOL at $59.44 that day.
const NOW = Date.parse('2026-12-08T12:30:00Z')
const HOUR = 60 * 60 * 1000
const SEEN = NOW + 5 * 60 * 1000
const DAY = 24 * HOUR
const SOL_PRICE = 59.44
const BOX = { width: 100, height: 50 }

const rangeChartOf = (file, spanMs) => {
  const points = windowedPointsOf(candlesOf(fixture(file)), spanMs, NOW)

  return chartOf(endingAt(points, SOL_PRICE, SEEN), BOX)
}

describe('chartOf lows and highs', () => {
  it('uses candle lows and highs, not just closes', () => {
    const points = [
      { t: 0, close: 10, low: 8, high: 12 },
      { t: 1, close: 11, low: 9, high: 15 }
    ]

    const chart = chartOf(points, BOX)

    expect(chart.min).toBe(8)
    expect(chart.max).toBe(15)
    expect(chart.first).toBe(10)
    expect(chart.last).toBe(11)
  })

  it('falls back to the close when a point has no low or high', () => {
    const chart = chartOf([{ t: 0, close: 3 }, { t: 1, close: 5, low: 4 }], BOX)

    expect(chart.min).toBe(3)
    expect(chart.max).toBe(5)
  })

  it('nests the 3 month range around the last day on real SOL candles', () => {
    const day = rangeChartOf('pool-ohlcv-old-minute.json', DAY)
    const months = rangeChartOf('pool-ohlcv-old-day.json', 90 * DAY)

    expect(months.min).toBeLessThanOrEqual(day.min)
    expect(months.max).toBeGreaterThanOrEqual(day.max)
    expect(months.min).toBeCloseTo(52.14, 2)
    expect(day.min).toBeCloseTo(58.57, 2)
  })

  it('ends every range on the same price now', () => {
    const day = rangeChartOf('pool-ohlcv-old-minute.json', DAY)
    const months = rangeChartOf('pool-ohlcv-old-day.json', 90 * DAY)

    expect(day.last).toBe(SOL_PRICE)
    expect(months.last).toBe(SOL_PRICE)
  })
})

describe('endingAt', () => {
  const points = [{ t: 0, close: 1 }, { t: HOUR, close: 2 }]

  it('adds the price now after the last point', () => {
    expect(endingAt(points, 3, 2 * HOUR)).toEqual([...points, { t: 2 * HOUR, close: 3 }])
  })

  it('keeps the points when the price is unknown or a point is already at now', () => {
    expect(endingAt(points, null, 2 * HOUR)).toEqual(points)
    expect(endingAt(points, 0, 2 * HOUR)).toEqual(points)
    expect(endingAt(points, 3, HOUR)).toEqual(points)
    expect(endingAt([], 3, HOUR)).toEqual([])
  })
})

describe('chartDrawOf', () => {
  const pointsOf = (count) => Array.from({ length: count }, (item, index) => {
    return { t: index, close: 1 }
  })

  it('draws from 10 points, and says why it does not under that', () => {
    expect(chartDrawOf(pointsOf(10))).toEqual({ drawable: true, why: null, line: null })
    expect(chartDrawOf(pointsOf(9))).toEqual({
      drawable: false,
      why: 'fewPoints',
      line: 'Too few trades in this range to draw a line.'
    })

    expect(chartDrawOf(null).drawable).toBe(false)
  })
})
