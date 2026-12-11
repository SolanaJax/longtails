import { utcDayOf } from '@/app/lib/pet/care'

// The stray's question in the game book: one answer a real UTC day per wallet (`strayDay`). A
// right answer pays one treat. Pure.

export const STRAY_TREATS = 1

/**
 * Whether today's stray was answered.
 * @param {Object|null} game The game book
 * @param {number|null} realNow
 */
export const strayDoneToday = (game, realNow) => {
  if (!game || !Number.isFinite(realNow)) return false

  return game.strayDay === utcDayOf(realNow)
}

/**
 * Answers today's stray: { game, care, change }. change is { ok, right, treats } or
 * { ok: false, reason: 'done' } once today's is answered.
 * @param {{ game: Object, care: Object, now: number, realNow?: number }} world
 * @param {{ right: boolean }} answer
 */
export const answerStrayIn = (world, { right } = {}) => {
  const { game, care } = world
  const realNow = world.realNow ?? world.now
  if (strayDoneToday(game, realNow)) return { game, care, change: { ok: false, reason: 'done' } }

  const treats = right === true ? STRAY_TREATS : 0
  const after = { ...game, treats: game.treats + treats, strayDay: utcDayOf(realNow) }

  return { game: after, care, change: { ok: true, right: right === true, treats } }
}
