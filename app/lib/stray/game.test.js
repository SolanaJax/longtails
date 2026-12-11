import { describe, expect, it } from 'vitest'
import { DAY } from '@/app/lib/format'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import { answerStrayIn, strayDoneToday } from '@/app/lib/stray/game'

const NOW = Date.parse('2026-12-11T12:00:00Z')

const worldOf = (game, realNow = NOW) => ({ game, care: {}, now: realNow, realNow })

describe('answerStrayIn', () => {
  it('pays one treat for a right answer, once a real day', () => {
    const first = answerStrayIn(worldOf(newGameBook()), { right: true })
    const again = answerStrayIn(worldOf(first.game), { right: true })
    const tomorrow = answerStrayIn(worldOf(first.game, NOW + DAY), { right: true })

    expect(first.change).toEqual({ ok: true, right: true, treats: 1 })
    expect(first.game.treats).toBe(1)
    expect(again.change).toEqual({ ok: false, reason: 'done' })
    expect(again.game.treats).toBe(1)
    expect(tomorrow.game.treats).toBe(2)
  })

  it('pays nothing for a wrong answer but still counts the day', () => {
    const wrong = answerStrayIn(worldOf(newGameBook()), { right: false })

    expect(wrong.change).toEqual({ ok: true, right: false, treats: 0 })
    expect(strayDoneToday(wrong.game, NOW)).toBe(true)
    expect(strayDoneToday(wrong.game, NOW + DAY)).toBe(false)
  })

  it('follows the real day, not the sample clock', () => {
    const world = { ...worldOf(newGameBook()), now: NOW + 3 * DAY }
    const answered = answerStrayIn(world, { right: true })

    expect(answered.game.strayDay).toBe('2026-12-11')
  })

  it('keeps the day through a save', () => {
    const { game } = answerStrayIn(worldOf(newGameBook()), { right: true })

    expect(parseGameBook(JSON.stringify(game)).strayDay).toBe('2026-12-11')
    expect(parseGameBook('{}').strayDay).toBe(null)
  })
})

describe('strayDoneToday', () => {
  it('is false before the clock or the book is known', () => {
    expect(strayDoneToday(null, NOW)).toBe(false)
    expect(strayDoneToday(newGameBook(), null)).toBe(false)
  })
})
