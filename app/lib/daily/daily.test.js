import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetClient } from '@/app/lib/coingecko/client'
import { mockFetch, ok } from '@/app/lib/coingecko/fixtures'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import MONTHS from '@/app/lib/daily/months.json'
import {
  BUNDLED_NUMBERS,
  DAILY_COINS,
  DAILY_DAYS,
  DAILY_FIRST_DAY,
  DAILY_REVEAL_LINE,
  bundledDailyOf,
  dailyDayOf,
  dailyNumberOf,
  dailyPickOf,
  dailyRevealOf,
  indexedOf
} from '@/app/lib/daily'
import { dailyMonthOf, liveDailyOf, resetDaily } from '@/app/lib/daily/live'
import { BACKING, backingOf } from '@/app/lib/pet/engine/backing'

const NOW = Date.parse('2026-12-09T12:00:00Z')
const DAY = 24 * 60 * 60 * 1000
const WEEK = 7
const MOST_IN_A_WEEK = 2

const isPositivePrice = (price) => Number.isFinite(price) && price > 0

const timeOf = (day) => Date.parse(`${ day }T00:00:00Z`)

// Coingecko's daily chart for the pick's coin: one point at 00:00 UTC a day, the month's prices
// on its days, and a price on the days around it.
const chartOf = (pick, prices, { skip = null } = {}) => {
  const before = Array.from({ length: 5 }, (_, index) => {
    return [timeOf(pick.from) - (5 - index) * DAY, 1]
  })

  const month = pick.days.map((day, index) => [timeOf(day), prices[index]])
  const kept = month.filter((_, index) => index !== skip)

  return { prices: [...before, ...kept, [NOW, 2]] }
}

const serve = (pick, body) => {
  return mockFetch([{ url: `/coins/${ pick.coin.coinId }/market_chart`, respond: ok(body) }])
}

const usePlan = (key, plan) => {
  vi.stubEnv('COINGECKO_API_KEY', key)
  vi.stubEnv('COINGECKO_API_PLAN', plan)
}

beforeEach(() => {
  resetClient({ gapMs: 0, backoffMs: 1 })
  resetDaily()
  usePlan('test-key', 'pro')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('the daily pick', () => {
  it('counts from day 1 and refuses a day before it', () => {
    expect(DAILY_FIRST_DAY).toBe('2026-12-01')
    expect(dailyNumberOf('2026-12-01')).toBe(1)
    expect(dailyNumberOf('2026-12-09')).toBe(9)
    expect(dailyNumberOf('2027-01-01')).toBe(32)
    expect(dailyNumberOf('2026-11-30')).toBeNull()
    expect(dailyNumberOf('soon')).toBeNull()
    expect(dailyDayOf(32)).toBe('2027-01-01')
  })

  it('is the same for the same number, every time', () => {
    const numbers = Array.from({ length: 200 }, (_, index) => index + 1)

    for (const number of numbers) {
      expect(dailyPickOf(number)).toEqual(dailyPickOf(number))
    }
  })

  it('never picks a stablecoin or a staking token', () => {
    const isBacked = (coin) => {
      const backing = backingOf({ coinId: coin.coinId })

      return isStablecoin(coin.mint, coin.coinId) || backing === BACKING.staking
    }

    expect(DAILY_COINS.length).toBeGreaterThanOrEqual(10)
    expect(DAILY_COINS.filter(isBacked)).toEqual([])
    expect(DAILY_COINS.map((coin) => coin.symbol)).not.toContain('USDC')
    expect(DAILY_COINS.map((coin) => coin.symbol)).not.toContain('JitoSOL')
  })

  it('spreads out: no coin more than twice in any 7 days in a row', () => {
    const symbols = Array.from({ length: 400 }, (_, index) => dailyPickOf(index + 1).coin.symbol)

    for (let start = 0; start + WEEK <= symbols.length; start++) {
      const week = symbols.slice(start, start + WEEK)
      const most = Math.max(...week.map((symbol) => week.filter((s) => s === symbol).length))

      expect(most).toBeLessThanOrEqual(MOST_IN_A_WEEK)
    }
  })

  it('picks 30 days in a row inside the 12 months before day 1', () => {
    for (let number = 1; number <= 400; number++) {
      const { from, to, days } = dailyPickOf(number)

      expect(days).toHaveLength(DAILY_DAYS)
      expect(days[0]).toBe(from)
      expect(days.at(-1)).toBe(to)
      expect((timeOf(to) - timeOf(from)) / DAY).toBe(DAILY_DAYS - 1)
      expect(from >= '2025-12-01').toBe(true)
      expect(to <= '2026-11-30').toBe(true)
    }
  })

  it('spreads the windows over the year', () => {
    const froms = new Set(Array.from({ length: 60 }, (_, index) => dailyPickOf(index + 1).from))

    expect(froms.size).toBeGreaterThan(40)
  })

  it('scales the month so day 1 is $1.00', () => {
    expect(indexedOf([0.5, 1, 0.25])).toEqual([1, 2, 0.5])
    expect(indexedOf([0, 1])).toEqual([])
    expect(indexedOf([])).toEqual([])
  })
})

describe('the bundled months', () => {
  it('holds numbers 1 to 60, each a whole month of the picked coin', () => {
    const numbers = Array.from({ length: 60 }, (_, index) => index + 1)

    expect(BUNDLED_NUMBERS.slice(0, 60)).toEqual(numbers)

    for (const number of numbers) {
      const pick = dailyPickOf(number)
      const saved = MONTHS[number]

      expect(saved.symbol).toBe(pick.coin.symbol)
      expect(saved.from).toBe(pick.from)
      expect(saved.to).toBe(pick.to)
      expect(saved.prices).toHaveLength(DAILY_DAYS)
      expect(saved.prices.every(isPositivePrice)).toBe(true)
    }
  })

  it('answers in the shape /api/daily sends', () => {
    const answer = bundledDailyOf(9)

    expect(Object.keys(answer).sort()).toEqual(
      ['coin', 'day', 'from', 'number', 'prices', 'source', 'to'].sort()
    )

    expect(Object.keys(answer.coin).sort()).toEqual(['mint', 'name', 'symbol'])
    expect(answer).toMatchObject({ number: 9, day: '2026-12-09', source: 'bundled' })
    expect(bundledDailyOf(100_000)).toBeNull()
  })

  it('equals the live answer for the same number', async () => {
    for (const number of [1, 9, 31, 60]) {
      const bundled = bundledDailyOf(number)
      const pick = dailyPickOf(number)
      serve(pick, chartOf(pick, bundled.prices))

      const live = await liveDailyOf(number, NOW)

      expect(live).toEqual({ ...bundled, source: 'live' })
    }
  })

  it('never takes a month with a day missing', async () => {
    const pick = dailyPickOf(9)
    serve(pick, chartOf(pick, bundledDailyOf(9).prices, { skip: 12 }))

    expect(await liveDailyOf(9, NOW)).toBeNull()
  })

  it('falls back to the bundled month with no key or a failed call', async () => {
    usePlan('', '')
    expect(await dailyMonthOf(9)).toEqual(bundledDailyOf(9))

    usePlan('test-key', 'pro')
    mockFetch([])
    expect(await dailyMonthOf(10)).toEqual(bundledDailyOf(10))
  })
})

describe('the reveal', () => {
  it('names the coin, the dates and the real first and last price', () => {
    const answer = {
      coin: { symbol: 'BONK', name: 'Bonk', mint: 'x' },
      from: '2025-11-03',
      to: '2025-12-02',
      prices: [0.00002, 0.000025, 0.00003]
    }

    const reveal = dailyRevealOf(answer)

    expect(reveal.title).toBe('This was BONK')
    expect(reveal.dates).toBe('3 Nov to 2 Dec 2025')
    expect(reveal.line).toMatch(/^Bonk \(BONK\), 3 Nov to 2 Dec 2025: from \$.+ to \$.+\.$/)
    expect(reveal.honest).toBe(DAILY_REVEAL_LINE)
    expect(DAILY_REVEAL_LINE).toBe('A past month says nothing about the next one.')
  })

  it('prints the first and last price with the same digits', () => {
    const revealOf = (prices) => {
      const answer = {
        coin: { symbol: 'BONK', name: 'Bonk', mint: 'x' },
        from: '2025-11-03',
        to: '2025-12-02',
        prices
      }

      return dailyRevealOf(answer).line.match(/from (\S+) to (\S+)\.$/).slice(1)
    }

    const [first, last] = revealOf([0.0000201, 0.0000203])

    expect(first).not.toBe(last)
    expect(revealOf([0.0172, 0.01716])).toEqual(['$0.01720', '$0.01716'])
  })

  it('never says the plan wins more often', () => {
    const reveal = dailyRevealOf(bundledDailyOf(1))
    const words = Object.values(reveal).join(' ')

    expect(words).not.toMatch(/more often|usually wins|always wins|better way/i)
  })
})
