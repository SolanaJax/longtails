import { describe, expect, it } from 'vitest'
import { backtestLineOf, backtestOf, leftOutLineOf } from '@/app/lib/basket/backtest'

const DAY = 24 * 60 * 60 * 1000

const pointsOf = (closes) => closes.map((close, index) => ({ t: index * DAY, close }))

const flat = (price, days = 30) => pointsOf(Array(days).fill(price))

const testOf = (points, amountUsd, every) => {
  return backtestOf({ series: [{ mint: 'a', points }], amountUsd, every })
}

describe('backtestOf', () => {
  it('is worth what went in on flat prices', () => {
    const test = testOf(flat(2), 10, 'day')

    expect(test.inUsd).toBe(300)
    expect(test.worthUsd).toBeCloseTo(300, 6)
    expect(test).toMatchObject({ used: 1, leftOut: 0, meals: 30 })
  })

  it('buys at each meal day\'s close and values the coins at the last close', () => {
    // Weekly meals on days 0, 7, 14, 21 and 28 of a price that doubles from day 14 on.
    const closes = Array(30).fill(1).map((price, day) => (day >= 14 ? 2 : price))
    const test = testOf(pointsOf(closes), 10, 'week')

    // 10 + 10 coins at $1, then 5 + 5 + 5 at $2: 35 coins worth $70.
    expect(test.inUsd).toBe(50)
    expect(test.worthUsd).toBeCloseTo(70, 6)
  })

  it('splits each meal over the pets with 30 days of prices and counts the rest', () => {
    const series = [
      { mint: 'a', points: flat(1) },
      { mint: 'b', points: flat(4, 12) },
      { mint: 'c', points: null },
      { mint: 'd', points: flat(3) }
    ]

    const test = backtestOf({ series, amountUsd: 10, every: 'day' })

    expect(test).toMatchObject({ used: 2, leftOut: 2, inUsd: 300 })
    expect(test.worthUsd).toBeCloseTo(300, 6)
  })

  it('uses only the last 30 days of a longer chart', () => {
    const closes = [...Array(60).fill(100), ...Array(30).fill(1)]
    const test = testOf(pointsOf(closes), 5, 'day')

    expect(test.worthUsd).toBeCloseTo(150, 6)
  })

  it('has no answer with no prices', () => {
    expect(testOf([], 10, 'day')).toBe(null)
    expect(backtestOf({ series: [], amountUsd: 10, every: 'day' })).toBe(null)
    expect(testOf(flat(0), 10, 'day')).toBe(null)
  })
})

describe('the words', () => {
  it('says what went in and what it is worth now', () => {
    const test = { inUsd: 300, worthUsd: 287.4, used: 4, leftOut: 1, meals: 30 }

    expect(backtestLineOf(test, 'day')).toBe('Fed every day for 30 days: $300 in, worth $287 now.')
    expect(backtestLineOf({ ...test, inUsd: 50 }, 'week')).toMatch(/^Fed every week for 30 days/)
    expect(leftOutLineOf(test)).toBe('1 pet left out, too few days of prices.')
    expect(leftOutLineOf({ ...test, leftOut: 0 })).toBe(null)
    expect(backtestLineOf(null, 'day')).toBe(null)
  })

  it('never says which way prices go or what to do', () => {
    const line = backtestLineOf({ inUsd: 300, worthUsd: 400, used: 1, leftOut: 0 }, 'day')

    expect(line).not.toMatch(/beat|protect|go up|goes up|buy|sell|safe|guess/i)
  })
})
