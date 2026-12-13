import { DAY } from '@/app/lib/format'
import { utcDayOf } from '@/app/lib/pet/care'

// The sample habitat's clock. A real wallet lives in real time. The sample moves on one sample
// day each time "Next day" is pressed, and one the first time it is opened on a new real UTC
// day, so its jar, guesses, flame and welcome back card come round, and a guess settles on the
// next sample day's prices. Pure.
//
// `sampleDays` counts the sample days moved on. The clock runs that many days ahead of real
// time, less `sampleBackDays`, the real days that went by while the sample moved on only one:
// so after a week away the sample's clock is one day after the one it showed last, the story
// keeps its order and nothing is skipped. `sampleSeenDay` is the real day it was last opened.

// Sample day 1 is where the sample starts.
export const sampleDayOf = (game) => 1 + (game?.sampleDays ?? 0)

// The time as the sample's rules see it.
export const clockOf = (game, now) => {
  const daysAhead = (game?.sampleDays ?? 0) - (game?.sampleBackDays ?? 0)

  return now + daysAhead * DAY
}

// "Next day": the sample's clock moves on 24 hours.
export const nextDayIn = (world) => {
  const game = { ...withRealVisit(world.game), sampleDays: world.game.sampleDays + 1 }

  return { game, care: world.care, change: { ok: true, day: sampleDayOf(game) } }
}

const daysFrom = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

// Older saves contain only sample time. Recover the real visit before the offset changes.
const withRealVisit = (game) => {
  const visit = game.lastVisit
  if (!visit || visit.realAt !== undefined) return game

  const offset = clockOf(game, 0)

  return { ...game, lastVisit: { ...visit, realAt: visit.at - offset } }
}

/**
 * The sample opened at the real time `now`: on a new real UTC day it moves on one sample day,
 * the same as one press of "Next day", however many real days went by. The first time, it only
 * notes the day. The same book when nothing changes.
 * @param {Object} game The sample's game book
 * @param {number} now Real time
 */
export const realDayIn = (game, now) => {
  const today = utcDayOf(now)
  const seen = game.sampleSeenDay ?? null
  if (seen === today) return clockOf(game, 0) ? withRealVisit(game) : game

  const away = seen === null ? 0 : daysFrom(seen, today)
  if (away < 1) return { ...game, sampleSeenDay: today }

  return {
    ...withRealVisit(game),
    sampleSeenDay: today,
    sampleDays: game.sampleDays + 1,
    sampleBackDays: (game.sampleBackDays ?? 0) + away
  }
}
