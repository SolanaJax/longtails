import { describe, expect, it } from 'vitest'
import {
  bowlLeftOf,
  feedNeedOf,
  fedIn,
  mealRecordIn,
  parseMealBook,
  plannedIn,
  pretendFedIn,
  skippedIn,
  spentSince,
  stoppedIn
} from '@/app/lib/care/meals'
import { DAY } from '@/app/lib/format'

const START = Date.UTC(2026, 11, 1)
const PLAN = { amountUsd: 5, every: 'week', startAt: START }

const fed = (at, usd = 5) => ({ outcome: 'confirmed', at, usd, tokens: usd * 1000 })

describe('meal book', () => {
  it('reads saved books and drops what is broken', () => {
    const text = JSON.stringify({ A: { plan: PLAN, log: [{ type: 'nope' }] }, B: 'junk' })
    const book = parseMealBook(text)

    expect(book.A.plan).toEqual({ ...PLAN, pretend: false })
    expect(book.A.log).toEqual([])
    expect(book.B.plan).toBe(null)
    expect(parseMealBook('{oops')).toEqual({})
    expect(parseMealBook(null)).toEqual({})
  })

  it('logs confirmed feeds only', () => {
    const book = fedIn({}, 'A', fed(START))

    expect(mealRecordIn(book, 'A').log).toHaveLength(1)
    expect(fedIn({}, 'A', { ...fed(START), outcome: 'unknown' })).toEqual({})
  })

  it('marks a pretend feed, and logs a pretend meal at the price shown', () => {
    const sample = fedIn({}, 'A', { ...fed(START), pretend: true })
    const planned = plannedIn({}, 'A', { ...PLAN, pretend: true })
    const pretend = pretendFedIn(planned, 'A', { at: START + 1, priceUsd: 0.01 })
    const slippedMeal = { at: START + 1, priceUsd: 0.01, liquidityUsd: 9_970 }
    const slipped = pretendFedIn(planned, 'A', slippedMeal)

    expect(mealRecordIn(sample, 'A').log[0].pretend).toBe(true)
    expect(mealRecordIn(planned, 'A').plan.pretend).toBe(true)

    expect(mealRecordIn(pretend, 'A').log[0]).toMatchObject({
      amountUsd: 5,
      tokens: 498.5,
      dueAt: START,
      pretend: true,
      signature: null
    })

    // $4.985 after the fee is 0.05% of $9,970 in its pools, so it gets 1 / 1.001 of the coins.
    expect(mealRecordIn(slipped, 'A').log[0].tokens).toBeCloseTo(498.5 / 1.001, 9)
  })

  it('answers the planned meal when one is due, else counts as a plain feed', () => {
    const planned = plannedIn({}, 'A', PLAN)
    const record = mealRecordIn(planned, 'A')

    expect(feedNeedOf(record, START + 1)).toBe('meal')
    expect(feedNeedOf(mealRecordIn(fedIn(planned, 'A', fed(START + 1)), 'A'), START + 2))
      .toBe('feed')

    expect(feedNeedOf(null, START)).toBe('feed')
  })

  it('skips a due meal and stops a plan', () => {
    const planned = plannedIn({}, 'A', PLAN)
    const skipped = skippedIn(planned, 'A', { at: START + 1, sick: true })

    expect(mealRecordIn(skipped, 'A').log[0]).toMatchObject({ type: 'skipped', sick: true })
    expect(mealRecordIn(stoppedIn(skipped, 'A'), 'A').plan).toBe(null)
  })

  it('never takes a pretend meal off the bowl, so pretend food never runs out', () => {
    const pretend = { ...fed(START, 5), pretend: true }
    const book = fedIn(fedIn({}, 'A', pretend), 'B', fed(START + DAY, 1.1))

    expect(spentSince(book, -Infinity)).toBe(1.1)
    expect(bowlLeftOf({ bowlUsd: 49, book, since: -Infinity })).toBe(47.9)
  })

  it('takes what was fed since the last load off the bowl', () => {
    const book = fedIn(fedIn({}, 'A', fed(START, 5)), 'B', fed(START + DAY, 1.1))

    expect(spentSince(book, -Infinity)).toBe(6.1)
    expect(spentSince(book, START)).toBe(1.1)
    expect(bowlLeftOf({ bowlUsd: 48.5, book, since: -Infinity })).toBe(42.4)
    expect(bowlLeftOf({ bowlUsd: 3, book, since: -Infinity })).toBe(0)
    expect(bowlLeftOf({ bowlUsd: null, book, since: 0 })).toBe(null)
  })
})
