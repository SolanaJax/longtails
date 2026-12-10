import { randomOf } from '@/app/lib/run/charts'
import {
  PLAN,
  feedOf,
  finishOf,
  mealsLeftOf,
  nextDayOf,
  planDaysOf,
  resultOf,
  startOf
} from '@/app/lib/plan/round'

// Players for the tests and the lab. Each day a bot sees what a player sees, the prices so far
// and the meals left, and says whether to feed today. Two cheats also know the whole month, to
// prove the scoring: one feeds on the 10 cheapest days and one on the 10 dearest.

/**
 * What a player knows on a day: the closes up to today, never after.
 * @returns {{ day: number, closes: number[], mealsLeft: number, daysLeft: number }}
 */
export const viewOf = (days, round) => ({
  day: round.day,
  closes: days.slice(0, round.day + 1).map((day) => day.close),
  mealsLeft: mealsLeftOf(round),
  daysLeft: days.length - round.day
})

const meanOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

// Buy the dip: feeds when today is under the average price so far.
export const dipBot = () => ({ closes }) => {
  if (closes.length < 2) return false

  return closes.at(-1) < meanOf(closes.slice(0, -1))
}

// Wait for the bottom: feeds only on a new low.
export const bottomBot = () => ({ closes }) => {
  if (closes.length < 2) return false

  return closes.at(-1) < Math.min(...closes.slice(0, -1))
}

// Chases a rise: feeds on a day that closed higher than the day before.
export const chaseBot = () => ({ closes }) => closes.length > 1 && closes.at(-1) > closes.at(-2)

// Can't wait: feeds every day from the first until the meals run out.
export const eagerBot = () => () => true

// Taps on random days, spread so it uses its meals by the end.
export const randomBot = (seed) => {
  const random = randomOf(seed)

  return ({ mealsLeft, daysLeft }) => random() < mealsLeft / daysLeft
}

// Feeds on the plan's days.
export const copyBot = (days) => {
  const planDays = new Set(planDaysOf(days.length))

  return ({ day }) => planDays.has(day)
}

const daysByPrice = (days) => days.map((_, index) => index).sort((a, b) => {
  return days[a].close - days[b].close
})

// Cheat: knows the month and feeds on its 10 cheapest days.
export const cheapestBot = (days) => {
  const picked = new Set(daysByPrice(days).slice(0, PLAN.MEALS))

  return ({ day }) => picked.has(day)
}

// Cheat: knows the month and feeds on its 10 dearest days.
export const dearestBot = (days) => {
  const picked = new Set(daysByPrice(days).slice(-PLAN.MEALS))

  return ({ day }) => picked.has(day)
}

export const BOTS = {
  dip: () => dipBot(),
  bottom: () => bottomBot(),
  chase: () => chaseBot(),
  eager: () => eagerBot(),
  random: () => randomBot(7),
  copy: (days) => copyBot(days),
  best: (days) => cheapestBot(days),
  worst: (days) => dearestBot(days)
}

/**
 * Plays a whole round with a bot.
 * @param {{ close: number }[]} days
 * @param {(view: Object) => boolean} bot
 */
export const playRound = (days, bot) => {
  let round = startOf(days)

  days.forEach((_, day) => {
    if (day > 0) round = nextDayOf(round, days)
    if (bot(viewOf(days, round))) round = feedOf(round)
  })

  const finished = finishOf(round, days)

  return { ...resultOf(days, finished), round: finished }
}
