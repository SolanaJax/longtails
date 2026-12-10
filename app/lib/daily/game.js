import { dailyDayOf, dailyNumberOf } from '@/app/lib/daily/pick'
import { utcDayOf } from '@/app/lib/pet/care'
import { PLAN } from '@/app/lib/plan/round'

// The daily month in the game book: its rule (finishDailyIn) and what the screens see of it
// (dailyViewOf). The book keeps `daily`: { you, plan, ties, played, streak, lastDay, rounds },
// `rounds` the counted rounds, newest last: { number, day, paid, planPaid, fed, winner, spend }.
// Pure.

// A counted round pays this, whoever won.
export const DAILY_TREATS = 1

export const DAILY_ROUNDS_KEPT = 30

export const NO_DAILY = {
  you: 0,
  plan: 0,
  ties: 0,
  played: 0,
  streak: 0,
  lastDay: null,
  rounds: []
}

// The calm streak: each day a daily month is played adds one. A missed day pauses it and never
// takes any away, so coming back is never a loss.
export const dailyStreakLineOf = ({ streak }) => {
  return streak === 0
    ? 'Daily month: the same real month for everyone, a new one each day.'
    : `Daily months played: ${ streak }. A missed day never takes any away.`
}

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const isPrice = (value) => Number.isFinite(value) && value > 0

const dailyOf = (game) => game.daily ?? NO_DAILY

// Who paid less on average, under PLAN.TIE_BELOW apart a tie (null), the same rule as Beat the
// plan.
const winnerOf = ({ paid, planPaid }) => {
  const isTie = Math.abs(paid - planPaid) / planPaid < PLAN.TIE_BELOW
  if (isTie) return null

  return paid < planPaid ? 'you' : 'plan'
}

const fedOf = (result) => {
  const fed = result?.fed

  return Number.isFinite(fed) ? Math.max(0, Math.min(PLAN.MEALS, Math.floor(fed))) : 0
}

const isSpendRow = (row) => {
  return Number.isInteger(row?.day) && row.day >= 0 && row.day < PLAN.DAYS &&
    Number.isFinite(row.usd) && row.usd > 0
}

// PlanRun's `spend` as it is: [{ day, usd }], `day` 0-based, the last day with the dollars left.
const spendOf = (result) => {
  if (!Array.isArray(result?.spend)) return []

  return result.spend.filter(isSpendRow).map(({ day, usd }) => ({ day, usd }))
}

const isRoundOf = (number) => (round) => round.number === number

// Why a round does not count, the first that fits. `fed`: nothing fed by hand, the left-over
// dollars did the playing. `past`: not today's month (a replay of an older one). `done`: today's
// month already counted.
const UNCOUNTED_REASONS = [
  { reason: 'fed', isMatch: ({ fed }) => fed === 0 },
  { reason: 'past', isMatch: ({ number, todayNumber }) => number !== todayNumber },
  { reason: 'done', isMatch: ({ daily, number }) => daily.rounds.some(isRoundOf(number)) }
]

const uncountedOf = (round) => {
  return UNCOUNTED_REASONS.find((row) => row.isMatch(round))?.reason ?? null
}

const dailyAfter = (daily, round) => ({
  you: daily.you + (round.winner === 'you' ? 1 : 0),
  plan: daily.plan + (round.winner === 'plan' ? 1 : 0),
  ties: daily.ties + (round.winner === null ? 1 : 0),
  played: daily.played + 1,
  streak: daily.streak + 1,
  lastDay: round.day,
  rounds: [...daily.rounds, round].slice(-DAILY_ROUNDS_KEPT)
})

const recordOf = ({ you, plan, ties, played }) => ({ you, plan, ties, played })

/**
 * A finished daily month round. `number` and `day` are the /api/daily answer's, `result` is
 * PlanRun's result as it is ({ paid, planPaid, fed, spend: [{ day, usd }], ... }). The first
 * round of today's month with at least one dollar fed by hand counts: it pays DAILY_TREATS
 * whoever won, adds to the record (you, plan, ties) and the streak. Any other round counts for
 * nothing (`counted` false, `unpaid` 'fed' | 'past' | 'done'). Refused: 'unknown' (no such
 * month), 'notYet' (a month after today's), 'result' (no prices). Today's month goes by the
 * real UTC day, `world.realNow` (the sample's clock in `now` can run days ahead), so the sample
 * never plays a month that is not out for everyone yet. The round's `day` is the game's day,
 * for the week in review.
 * @returns {{ game, care, change: { ok, counted, treats, winner: 'you'|'plan'|null,
 *   unpaid: null|'fed'|'past'|'done', record: { you, plan, ties, played }, streak } }}
 */
export const finishDailyIn = (world, { number, day, result } = {}) => {
  const { game } = world
  const isKnown = Number.isInteger(number) && number >= 1 && day === dailyDayOf(number)
  if (!isKnown) return refused(world, 'unknown')

  const today = utcDayOf(world.now)
  const todayNumber = dailyNumberOf(utcDayOf(world.realNow ?? world.now))
  if (todayNumber === null || number > todayNumber) return refused(world, 'notYet')
  if (!isPrice(result?.paid) || !isPrice(result?.planPaid)) return refused(world, 'result')

  const daily = dailyOf(game)
  const fed = fedOf(result)
  const winner = winnerOf(result)
  const unpaid = uncountedOf({ fed, number, todayNumber, daily })

  if (unpaid) {
    const change = {
      ok: true,
      counted: false,
      treats: 0,
      winner,
      unpaid,
      record: recordOf(daily),
      streak: daily.streak
    }

    return { game, care: world.care, change }
  }

  const round = {
    number,
    day: today,
    paid: result.paid,
    planPaid: result.planPaid,
    fed,
    winner,
    spend: spendOf(result)
  }

  const after = dailyAfter(daily, round)
  const counted = { ...game, treats: game.treats + DAILY_TREATS, daily: after }

  const change = {
    ok: true,
    counted: true,
    treats: DAILY_TREATS,
    winner,
    unpaid: null,
    record: recordOf(after),
    streak: after.streak
  }

  return { game: counted, care: world.care, change }
}

/**
 * The daily month as the screens see it on the real UTC `day`, never the sample's clock:
 * { open, number, day, done, result, record: { you, plan, ties, played }, streak, line }.
 * `open` is true from day 1 on, `number` and `day` today's month (null before day 1), `done`
 * true once today's month counted, `result` its saved round ({ number, day, paid, planPaid,
 * fed, winner, spend }) or null.
 * @param {Object} game The game book
 * @param {string} day 'YYYY-MM-DD'
 */
export const dailyViewOf = (game, day) => {
  const daily = dailyOf(game)
  const number = dailyNumberOf(day)
  const result = number === null ? null : daily.rounds.find(isRoundOf(number)) ?? null

  return {
    open: number !== null,
    number,
    day: number === null ? null : dailyDayOf(number),
    done: result !== null,
    result,
    record: recordOf(daily),
    streak: daily.streak,
    line: dailyStreakLineOf(daily)
  }
}

/**
 * The daily months counted from `from` to `to` ('YYYY-MM-DD', both in): { played, you, plan,
 * ties }, or null when none (game/week.js).
 */
export const dailyWeekOf = (game, from, to) => {
  const isInWeek = (round) => round.day >= from && round.day <= to
  const rounds = dailyOf(game).rounds.filter(isInWeek)
  if (rounds.length === 0) return null

  const countOf = (winner) => rounds.filter((round) => round.winner === winner).length

  return { played: rounds.length, you: countOf('you'), plan: countOf('plan'), ties: countOf(null) }
}
