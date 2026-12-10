import { utcDayOf } from '@/app/lib/pet/care'

// The frog's question in the game book: one answer a real UTC day per wallet (`frogQuizDay`),
// the sample included. A right answer pays one treat. Pure.

export const FROG_TREATS = 1

/**
 * Whether today's frog question was answered.
 * @param {Object|null} game The game book
 * @param {number|null} realNow
 */
export const frogDoneToday = (game, realNow) => {
  if (!game || !Number.isFinite(realNow)) return false

  return game.frogQuizDay === utcDayOf(realNow)
}

/**
 * Answers today's frog question: { game, care, change }. change is { ok, right, treats } or
 * { ok: false, reason: 'done' } once today's is answered.
 * @param {{ game: Object, care: Object, now: number, realNow?: number }} world
 * @param {{ right: boolean }} answer
 */
export const answerFrogIn = (world, { right } = {}) => {
  const { game, care } = world
  const realNow = world.realNow ?? world.now
  if (frogDoneToday(game, realNow)) return { game, care, change: { ok: false, reason: 'done' } }

  const treats = right === true ? FROG_TREATS : 0
  const after = { ...game, treats: game.treats + treats, frogQuizDay: utcDayOf(realNow) }

  return { game: after, care, change: { ok: true, right: right === true, treats } }
}
