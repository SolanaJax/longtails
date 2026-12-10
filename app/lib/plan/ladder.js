import { formatPercent } from '@/app/lib/format'
import { SAMPLE_LAST_DAY } from '@/app/lib/plan/charts'
import { priceBesideOf, worthOf } from '@/app/lib/plan/price'
import {
  PLAN,
  averageOf,
  edgeOf,
  gapOf,
  gapPercentOf,
  printedOf
} from '@/app/lib/plan/round'

// The month ladders: made-up months for Beat the plan, one new one a day. The first ladder has
// six months; once all six are cleared the second ladder opens, six more with other shapes,
// again one a day. Each month has one shape and teaches one true thing about it, said with the
// player's own numbers. The lessons are about the month and the plan, never about the player
// being clever or lucky, and each holds for any way of playing it (ladder.test.js plays every
// month many ways to check). A month is cleared by playing it through with at least one dollar
// fed by hand, win or lose: beating the plan in one month is luck, so it clears nothing. Each
// ladder is kept in the book as its own { from, months }, the same shape. Pure, so the tests
// read it.

const DAY_MS = 24 * 60 * 60 * 1000
const LAST = PLAN.DAYS - 1

const wiggle = (day, size, speed) => size * Math.sin(day * speed)

// Each month's close on day `day` (0 to 29), as a share of its first day's price.
const climbAt = (day) => 1 + 0.0135 * day + wiggle(day, 0.002, 1.7)

// Level for a week, three days of crash, then low and sliding to the end.
const CRASH_DAYS = [0.78, 0.6, 0.52]

const crashAt = (day) => {
  if (day < 7) return 1 - 0.006 * day + wiggle(day, 0.008, 1.3)
  if (day < 10) return CRASH_DAYS[day - 7]

  return 0.53 - 0.0018 * (day - 10) + wiggle(day, 0.008, 1.1)
}

// Down into a dip and back: the first and last day are the same price, every day between is
// cheaper.
const roundTripAt = (day) => 1 - Math.sin(Math.PI * day / LAST) * (0.4 + wiggle(day, 0.03, 2.1))

// A jump to more than twice the price, topping on day 10, a plan day, then fading.
const SPIKE_TOP = 9

const spikeAt = (day) => {
  const jump = 1.2 * Math.exp(-(((day - SPIKE_TOP) / 2.2) ** 2))

  return 1 + jump - 0.004 * day + wiggle(day, 0.01, 1.7)
}

// Within 0.4% of the first price all month.
const flatAt = (day) => 1 + wiggle(day, 0.003, 1.3) + wiggle(day, 0.001, 4.1)

// Down about 12% every day, to 2% of where it started.
const nearZeroAt = (day) => Math.exp(-0.135 * day) * (1 + wiggle(day, 0.02, 1.9))

// The second ladder's shapes.

// A bell-shaped dent of `depth` around day `at`.
const dentAt = (day, at, depth, width) => depth * Math.exp(-(((day - at) / width) ** 2))

// Two dips, deepest on days 7 and 22, both plan days.
const DIPS = [6, 21]

const dippedAt = (day) => {
  return 1 - dentAt(day, DIPS[0], 0.32, 2.4) - dentAt(day, DIPS[1], 0.32, 2.4)
    + wiggle(day, 0.006, 1.7)
}

// Over its own first day, so the month starts at the pet's price exactly.
const doubleDipAt = (day) => dippedAt(day) / dippedAt(0)

// Calm for three weeks, then a drop from day 23 that stays down.
const DROP_DAY = 22
const DROP_DAYS = [0.84, 0.7]

const lateDropAt = (day) => {
  if (day < DROP_DAY) return 1 + wiggle(day, 0.003, 1.3) + wiggle(day, 0.001, 3.7)
  if (day < DROP_DAY + DROP_DAYS.length) return DROP_DAYS[day - DROP_DAY]

  return 0.62 - 0.004 * (day - DROP_DAY - DROP_DAYS.length) + wiggle(day, 0.004, 1.9)
}

// Down for four days to day 5, then up every day after, past where it started.
const FAKE_LOW = 4

const fakeOutAt = (day) => {
  if (day <= FAKE_LOW) return 1 - 0.05 * day

  return 0.8 + 0.03 * (day - FAKE_LOW) + Math.abs(wiggle(day, 0.006, 1.3))
}

// Five flat steps of six days, each one higher.
const STEP_DAYS = 6
const STEPS = [1, 1.15, 1.32, 1.5, 1.7]

const stairsAt = (day) => STEPS[Math.floor(day / STEP_DAYS)] * (1 + wiggle(day, 0.003, 2.3))

// Straight down to day 15, then straight up past the start.
const VEE_LOW = 14

const veeAt = (day) => {
  if (day <= VEE_LOW) return 1 - 0.032 * day + wiggle(day, 0.004, 1.1)

  return 0.552 + 0.048 * (day - VEE_LOW) + wiggle(day, 0.004, 1.7)
}

// Flat for 26 days, then one jump on day 27 that stays.
const JUMP_DAY = 26

const oneJumpAt = (day) => {
  const calm = wiggle(day, 0.003, 1.3) + wiggle(day, 0.001, 3.3)

  return (day < JUMP_DAY ? 1 : 1.6) + calm
}

// What the player's and the plan's dollars bought, and the month's own prices. `price` prints a
// price with the decimals of every price on the end card (priceBesideOf).
const factsOf = (days, round) => {
  const closes = days.map((day) => day.close)
  const coinsOf = (buys) => buys.reduce((sum, day) => sum + PLAN.MEAL_USD / closes[day], 0)

  const paid = averageOf(days, round.buys)
  const planPaid = averageOf(days, round.planBuys)

  return {
    closes,
    price: (value) => priceBesideOf(value, [...closes, paid, planPaid]),
    first: closes[0],
    last: closes[LAST],
    top: Math.max(...closes),
    topDay: closes.indexOf(Math.max(...closes)),
    bottom: Math.min(...closes),
    paid,
    planPaid,
    worth: coinsOf(round.buys) * closes[LAST],
    planWorth: coinsOf(round.planBuys) * closes[LAST]
  }
}

// The plan's buys on some days, said with their prices: "$0.0103 on day 7 and $0.0101 on
// day 22".
const planBuysWordsOf = ({ closes, price }, days) => days
  .map((day) => `${ price(closes[day]) } on day ${ day + 1 }`)
  .join(' and ')

// The end card already shows what the player and the plan paid, so a proof only adds numbers
// it does not show. Day 30 is under the plan's price, and under the player's too unless they
// bought at the last price.
const crashProofOf = ({ paid, last, price }) => {
  const who = printedOf(last) < printedOf(paid) ? 'you and the plan' : 'the plan'

  return `Day 30: ${ price(last) }, under what ${ who } paid.`
}

const flatProofOf = ({ top, bottom, price }) => {
  const apart = formatPercent((printedOf(top) / printedOf(bottom) - 1) * 100)

  return `Highest day ${ price(top) }, lowest ${ price(bottom) }: ${ apart } apart.`
}

/**
 * The six months, in the order they open. `reward` is what clearing one gives: a stamp on its
 * card in the ladder (the art draws it, the rules pay it). `lesson` is true of the month
 * for any play, `proofOf` says it with the round's own numbers.
 */
export const LADDER = [
  {
    key: 'climb',
    name: 'The slow climb',
    reward: 'a snail stamp',
    at: climbAt,
    lesson: 'This month only climbed, so every day of waiting cost more. A real month gives no '
      + 'such warning.',
    proofOf: ({ first, last, price }) => `Day 1: ${ price(first) }. Day 30: ${ price(last) }.`
  },
  {
    key: 'crash',
    name: 'The crash',
    reward: 'a parachute stamp',
    at: crashAt,
    lesson: 'A plan does not stop a fall. It kept buying after the crash, and the price ended '
      + 'lower still.',
    proofOf: crashProofOf
  },
  {
    key: 'roundTrip',
    name: 'The round trip',
    reward: 'a boomerang stamp',
    at: roundTripAt,
    lesson: 'The price ended where it started, yet the plan paid less than that: its $1 meals '
      + 'bought more coins in the dip.',
    proofOf: ({ first, price }) => `Day 1 and day 30: ${ price(first) }.`
  },
  {
    key: 'spike',
    name: 'The spike',
    reward: 'a firework stamp',
    at: spikeAt,
    lesson: 'The big jump faded by day 30. The plan put just $1 on the top day, as on each of '
      + 'its days.',
    proofOf: ({ top, topDay, last, price }) => `Top: ${ price(top) } on day ${ topDay + 1 }. `
      + `Day 30: ${ price(last) }.`
  },
  {
    key: 'flat',
    name: 'The flat month',
    reward: 'a pancake stamp',
    at: flatAt,
    lesson: 'Prices barely moved, so when you bought hardly mattered: you and the plan end up '
      + 'close.',
    proofOf: flatProofOf
  },
  {
    key: 'nearZero',
    name: 'Near zero',
    reward: 'an empty bowl stamp',
    at: nearZeroAt,
    lesson: 'A plan keeps buying a coin on its way to zero. It spreads the buys out, it does not '
      + 'pick the coin.',
    proofOf: (facts) => `The plan's $10 are worth ${ worthOf(facts.planWorth) } now, yours `
      + `${ worthOf(facts.worth) }.`
  }
]

export const LADDER_REWARD = 'the calendar hat'

const bottomDayOf = (closes) => closes.indexOf(Math.min(...closes))

const LATE_PLAN_DAYS = [24, 27]

/**
 * The second ladder: six more months, with shapes the first six do not have. Opens once all six
 * of the first are cleared, one month a day, and is numbered on from it: months 7 to 12.
 */
export const LADDER_TWO = [
  {
    key: 'doubleDip',
    name: 'The double dip',
    reward: 'a wave stamp',
    at: doubleDipAt,
    lesson: 'Two dips this month. The plan bought in both without seeing either coming.',
    proofOf: (facts) => `The plan's buys in the dips: ${ planBuysWordsOf(facts, DIPS) }.`
  },
  {
    key: 'lateDrop',
    name: 'The late drop',
    reward: 'a falling leaf stamp',
    at: lateDropAt,
    lesson: 'Calm for three weeks, then a drop. The plan still had $2 left for the low days.',
    proofOf: (facts) => `The plan's last buys: ${ planBuysWordsOf(facts, LATE_PLAN_DAYS) }.`
  },
  {
    key: 'fakeOut',
    name: 'The fake-out',
    reward: 'a kite stamp',
    at: fakeOutAt,
    lesson: 'An early dip, then up every day after. A lower price never came back.',
    proofOf: ({ closes, last, price }) => {
      const low = bottomDayOf(closes)

      return `Lowest: ${ price(closes[low]) } on day ${ low + 1 }. Day 30: ${ price(last) }.`
    }
  },
  {
    key: 'stairs',
    name: 'The staircase',
    reward: 'a staircase stamp',
    at: stairsAt,
    lesson: 'Up in flat steps. Which day in a step barely mattered, which step mattered a lot.',
    proofOf: ({ first, last, price }) => {
      return `First step about ${ price(first) }, last about ${ price(last) }.`
    }
  },
  {
    key: 'vee',
    name: 'The V',
    reward: 'a bird stamp',
    at: veeAt,
    lesson: 'Straight down, then straight up past the start. $1 bought the most coins at the '
      + 'bottom, mid month.',
    proofOf: ({ closes, last, price }) => {
      const low = bottomDayOf(closes)

      return `Bottom: ${ price(closes[low]) } on day ${ low + 1 }. Day 30: ${ price(last) }.`
    }
  },
  {
    key: 'oneJump',
    name: 'The one jump',
    reward: 'a frog stamp',
    at: oneJumpAt,
    lesson: 'Flat for weeks, then one jump. 9 of the plan\'s 10 buys came before it.',
    proofOf: ({ first, last, price }) => {
      return `Before the jump: about ${ price(first) }. Day 30: ${ price(last) }.`
    }
  }
]

// What clearing all six of the second ladder gives: a thing for the habitat.
export const LADDER_TWO_REWARD = 'the sundial'

// Each ladder, the number of its first month and what all six give.
const LADDERS = [
  { months: LADDER, firstNumber: 1, reward: LADDER_REWARD },
  { months: LADDER_TWO, firstNumber: LADDER.length + 1, reward: LADDER_TWO_REWARD }
]

const hasKey = (key) => (month) => month.key === key

const ladderOfKey = (key) => LADDERS.find((ladder) => ladder.months.some(hasKey(key))) ?? null

const monthOf = (key) => ladderOfKey(key)?.months.find(hasKey(key)) ?? null

// A month's number across both ladders: 1 to 6, then 7 to 12.
const numberOf = (key) => {
  const ladder = ladderOfKey(key)

  return ladder.firstNumber + ladder.months.findIndex(hasKey(key))
}

/**
 * A month's number across both ladders, for "Month 9": 1 to 6, then 7 to 12. Null for an
 * unknown key.
 * @param {string} key
 */
export const ladderNumberOf = (key) => (ladderOfKey(key) ? numberOf(key) : null)

/**
 * Whether a key is one of the second ladder's months, kept in `game.plan.ladderTwo`.
 * @param {string} key
 */
export const isLadderTwoKey = (key) => LADDER_TWO.some(hasKey(key))

/**
 * A ladder month's 30 days, made up, starting at the pet's price today so the numbers look like
 * its coin. Each close is a price as the round prints it (printedOf), so every sum shown works
 * out from the prices shown. Empty for an unknown month or price.
 * @param {string} key A month's key from LADDER
 * @param {number} priceUsd The pet's price today
 * @returns {{ t: number, close: number }[]}
 */
export const ladderDaysOf = (key, priceUsd) => {
  const month = monthOf(key)
  const known = Number.isFinite(priceUsd) && priceUsd > 0
  if (!month || !known) return []

  return Array.from({ length: PLAN.DAYS }, (_, day) => ({
    t: SAMPLE_LAST_DAY - (LAST - day) * DAY_MS,
    close: printedOf(priceUsd * month.at(day))
  }))
}

/**
 * What the finished month taught: its lesson, and the proof in this round's numbers.
 * @param {string} key
 * @param {{ close: number }[]} days From ladderDaysOf
 * @param {{ buys: number[], planBuys: number[] }} round The finished round (finishOf)
 * @returns {{ lesson: string, proof: string }|null}
 */
export const ladderLessonOf = (key, days, round) => {
  const month = monthOf(key)
  if (!month || days.length !== PLAN.DAYS || round.buys.length === 0) return null

  return { lesson: month.lesson, proof: month.proofOf(factsOf(days, round)) }
}

// The ladder in the book: when it started, and each month's plays. `from` is the UTC day of the
// player's first counted normal round, when month 1 opens.
const NO_LADDER = { from: null, months: {} }

const NO_MONTH = { plays: 0, cleared: false, best: null }

/**
 * The ladder once the player has played a normal round that counts (resultOf's `counts`): month
 * 1 opens today. The same ladder when it started already.
 * @param {{ from: number|null, months: Object }|null} ladder
 * @param {number} day UTC day number
 */
export const ladderStartedOn = (ladder, day) => {
  const before = { ...NO_LADDER, ...ladder }

  return before.from === null ? { ...before, from: day } : before
}

/**
 * How many months are open on `day`: one on the day the ladder starts, one more each day after.
 * @param {{ from: number|null }|null} ladder
 * @param {number} day UTC day number
 */
export const ladderOpenOf = (ladder, day) => {
  const from = ladder?.from ?? null
  if (from === null || day < from) return 0

  return Math.min(LADDER.length, day - from + 1)
}

/**
 * True once all six months of the first ladder are cleared: the day the second ladder starts
 * (ladderStartedOn on the book's second ladder).
 * @param {{ months: Object }|null} ladder The first ladder
 */
export const isLadderDone = (ladder) => {
  const isCleared = (month) => Boolean(ladder?.months?.[month.key]?.cleared)

  return LADDER.every(isCleared)
}

/**
 * A ladder after one of its months was played: the first ladder with a LADDER key, the second
 * with a LADDER_TWO key. Cleared with at least one dollar fed by hand. `best` is the round with
 * the player's best edge over the plan (edgeOf), kept with its prices.
 * @param {{ from: number|null, months: Object }|null} ladder
 * @param {string} key
 * @param {{ paid: number, planPaid: number, fed: number, counts?: boolean }} result From resultOf
 * @returns {{ ladder: Object, cleared: boolean, firstClear: boolean, allCleared: boolean,
 *   wasCleared: boolean }} `firstClear` is true when this play cleared the month for the first
 *   time, `allCleared` when that made all six cleared, `wasCleared` when it was cleared before
 */
export const ladderAfter = (ladder, key, result) => {
  const before = { ...NO_LADDER, ...ladder }
  if (!monthOf(key)) return { ladder: before, cleared: false, firstClear: false, allCleared: false }

  const month = { ...NO_MONTH, ...before.months[key] }
  const cleared = result.fed > 0
  const edge = edgeOf(result)
  const isBetter = cleared && (month.best === null || edge > month.best.edge)
  const best = isBetter ? { edge, paid: result.paid, planPaid: result.planPaid } : month.best

  const months = {
    ...before.months,
    [key]: { plays: month.plays + 1, cleared: month.cleared || cleared, best }
  }

  const firstClear = cleared && !month.cleared
  const isCleared = (each) => Boolean(months[each.key]?.cleared)
  const allCleared = firstClear && ladderOfKey(key).months.every(isCleared)

  return {
    ladder: { ...before, months },
    cleared,
    firstClear,
    allCleared,
    wasCleared: month.cleared
  }
}

// The words: the picker's title and line, each month's row, the ready card and the end card.

export const LADDER_TITLE = 'Month ladder'

export const LADDER_LINE = 'Six made-up months, one more each day. Each one shows a true thing '
  + 'about buying on a plan.'

export const LADDER_LOCKED = 'Play a round of Beat the plan to open the first month.'

export const LADDER_TWO_TITLE = 'Month ladder 2'

export const LADDER_TWO_LINE = 'Six more made-up months, one more each day.'

export const LADDER_TWO_LOCKED = 'Clear all six months above to open these.'

/**
 * "Best: 2.1% less per coin than the plan.": a row note, so 8 words at most. The percent is
 * the one the month's end card showed. When every play paid more than the plan, the best one
 * is only the closest: "Closest: 4.2% more per coin than the plan."
 * @param {{ paid: number, planPaid: number }} best
 */
export const ladderBestOf = ({ paid, planPaid }) => {
  const gap = gapOf(paid, planPaid)
  if (gap < PLAN.TIE_BELOW) return 'Best: about the same as the plan.'

  const percent = gapPercentOf(gap)

  return paid < planPaid
    ? `Best: ${ percent } less per coin than the plan.`
    : `Closest: ${ percent } more per coin than the plan.`
}

const opensWordsOf = (days) => (days === 1 ? 'Opens tomorrow' : `Opens in ${ days } days`)

const noteOf = ({ open, opensIn, entry }) => {
  if (!open) return opensWordsOf(opensIn)
  if (entry.cleared) return ladderBestOf(entry.best)

  return entry.plays > 0 ? 'Feed at least once to clear it.' : 'New'
}

const rowsOf = ({ months, firstNumber }, locked) => (ladder, day) => {
  const open = ladderOpenOf(ladder, day)
  const started = (ladder?.from ?? null) !== null

  return months.map((month, index) => {
    const entry = { ...NO_MONTH, ...ladder?.months?.[month.key] }
    const isOpen = index < open
    const number = firstNumber + index
    const opensIn = started ? index - open + 1 : null
    const note = started ? noteOf({ open: isOpen, opensIn, entry }) : locked

    return {
      key: month.key,
      number,
      title: entry.cleared ? `Month ${ number }: ${ month.name }` : `Month ${ number }`,
      open: isOpen,
      cleared: entry.cleared,
      note,
      reward: month.reward
    }
  })
}

/**
 * The picker's rows, one a month in order. A month's name shows once it is cleared: before that
 * it is "Month 3", so its shape is not known before it is played.
 * @param {{ from: number|null, months: Object }|null} ladder
 * @param {number} day UTC day number
 * @returns {{ key: string, number: number, title: string, open: boolean, cleared: boolean,
 *   note: string, reward: string }[]}
 */
export const ladderRowsOf = rowsOf(LADDERS[0], LADDER_LOCKED)

/**
 * The second ladder's rows, the same way: "Month 7" to "Month 12".
 * @param {{ from: number|null, months: Object }|null} ladder The second ladder
 * @param {number} day UTC day number
 */
export const ladderTwoRowsOf = rowsOf(LADDERS[1], LADDER_TWO_LOCKED)

/**
 * The ready card's line: "Made-up month 3 of 6. It starts at POND's price today." The second
 * ladder's months are 7 to 12 of 12.
 * @param {string} key
 * @param {string} name The pet's short name
 */
export const ladderReadyLineOf = (key, name) => {
  const { firstNumber, months } = ladderOfKey(key)
  const total = firstNumber + months.length - 1

  return `Made-up month ${ numberOf(key) } of ${ total }. It starts at ${ name }'s price today.`
}

/**
 * The end card's line on clearing, from ladderAfter: "Month 2 cleared: a parachute stamp." With
 * all six of a ladder: its reward too, the calendar hat or the sundial. A replay of a cleared
 * month, fed or not: "Month 1 is already cleared." Not cleared: what clears it.
 * @param {string} key
 * @param {{ cleared: boolean, firstClear: boolean, allCleared: boolean, wasCleared?: boolean }}
 *   after
 */
export const ladderClearLineOf = (key, { cleared, firstClear, allCleared, wasCleared }) => {
  const isReplay = wasCleared || (cleared && !firstClear)
  if (isReplay) return `Month ${ numberOf(key) } is already cleared.`
  if (!cleared) return 'Feed at least once by hand to clear this month.'

  const month = monthOf(key)
  const line = `Month ${ numberOf(key) } cleared: ${ month.reward }.`

  return allCleared ? `${ line } All six cleared: ${ ladderOfKey(key).reward }!` : line
}
