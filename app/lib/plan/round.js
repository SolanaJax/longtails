// "Beat the plan": the rules of one round, pure. A pet's real day closes play out one day at a
// time. The player has 10 pretend meals of $1 and feeds on the days they pick, one meal a day at
// most. A steady plan feeds every third day, from day 1. Meals left at the end are bought on the
// last day. Whoever paid less per coin wins. A price paid is what a real buyer pays: dollars spent
// divided by coins bought, so a cheap day buys more coins and pulls the average down.

import { priceFullOf } from '@/app/lib/plan/price'

const DAY_MS = 24 * 60 * 60 * 1000

export const PLAN = {
  DAYS: 30,
  MEALS: 10,
  MEAL_USD: 1,

  // The pace: a second a day, time to read the price, compare it with the average so far and
  // choose. The first days are slower still, while the player finds their feet, and the round's
  // biggest moves get a short hold. About 35 seconds in all.
  DAY_SECONDS: 1,
  FIRST_DAYS: 3,
  FIRST_EXTRA: 0.8,
  BIG_HOLD: 0.7,
  BIG_DAYS: 4,

  // A big day moves at least this much, and at least this many times the round's usual move.
  BIG_FLOOR: 0.03,
  BIG_TIMES_USUAL: 2.2,

  // Two prices closer than this (0.5%) read the same, so the round is a tie.
  TIE_BELOW: 0.005,

  // From this many rounds the end card shows the score, and from LESSON_FROM what it means.
  SCORE_FROM: 2,
  LESSON_FROM: 6
}

const isPoint = (point) => {
  return Number.isFinite(point?.t) && Number.isFinite(point?.close) && point.close > 0
}

const byTime = (a, b) => a.t - b.t

const dayNumberOf = (t) => Math.floor(t / DAY_MS)

/**
 * Usable day closes, oldest first, one per UTC day (the last close of that day).
 * @param {{ t: number, close: number }[]} points
 * @returns {{ t: number, close: number }[]}
 */
export const daysOf = (points) => {
  const usable = Array.isArray(points) ? points.filter(isPoint) : []
  const byDay = new Map()

  usable.sort(byTime).forEach((point) => byDay.set(dayNumberOf(point.t), point))

  return [...byDay.values()]
}

const gcdOf = (a, b) => (b === 0 ? a : gcdOf(b, a % b))

// How far the window moves each day: about 0.62 of the way through, and sharing no factor with
// the number of windows, so it visits every window before it comes back and is never the same
// two days in a row.
const strideOf = (starts) => {
  let stride = Math.max(1, Math.round(starts * 0.618))

  while (gcdOf(stride, starts) !== 1) stride += 1

  return stride % starts
}

// A month that ended this far (5%) above or below its average close ended up or down.
const SHAPE_MOVE = 0.05

/**
 * Where a month ended against its average close: 'up' or 'down' when SHAPE_MOVE or more above
 * or below it, else 'flat'.
 * @param {{ close: number }[]} days
 * @returns {'up'|'down'|'flat'}
 */
export const shapeOf = (days) => {
  const mean = days.reduce((sum, day) => sum + day.close, 0) / days.length
  const change = days.at(-1).close / mean - 1

  return change >= SHAPE_MOVE
    ? 'up'
    : change <= -SHAPE_MOVE
      ? 'down'
      : 'flat'
}

// Rounds take turns: a month that ended up, one that ended down, one that ended flat. Waiting for
// the last day wins a month that ended down and loses one that ended up, so no one fixed trick
// wins most rounds. Each three turns come in their own shuffled order: in one fixed order, up then
// down then flat, doing what would have won last round lost the next one every time (a player who
// learned from each round won 26% of them, a tester none of 8).
const SHAPE_TURNS = ['up', 'down', 'flat']

const ORDERS = [
  ['up', 'down', 'flat'],
  ['up', 'flat', 'down'],
  ['down', 'up', 'flat'],
  ['down', 'flat', 'up'],
  ['flat', 'up', 'down'],
  ['flat', 'down', 'up']
]

// A fixed scramble of a whole number (Knuth's multiplicative hash), so the order of each three
// turns looks random but is the same on every reload.
const scrambleOf = (number) => Math.imul(number + 1, 2654435761) >>> 0

const turnShapeOf = (turn) => {
  const block = Math.floor(turn / SHAPE_TURNS.length)
  const order = ORDERS[(scrambleOf(block) >>> 8) % ORDERS.length]

  return order[turn % SHAPE_TURNS.length]
}

const windowsByShape = (days) => {
  const starts = Array.from({ length: days.length - PLAN.DAYS + 1 }, (_, start) => start)
  const shapeAt = (start) => shapeOf(days.slice(start, start + PLAN.DAYS))

  return Object.fromEntries(SHAPE_TURNS.map((shape) => {
    return [shape, starts.filter((start) => shapeAt(start) === shape)]
  }))
}

// A chart without this turn's shape plays a flat month instead, so a coin that mostly fell does
// not hand the round to waiting more often.
const STAND_INS = {
  up: ['up', 'flat', 'down'],
  down: ['down', 'flat', 'up'],
  flat: ['flat', 'up', 'down']
}

const shapeFor = (windows, turn) => {
  return STAND_INS[turnShapeOf(turn)].find((shape) => windows[shape].length > 0)
}

/**
 * The round's 30 days: with more than 30 days of closes, a window picked by the UTC day and the
 * rounds played so far. Rounds take turns between a month that ended up, down and flat
 * (SHAPE_TURNS, shapeOf), by the rounds played so each three rounds have one of each, in a
 * shuffled order, with a stand-in for a shape the chart does not have. A reload shows
 * the same month, the next round a new one, never the same one twice in a row, so a month
 * cannot be learned by heart. With 30 or fewer days, all of them.
 * @param {{ t: number, close: number }[]} points Day closes, any order
 * @param {number} [now] Milliseconds, for the UTC day
 * @param {number} [round] Rounds played so far
 * @returns {{ t: number, close: number }[]}
 */
export const windowOf = (points, now = Date.now(), round = 0) => {
  const days = daysOf(points)
  if (days.length <= PLAN.DAYS) return days

  const turn = dayNumberOf(now) + round
  const windows = windowsByShape(days)
  const starts = windows[shapeFor(windows, round)]
  const start = starts[(turn * strideOf(starts.length)) % starts.length]

  return days.slice(start, start + PLAN.DAYS)
}

/**
 * The days the plan feeds: every third day of 30, days 1, 4, 7 and so on to 28 (indexes 0 to 27).
 * The same days in every round, for every pet, so the plan is easy to read and to beat.
 * @param {number} count Days in the round
 * @returns {number[]}
 */
export const planDaysOf = (count) => {
  if (count < 1) return []

  return Array.from({ length: PLAN.MEALS }, (_, meal) => Math.floor(meal * count / PLAN.MEALS))
}

/**
 * A price as the round prints it ("$0.01725" is 0.01725), so every percent it shows works out
 * from the prices it shows.
 * @param {number} price
 */
export const printedOf = (price) => Number(priceFullOf(price).replace(/[$,]/g, ''))

/**
 * Each day's move from the day before, as a share (0.05 is +5%), from the prices as printed. The
 * first day has none.
 * @param {{ close: number }[]} days
 * @returns {(number|null)[]}
 */
export const movesOf = (days) => days.map((day, index) => {
  return index === 0 ? null : printedOf(day.close) / printedOf(days[index - 1].close) - 1
})

const middleOf = (sorted) => (sorted.length === 0 ? 0 : sorted[Math.floor(sorted.length / 2)])

/**
 * The round's biggest moves, which get a short hold: at most 4, oldest first.
 * @param {{ close: number }[]} days
 * @returns {number[]}
 */
export const bigDaysOf = (days) => {
  const moves = movesOf(days)
  const sizes = moves.filter((move) => move !== null).map(Math.abs).sort((a, b) => a - b)
  const least = Math.max(PLAN.BIG_FLOOR, middleOf(sizes) * PLAN.BIG_TIMES_USUAL)
  const isBig = (index) => moves[index] !== null && Math.abs(moves[index]) >= least
  const bySize = (a, b) => Math.abs(moves[b]) - Math.abs(moves[a])

  return moves
    .map((_, index) => index)
    .filter(isBig)
    .sort(bySize)
    .slice(0, PLAN.BIG_DAYS)
    .sort((a, b) => a - b)
}

/**
 * When each day starts, in seconds of play, and when the last one ends.
 * @param {{ close: number }[]} days
 * @returns {{ starts: number[], end: number, big: number[] }}
 */
export const scheduleOf = (days) => {
  const big = bigDaysOf(days)
  const lengthOf = (index) => {
    const first = index < PLAN.FIRST_DAYS ? PLAN.FIRST_EXTRA : 0

    return PLAN.DAY_SECONDS + first + (big.includes(index) ? PLAN.BIG_HOLD : 0)
  }

  const starts = []
  let at = 0

  days.forEach((_, index) => {
    starts.push(at)
    at += lengthOf(index)
  })

  return { starts, end: at, big }
}

/**
 * The day showing after `seconds` of play.
 * @param {{ starts: number[] }} schedule
 * @param {number} seconds
 */
export const dayAt = (schedule, seconds) => {
  const next = schedule.starts.findIndex((start) => start > seconds)

  return next === -1 ? schedule.starts.length - 1 : Math.max(0, next - 1)
}

/**
 * A new round on day 1.
 * @param {{ close: number }[]} days
 */
export const startOf = (days) => ({
  day: 0,
  buys: [],
  planBuys: planDaysOf(days.length).filter((day) => day <= 0),
  forced: 0,
  done: false
})

export const mealsLeftOf = (round) => PLAN.MEALS - round.buys.length

export const planMealsLeftOf = (round) => PLAN.MEALS - round.planBuys.length

/**
 * True when the player can feed today: meals left and not fed today yet.
 * @param {{ day: number, buys: number[], done: boolean }} round
 */
export const canFeed = (round) => {
  return !round.done && mealsLeftOf(round) > 0 && !round.buys.includes(round.day)
}

/**
 * The round after the player feeds today, or the same round when they cannot.
 */
export const feedOf = (round) => canFeed(round)
  ? { ...round, buys: [...round.buys, round.day] }
  : round

/**
 * The next day, with the plan's feed when it is one of its days. The last day stays.
 */
export const nextDayOf = (round, days) => {
  const day = round.day + 1
  if (round.done || day >= days.length) return round

  return { ...round, day, planBuys: planDaysOf(days.length).filter((planDay) => planDay <= day) }
}

/**
 * The end: meals the player has left are all bought on the last day.
 */
export const finishOf = (round, days) => {
  const last = days.length - 1
  const forced = mealsLeftOf(round)

  return {
    ...round,
    day: last,
    buys: [...round.buys, ...Array(forced).fill(last)],
    planBuys: planDaysOf(days.length),
    forced,
    done: true
  }
}

/**
 * The price paid per coin: dollars spent divided by coins bought. Null before the first buy.
 * @param {{ close: number }[]} days
 * @param {number[]} buys Day indexes, one per meal
 */
export const averageOf = (days, buys) => {
  if (buys.length === 0) return null

  const coins = buys.reduce((sum, day) => sum + PLAN.MEAL_USD / days[day].close, 0)

  return buys.length * PLAN.MEAL_USD / coins
}

/**
 * The plain average of the prices on the days bought: what a price per coin would be if every
 * meal bought the same number of coins. The price really paid is never above it before fees.
 * A round has no fee, so here it is exact.
 * @param {{ close: number }[]} days
 * @param {number[]} buys Day indexes, one per meal
 */
export const plainAverageOf = (days, buys) => {
  if (buys.length === 0) return null

  return buys.reduce((sum, day) => sum + days[day].close, 0) / buys.length
}

/**
 * How far apart two average prices are, always as a share of the plan's: 0.057 is 5.7%. The one
 * number the round shows for the gap, while it plays and at the end, worked out from the two
 * prices as printed.
 * @param {number} paid The player's average price
 * @param {number} planPaid The plan's
 */
export const gapOf = (paid, planPaid) => {
  const [you, plan] = [paid, planPaid].map(printedOf)

  // Cut the float noise, so a gap of exactly 0.5% from the printed prices is not a tie.
  return Number((Math.abs(you - plan) / plan).toPrecision(12))
}

// From a gap of 100% up the decimal says nothing a reader needs, so it is a whole number.
const WHOLE_PERCENT_FROM = 1

// Cut the float noise first, so an exact half from the printed prices never rounds down.
const roundedOf = (value) => Math.round(Number(value.toPrecision(12)))

/**
 * A gap as the round and the share cards print it: one decimal with halves rounding up, 0.0625
 * is "6.3%". A whole number drops its ".0", "6%", and from 100% up it is a whole number: 4.6395
 * is "464%".
 * @param {number} share From gapOf
 */
export const gapPercentOf = (share) => {
  if (share >= WHOLE_PERCENT_FROM) return `${ roundedOf(share * 100) }%`

  return `${ roundedOf(share * 1000) / 10 }%`
}

const OUTCOMES = [
  { isMatch: ({ by }) => by < PLAN.TIE_BELOW, outcome: 'tie' },
  { isMatch: ({ paid, planPaid }) => paid < planPaid, outcome: 'won' },
  { isMatch: () => true, outcome: 'lost' }
]

/**
 * Who paid less. `by` is how far apart the two prices are, as a share of the plan's price.
 * `forced` is the meals left for the last day, `fed` the meals fed by hand and `lastDay` all the
 * meals bought on the last day, fed or left over: the number the chart shows there. A round with
 * nothing fed by hand does not count (`counts` is false): the leftover dollars played it.
 * @returns {{ paid: number, planPaid: number, by: number, outcome: 'won'|'lost'|'tie',
 *   won: boolean, forced: number, fed: number, lastDay: number, counts: boolean }}
 */
export const resultOf = (days, round) => {
  const paid = averageOf(days, round.buys)
  const planPaid = averageOf(days, round.planBuys)
  const by = gapOf(paid, planPaid)
  const { outcome } = OUTCOMES.find((row) => row.isMatch({ by, paid, planPaid }))

  const { forced } = round
  const fed = PLAN.MEALS - forced
  const isLastDay = (day) => day === days.length - 1
  const lastDay = round.buys.filter(isLastDay).length

  return {
    paid,
    planPaid,
    by,
    outcome,
    won: outcome === 'won',
    forced,
    fed,
    lastDay,
    counts: fed > 0
  }
}

/**
 * How the player's price stands against someone else's, as the round prints them: the gap as a
 * share of the other price (gapOf) and who paid less, under 0.5% apart a tie. For a friend's
 * round played on the same days.
 * @param {number} paid The player's price a coin
 * @param {number} otherPaid The other price a coin
 * @returns {{ by: number, outcome: 'won'|'lost'|'tie' }}
 */
export const versusOf = (paid, otherPaid) => {
  const by = gapOf(paid, otherPaid)
  const { outcome } = OUTCOMES.find((row) => row.isMatch({ by, paid, planPaid: otherPaid }))

  return { by, outcome }
}

const isSameDay = (a, b) => a.day === b.day

/**
 * The days a round bought on and the dollars spent on each: [{ day: 0, usd: 1 }, ...], oldest
 * first. The last day carries the dollars left over. For a friend link to show the buys.
 * @param {number[]} buys Day indexes, one per meal
 * @returns {{ day: number, usd: number }[]}
 */
export const spendOf = (buys) => {
  return [...buys]
    .sort((a, b) => a - b)
    .map((day) => ({ day, usd: PLAN.MEAL_USD }))
    .reduce((spend, buy) => {
      const last = spend.at(-1)
      if (!last || !isSameDay(last, buy)) return [...spend, buy]

      return [...spend.slice(0, -1), { ...last, usd: last.usd + buy.usd }]
    }, [])
}

/**
 * How the player did against the plan, signed: `(planPaid - paid) / planPaid`. 0.061 is 6.1%
 * better, -0.088 is 8.8% worse.
 * @param {{ paid: number, planPaid: number }} result
 */
export const edgeOf = ({ paid, planPaid }) => (planPaid - paid) / planPaid

const NO_RECORD = { you: 0, plan: 0, rounds: 0, best: null, worst: null }

const extremeOf = (pick, known, edge) => (Number.isFinite(known) ? pick(known, edge) : edge)

/**
 * The lifetime score with this round in it. A tie counts for nobody in `you` and `plan` but
 * counts in `rounds`. A round with nothing fed by hand (`fed` 0) does not count at all. `best`
 * and `worst` are the player's best and worst edge (edgeOf).
 * @param {{ you?: number, plan?: number, rounds?: number, best?: number|null,
 *   worst?: number|null }|null} record Before this round
 * @param {{ outcome: 'won'|'lost'|'tie', paid: number, planPaid: number }} result
 * @returns {{ you: number, plan: number, rounds: number, best: number, worst: number }}
 */
export const recordAfter = (record, result) => {
  const before = { ...NO_RECORD, ...record }
  if (result.fed === 0) return before

  const edge = edgeOf(result)

  return {
    you: before.you + (result.outcome === 'won' ? 1 : 0),
    plan: before.plan + (result.outcome === 'lost' ? 1 : 0),
    rounds: (record?.rounds ?? before.you + before.plan) + 1,
    best: extremeOf(Math.max, before.best, edge),
    worst: extremeOf(Math.min, before.worst, edge)
  }
}
