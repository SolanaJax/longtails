import { plural } from '@/app/lib/format'

// The words around the daily month (game.daily, daily/game.js) on the school card and the end
// card. The round's own words (who paid less) are PlanRun's.

const TODAY_WORDS = {
  you: 'You won today',
  plan: 'Plan won today'
}

/**
 * The school row's one line, short: "Not played yet", or how today went and the score, "Tie
 * today · You 0, Plan 0, 1 tie".
 * @param {{ done: boolean, result: Object|null, record: Object }} daily game.daily
 */
export const dailyRowLineOf = ({ done, result, record }) => {
  if (!done || !result) return 'Not played yet'

  const today = TODAY_WORDS[result.winner] ?? 'Tie today'
  const score = dailyScoreOf(record)

  return score ? `${ today } · ${ score }` : today
}

/**
 * "You 3, Plan 2, 1 tie". Null before the first counted round.
 * @param {{ you: number, plan: number, ties: number, played: number }} record
 */
export const dailyScoreOf = (record) => {
  if (!(record?.played > 0)) return null

  const ties = record.ties > 0 ? `, ${ plural(record.ties, 'tie') }` : ''

  return `You ${ record.you }, Plan ${ record.plan }${ ties }`
}

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/**
 * A short tag for when the next daily month comes, the UTC midnight after `day`: "Next in 5h",
 * or "Next in 40m" in its last hour.
 * @param {string} day game.daily.day, 'YYYY-MM-DD'
 * @param {number} now Ms
 */
export const nextDailyTagOf = (day, now) => {
  const left = Math.max(MINUTE_MS, Date.parse(`${ day }T00:00:00Z`) + DAY_MS - now)

  return left >= HOUR_MS
    ? `Next in ${ Math.round(left / HOUR_MS) }h`
    : `Next in ${ Math.ceil(left / MINUTE_MS) }m`
}

/**
 * "01:00": when the next daily month comes, the UTC midnight after `day`, in the player's own
 * time. It follows the real day in every scope, the sample's "Skip to tomorrow" too.
 * @param {string} day game.daily.day, 'YYYY-MM-DD'
 * @param {string} [locale] For tests
 */
export const nextDailyTimeOf = (day, locale = undefined) => {
  const next = new Date(Date.parse(`${ day }T00:00:00Z`) + DAY_MS)

  return next.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
}

// Why a round did not count (finishDaily's `unpaid`), said plainly on the end card.
const UNCOUNTED_LINES = {
  fed: 'Feed at least once by hand for the daily month to count.',
  past: 'An older daily month: this replay does not count.',
  done: 'Today\'s daily month already counted. This replay does not count.'
}

/**
 * The end card's line for a finished round: null when it counted (the treat pill says so).
 * @param {{ ok: boolean, counted: boolean, unpaid: string|null }} change finishDaily's answer
 */
export const dailyEndLineOf = (change) => {
  if (!change?.ok || change.counted) return null

  return UNCOUNTED_LINES[change.unpaid] ?? 'This round does not count.'
}
