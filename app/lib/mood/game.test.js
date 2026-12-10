import { describe, expect, it } from 'vitest'
import { DAY } from '@/app/lib/format'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import { answerFrogIn, frogDoneToday } from '@/app/lib/mood/game'

const NOW = Date.parse('2026-12-10T12:00:00Z')

const worldOf = (game, realNow = NOW) => ({ game, care: {}, now: realNow, realNow })

describe('answerFrogIn', () => {
  it('pays one treat for a right answer, once a real day', () => {
    const first = answerFrogIn(worldOf(newGameBook()), { right: true })
    const again = answerFrogIn(worldOf(first.game), { right: true })
    const tomorrow = answerFrogIn(worldOf(first.game, NOW + DAY), { right: true })

    expect(first.change).toEqual({ ok: true, right: true, treats: 1 })
    expect(first.game.treats).toBe(1)
    expect(again.change).toEqual({ ok: false, reason: 'done' })
    expect(again.game.treats).toBe(1)
    expect(tomorrow.game.treats).toBe(2)
  })

  it('pays nothing for a wrong answer but still counts the day', () => {
    const wrong = answerFrogIn(worldOf(newGameBook()), { right: false })

    expect(wrong.change).toEqual({ ok: true, right: false, treats: 0 })
    expect(frogDoneToday(wrong.game, NOW)).toBe(true)
    expect(frogDoneToday(wrong.game, NOW + DAY)).toBe(false)
  })

  it('follows the real day, not the sample clock', () => {
    const world = { ...worldOf(newGameBook()), now: NOW + 3 * DAY }
    const answered = answerFrogIn(world, { right: true })

    expect(answered.game.frogQuizDay).toBe('2026-12-10')
  })

  it('keeps the day through a save', () => {
    const { game } = answerFrogIn(worldOf(newGameBook()), { right: true })

    expect(parseGameBook(JSON.stringify(game)).frogQuizDay).toBe('2026-12-10')
    expect(parseGameBook('{}').frogQuizDay).toBe(null)
  })
})
