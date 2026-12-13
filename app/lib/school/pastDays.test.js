import { describe, expect, it } from 'vitest'
import {
  bestDayOf,
  dateOf,
  dayAfterOf,
  finishedDaysOf,
  pastDaysOf,
  worstDayOf
} from '@/app/lib/school/pastDays'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

const at = (day, hours = 0) => Date.parse(`2026-12-${ day }T00:00:00Z`) + hours * HOUR_MS

// Coingecko's daily prices: 00:00 UTC each day, the last one the price now.
const PET = {
  dailyPrices: [
    { t: at('03'), close: 100 },
    { t: at('04'), close: 110 },
    { t: at('05'), close: 88 },
    { t: at('06'), close: 99 },
    { t: at('07'), close: 132 },
    { t: at('07', 10), close: 120 }
  ]
}

describe('a coin\'s past days', () => {
  it('pairs prices a day apart and leaves out the day still running', () => {
    const days = pastDaysOf(PET)

    expect(days.map((past) => past.day)).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06'
    ])

    expect(days[1]).toMatchObject({ from: 110, to: 88 })
    expect(days[1].change).toBeCloseTo(-20)
  })

  it('finds the biggest fall and the biggest rise', () => {
    expect(worstDayOf(PET).day).toBe('2026-12-04')
    expect(bestDayOf(PET).day).toBe('2026-12-06')
    expect(bestDayOf(PET).change).toBeCloseTo(33.33)
  })

  it('finds the day after, only once it is over', () => {
    expect(dayAfterOf(PET, worstDayOf(PET)).day).toBe('2026-12-05')
    expect(dayAfterOf(PET, bestDayOf(PET))).toBeNull()
  })

  it('says the date the way the app shows dates, as a UTC day', () => {
    expect(dateOf(worstDayOf(PET))).toBe('Dec 4')
  })

  it('skips gaps, bad prices and pets with no prices', () => {
    const gappy = {
      dailyPrices: [
        { t: at('03'), close: 100 },
        { t: at('05'), close: 50 },
        { t: at('05') + DAY_MS, close: 0 },
        { t: at('07'), close: null }
      ]
    }

    expect(pastDaysOf(gappy)).toEqual([])
    expect(worstDayOf({})).toBeNull()
    expect(bestDayOf({ dailyPrices: [] })).toBeNull()
  })

  // From 22:00 UTC the price now is a day from today's first price, within the 2 hour slack.
  it('tells a finished day from a today that is only nearly over', () => {
    const late = { dailyPrices: [...PET.dailyPrices.slice(0, -1), { t: at('07', 23), close: 120 }] }
    const days = pastDaysOf(late)
    const finished = finishedDaysOf(late)

    expect(days.at(-1).day).toBe('2026-12-07')
    expect(finished.map((past) => past.day)).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06'
    ])

    expect(finished.every((past, index) => past === days[index])).toBe(true)
    expect(finishedDaysOf(PET)).toEqual(pastDaysOf(PET))
    expect(finishedDaysOf({})).toEqual([])
  })

  it('has no worst day when nothing fell', () => {
    const rising = { dailyPrices: [{ t: at('03'), close: 1 }, { t: at('04'), close: 2 }] }

    expect(worstDayOf(rising)).toBeNull()
    expect(bestDayOf(rising).change).toBeCloseTo(100)
  })
})
