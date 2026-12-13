import { describe, expect, it } from 'vitest'
import {
  FEW_ROWS,
  checkupOrderOf,
  rowLessonOf,
  shownRowsOf
} from '@/app/components/sheet/checkupRows'

const rowsOf = (tones) => tones.map((tone) => ({ tone }))

describe('checkupOrderOf', () => {
  it('puts bad rows first, then watch, then the rest in their own order', () => {
    const rows = rowsOf(['good', 'watch', 'good', 'bad', 'unknown', 'watch'])

    expect(checkupOrderOf(rows)).toEqual({ order: [3, 1, 5, 0, 2, 4], flagged: 3 })
  })

  it('keeps the order when nothing is flagged', () => {
    expect(checkupOrderOf(rowsOf(['good', 'good']))).toEqual({ order: [0, 1], flagged: 0 })
  })
})

describe('shownRowsOf', () => {
  const keyed = (tones) => tones.map((tone, index) => ({ key: `k${ index }`, tone }))
  const rows = keyed(['good', 'watch', 'good', 'bad', 'unknown', 'watch', 'bad', 'good'])

  it('shows the question\'s row first, then the two worst of the rest', () => {
    expect(shownRowsOf({ rows, focusKey: 'k2' })).toEqual([2, 3, 6])
    expect(shownRowsOf({ rows, focusKey: 'k3' })).toEqual([3, 6, 1])
  })

  it('shows the FEW_ROWS worst with no question, or a question about a row it does not have', () => {
    expect(FEW_ROWS).toBe(3)
    expect(shownRowsOf({ rows })).toEqual([3, 6, 1])
    expect(shownRowsOf({ rows, focusKey: 'gone' })).toEqual([3, 6, 1])
    expect(shownRowsOf({ rows: keyed(['good', 'good']), focusKey: 'k1' })).toEqual([1, 0])
  })

  it('shows every row once when open, the question\'s row still first', () => {
    const shown = shownRowsOf({ rows, focusKey: 'k7', open: true })

    expect(shown[0]).toBe(7)
    expect([...shown].sort()).toEqual(rows.map((row, index) => index).sort())
  })
})

describe('rowLessonOf', () => {
  const path = [
    {
      lessons: [
        { key: 'mood', title: 'Mood' },
        { key: 'pools', title: 'Pools' }
      ]
    }
  ]

  it('names the lesson for a row, from the first day: no lesson is locked', () => {
    expect(rowLessonOf('change24h', path)).toEqual({ key: 'mood', title: 'Mood' })
    expect(rowLessonOf('liquidity', path)).toEqual({ key: 'pools', title: 'Pools' })
  })

  it('says nothing for a row with no lesson, or no school', () => {
    expect(rowLessonOf('gtScore', path)).toBe(null)
    expect(rowLessonOf('change24h', null)).toBe(null)
  })
})
