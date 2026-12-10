import { describe, expect, it } from 'vitest'
import {
  dailyEndLineOf,
  dailyRowLineOf,
  dailyScoreOf,
  nextDailyTagOf
} from '@/app/components/school/dailyWords'

describe('dailyRowLineOf', () => {
  it('says not played, or how today went and the score, in a few words', () => {
    const record = { you: 0, plan: 0, ties: 1, played: 1 }
    const result = { paid: 0.94, planPaid: 0.97, winner: 'you' }

    expect(dailyRowLineOf({ done: false, result: null, record })).toBe('Not played yet')
    expect(dailyRowLineOf({ done: true, result: { ...result, winner: null }, record }))
      .toBe('Tie today · You 0, Plan 0, 1 tie')

    expect(dailyRowLineOf({ done: true, result, record: { ...record, you: 1, ties: 0 } }))
      .toBe('You won today · You 1, Plan 0')
  })
})

describe('dailyScoreOf', () => {
  it('counts ties only when there are some', () => {
    expect(dailyScoreOf({ you: 3, plan: 2, ties: 0, played: 5 })).toBe('You 3, Plan 2')
    expect(dailyScoreOf({ you: 3, plan: 2, ties: 1, played: 6 })).toBe('You 3, Plan 2, 1 tie')
    expect(dailyScoreOf({ you: 0, plan: 0, ties: 0, played: 0 })).toBeNull()
  })
})

describe('nextDailyTagOf', () => {
  it('says how long until the next UTC midnight, in hours or in the last hour minutes', () => {
    const at = (time) => Date.parse(`2026-12-09T${ time }Z`)

    expect(nextDailyTagOf('2026-12-09', at('19:00:00'))).toBe('Next in 5h')
    expect(nextDailyTagOf('2026-12-09', at('23:20:00'))).toBe('Next in 40m')
    expect(nextDailyTagOf('2026-12-09', at('23:59:59'))).toBe('Next in 1m')
  })
})

describe('dailyEndLineOf', () => {
  it('says plainly when a round did not count', () => {
    expect(dailyEndLineOf({ ok: true, counted: true, unpaid: null })).toBeNull()
    expect(dailyEndLineOf({ ok: true, counted: false, unpaid: 'done' })).toMatch(/does not count/)
    expect(dailyEndLineOf({ ok: true, counted: false, unpaid: 'fed' })).toMatch(/by hand/)
  })
})
