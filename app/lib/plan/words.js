import { priceBesideOf } from '@/app/lib/plan/price'
import {
  PLAN,
  averageOf,
  gapPercentOf,
  planDaysOf,
  printedOf,
  versusOf
} from '@/app/lib/plan/round'
import { PLAN_FED_TO_PAY } from '@/app/lib/school/rules'

// What the round says, in short plain lines. Pure, so the tests read them.

export { priceBesideOf }

const plural = (count, word) => `${ count } ${ count === 1 ? word : `${ word }s` }`

/**
 * "You paid $1.42 a coin."
 * @param {number} paid
 * @param {number[]} [beside] The prices on the same card (priceBesideOf)
 */
export const youPaidOf = (paid, beside) => `You paid ${ priceBesideOf(paid, beside) } a coin.`

/**
 * "The plan paid $1.38."
 * @param {number} planPaid
 * @param {number[]} [beside] The prices on the same card (priceBesideOf)
 */
export const planPaidOf = (planPaid, beside) => {
  return `The plan paid ${ priceBesideOf(planPaid, beside) }.`
}

// Who paid less per coin, by the gap as a share of the other side's price (gapOf), the same
// number the round shows while it plays. Said plainly: one month is no proof either way, so a
// lower price is not cheered as a win.
// A tie is under half a percent apart. It says "the same" only when the two prices print the
// same; else "about the same", with the gap, so it never contradicts the prices under it.
const tieHeadlineOf = ({ paid, otherPaid, by, who }) => {
  const tie = who === 'the plan' ? 'A tie' : `A tie with ${ who }`
  if (printedOf(paid) === printedOf(otherPaid)) return `${ tie }: the same price`

  const gap = gapPercentOf(by)
  const apart = gap === '0%' ? 'under 0.1%' : gap

  return `${ tie }: ${ apart } apart`
}

const HEADLINES = {
  won: ({ by, who }) => `You paid ${ gapPercentOf(by) } less than ${ who }`,
  lost: ({ by, who }) => `You paid ${ gapPercentOf(by) } more than ${ who }`,
  tie: tieHeadlineOf
}

export const NOT_COUNTED = 'This round does not count: you never fed.'

/**
 * The end card's headline: "You paid 3.9% less than the plan", or "A tie: 0.3% apart". A round
 * with nothing fed by hand does not count, and says so instead.
 * @param {{ outcome: 'won'|'lost'|'tie', by: number, counts?: boolean }} result From resultOf
 */
export const headlineOf = (result) => {
  if (result.counts === false) return NOT_COUNTED

  const { outcome, paid, planPaid, by } = result

  return HEADLINES[outcome]({ paid, otherPaid: planPaid, by, who: 'the plan' })
}

// "Your friend" is "your friend" inside a sentence; a name stays as it is.
const whoOf = (label) => (label.startsWith('Your ') ? `y${ label.slice(1) }` : label)

/**
 * The end card's first line in a friend's challenge: "You paid 3.1% less than your friend". The
 * gap is a share of the friend's price, worked out from the printed prices.
 * @param {number} paid The player's price a coin
 * @param {{ label: string, paid: number }} rival
 */
export const rivalHeadlineOf = (paid, rival) => {
  const { by, outcome } = versusOf(paid, rival.paid)

  return HEADLINES[outcome]({ paid, otherPaid: rival.paid, by, who: whoOf(rival.label) })
}

/**
 * Who paid less, the player or the friend, for the headline's colour.
 * @param {number} paid
 * @param {{ paid: number }} rival
 * @returns {'won'|'lost'|'tie'}
 */
export const rivalOutcomeOf = (paid, rival) => versusOf(paid, rival.paid).outcome

/**
 * "Your friend paid $0.03200 a coin."
 * @param {{ label: string, paid: number }} rival
 * @param {number[]} [beside] The prices on the same card (priceBesideOf)
 */
export const rivalPaidOf = ({ label, paid }, beside) => {
  return `${ label } paid ${ priceBesideOf(paid, beside) } a coin.`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// A day as people write it, in UTC: "3 Nov 2025". Takes ms or an ISO date.
const dayPartsOf = (when) => {
  const date = new Date(when)

  return { day: date.getUTCDate(), month: MONTHS[date.getUTCMonth()], year: date.getUTCFullYear() }
}

/**
 * Which 30 days a month is: "3 Nov to 2 Dec 2025", or "28 Dec 2025 to 26 Jan 2026" across a
 * new year. Null without both days.
 * @param {{ from?: number|string, to?: number|string }|null} dates Ms or ISO dates, UTC
 * @returns {string|null}
 */
export const datesWordsOf = (dates) => {
  if (!dates?.from || !dates?.to) return null

  const from = dayPartsOf(dates.from)
  const to = dayPartsOf(dates.to)
  const sameYear = from.year === to.year
  const start = `${ from.day } ${ from.month }${ sameYear ? '' : ` ${ from.year }` }`

  return `${ start } to ${ to.day } ${ to.month } ${ to.year }`
}

/**
 * The end card's line on where the prices came from: "Real prices, 3 Nov to 2 Dec 2025." or
 * "Made-up prices." Null when neither is known.
 * @param {{ madeUp?: boolean, dates?: Object|null }} month
 * @returns {string|null}
 */
export const sourceLineOf = ({ madeUp = false, dates = null }) => {
  if (madeUp) return 'Made-up prices.'

  const days = datesWordsOf(dates)

  return days ? `Real prices, ${ days }.` : null
}

/**
 * The daily month's facts once it is over, for the end card's caption: "TRUMP · 2 Jun to 1 Jul
 * 2026".
 * @param {{ coin: { symbol: string }, from: string, to: string }} mystery /api/daily's answer
 */
export const mysteryFactsOf = (mystery) => {
  const days = datesWordsOf(mystery)

  return days ? `${ mystery.coin.symbol } · ${ days }` : mystery.coin.symbol
}

/**
 * Mystery mode, the daily month: the coin's name is hidden and its prices are scaled, said once
 * on the ready card.
 */
export const MYSTERY_LINE = 'A real coin\'s month. Its name shows at the end.'
export const SCALED_LINE = 'Prices are scaled so day 1 is $1.00.'


/**
 * The intro's line on the plan's days: "The plan buys on days 1, 4, 7 and so on to 28." For a
 * coin with fewer days to play, its own days: 25 days are "1, 3, 6 and so on to 23".
 * @param {number} [count] Days in the round
 */
export const planDaysLineOf = (count = PLAN.DAYS) => {
  const [first, second, third] = planDaysOf(count).map((index) => index + 1)
  const last = planDaysOf(count).at(-1) + 1

  return `The plan buys on days ${ first }, ${ second }, ${ third } and so on to ${ last }.`
}

/**
 * Every price a round shows on a day, for priceBesideOf: the closes so far and the two
 * averages. The header, the chart's labels and the end card all print beside these, so they all
 * have the same decimals, and no price to come changes them.
 * @param {{ close: number }[]} days
 * @param {{ day: number, buys: number[], planBuys: number[] }} round
 * @returns {number[]}
 */
export const shownPricesOf = (days, round) => [
  ...days.slice(0, round.day + 1).map((day) => day.close),
  averageOf(days, round.buys),
  averageOf(days, round.planBuys)
].filter(Number.isFinite)

/**
 * "You 2, the plan 5".
 * @param {{ you: number, plan: number }} record
 */
export const scoreOf = (record) => `You ${ record.you }, the plan ${ record.plan }`

/**
 * "After 3 rounds", or "After 3 rounds, 1 tie": the score's title on the end card.
 * @param {{ you: number, plan: number, rounds: number }} record With this round in it
 */
export const scoreTitleOf = ({ you, plan, rounds }) => {
  const ties = rounds - you - plan
  const after = `After ${ rounds } rounds`

  return ties > 0 ? `${ after }, ${ plural(ties, 'tie') }` : after
}

// The lesson that is always true: a dollar buys more coins when the price is low, so a price
// paid in equal dollar meals is never above the plain average of the prices, before fees. A
// round has no fee, so the end card's proof line needs no "before fees".
export const CHEAP_DAYS = 'Same $1 buys more coins on cheap days.'

/**
 * The proof from this round: "Plain average of the plan's 10 days: $1.40, more than it paid."
 * What the plan paid is on the line above it on the end card, so it is not said again.
 * @param {{ planPlain: number, planPaid: number, meals: number, beside?: number[] }} numbers
 *   `beside` is the prices on the same card (priceBesideOf)
 */
export const proofOf = ({ planPlain, planPaid, meals, beside }) => {
  const price = priceBesideOf(planPlain, beside)
  const plain = `Plain average of the plan's ${ meals } days: ${ price }`
  const paidLess = printedOf(planPaid) < printedOf(planPlain)

  return `${ plain }, ${ paidLess ? 'more than it paid' : 'the same as it paid' }.`
}

/**
 * True from the second round on, when the end card shows the score.
 * @param {{ rounds?: number }} record With this round in it
 */
export const showsScore = (record) => (record?.rounds ?? 0) >= PLAN.SCORE_FROM

/**
 * True from the sixth round on, when the end card says what the score means.
 * @param {{ rounds?: number }} record With this round in it
 */
export const showsRecord = (record) => (record?.rounds ?? 0) >= PLAN.LESSON_FROM

// What the score means. Not "a coin flip": on real coins (SOL, BONK and WIF, 183 months that
// mostly fell) random days beat the plan 55% of the time and lost 32%, because later buys win
// in a falling month. So the line only says what holds in any market.
export const RECORD_LESSON = 'Picking days wins when the month goes your way and loses when it '
  + 'does not. The plan never has to guess.'

// Next to the score, always: who wins one month is mostly the month's doing, which nobody knows
// on day 1. True for any record, and never says the plan wins most rounds.
export const LUCK_LINE = 'Who wins a month is mostly luck.'

// A record this lopsided either way (one side has 80% or more of the rounds won) after at least
// 3 and at most 20 rounds won is said to be few rounds. Beyond 20 the plain luck line stays.
const LOPSIDED = 0.8
const LOPSIDED_FROM = 3
const FEW_ROUNDS = 20

/**
 * The line next to the score: "Who wins a month is mostly luck.", or for a lopsided record
 * either way "You won 0 of 8 so far. That can be luck: 8 rounds are few."
 * @param {{ you: number, plan: number }} record
 */
export const luckLineOf = ({ you, plan }) => {
  const decided = you + plan
  const isFew = decided >= LOPSIDED_FROM && decided <= FEW_ROUNDS
  const isLopsided = Math.max(you, plan) >= decided * LOPSIDED
  if (!isFew || !isLopsided) return LUCK_LINE

  return `You won ${ you } of ${ decided } so far. That can be luck: ${ decided } rounds are few.`
}

/**
 * The score with what it can mean: "You 4, the plan 2. Who wins a month is mostly luck.", or
 * "You 0, the plan 8. You won 0 of 8 so far. That can be luck: 8 rounds are few."
 * @param {{ you: number, plan: number }} record With this round in it
 */
export const recordLineOf = (record) => `${ scoreOf(record) }. ${ luckLineOf(record) }`

const meanOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

// Buys this many days later or earlier than the plan's on average leaned late or early.
const LEAN_DAYS = 3

const isSameDays = (buys, planBuys) => {
  const sorted = [...buys].sort((a, b) => a - b)
  const planSorted = [...planBuys].sort((a, b) => a - b)

  return sorted.length === planSorted.length && sorted.every((day, at) => day === planSorted[at])
}

const leanOf = (buys, planBuys) => {
  const apart = meanOf(buys) - meanOf(planBuys)

  return apart >= LEAN_DAYS
    ? 'late'
    : apart <= -LEAN_DAYS
      ? 'early'
      : 'even'
}

// The month's shape that decides early against late: the average close of its second half next
// to its first. Two prices closer than this (2%) cost about the same.
const APART = 0.02

const sideOf = (from, to) => {
  const apart = (to - from) / from

  return apart >= APART
    ? 'higher'
    : apart <= -APART
      ? 'lower'
      : 'even'
}

const halvesOf = (days) => {
  const half = Math.floor(days.length / 2)
  const closes = days.map((day) => day.close)

  return sideOf(meanOf(closes.slice(0, half)), meanOf(closes.slice(half)))
}

// A person reads the chart's first price against its last. The line only names a side when that
// and the halves agree: a month that ended 5% lower with even halves went up and down.
const shapeOf = (days) => {
  const halves = halvesOf(days)
  const ends = sideOf(days[0].close, days.at(-1).close)

  return halves === ends ? halves : 'mixed'
}

const SHAPE_STARTS = {
  higher: 'Prices rose later',
  lower: 'Prices fell later',
  even: 'Prices stayed about level',
  mixed: 'Prices went up and down'
}

// When the month's shape and the player's timing explain the result, the line says so. Every
// other round says what the month's shape meant for picking days. Neither says the result again:
// the headline over it already does.
const TIMING_ENDS = [
  { shape: 'lower', lean: 'late', outcome: 'won', end: 'waiting won' },
  { shape: 'higher', lean: 'early', outcome: 'won', end: 'buying early won' },
  { shape: 'higher', lean: 'late', outcome: 'lost', end: 'waiting cost you' },
  { shape: 'lower', lean: 'early', outcome: 'lost', end: 'buying early cost you' }
]

const SHAPE_ENDS = {
  higher: ', so the early days were cheaper.',
  lower: ', so the late days were cheaper.',
  even: ', so no part was a sure pick.',
  mixed: ', so no day was a sure pick.'
}

const SAME_DAYS = 'You fed on the plan\'s days: nothing to guess.'

/**
 * What this round teaches, from the month's shape: were later prices higher or lower (by the
 * halves and by the first price against the last, which must agree), and did the player's buys
 * lean early or late. "Prices fell later, so waiting won." 12 words at most and true for the
 * round: the tests check every claim.
 * @param {{ days: { close: number }[], buys: number[], planBuys: number[],
 *   outcome: 'won'|'lost'|'tie' }} round The finished round's days, buys (the last day's too),
 *   the plan's buys and who paid less
 * @returns {string|null}
 */
export const lessonLineOf = ({ days, buys, planBuys, outcome }) => {
  if (buys.length === 0) return null
  if (isSameDays(buys, planBuys)) return SAME_DAYS

  const shape = shapeOf(days)
  const lean = leanOf(buys, planBuys)
  const isMatch = (row) => row.shape === shape && row.lean === lean && row.outcome === outcome
  const timing = TIMING_ENDS.find(isMatch)
  const end = timing ? `, so ${ timing.end }.` : SHAPE_ENDS[shape]

  return `${ SHAPE_STARTS[shape] }${ end }`
}

// The first round teaches while it plays: a few words over the chart on the first days.
const COACH_UNTIL = 12

const COACH_LINES = [
  {
    isMatch: ({ buys, day }) => buys.length === 0 && day === 0,
    text: 'The plan bought $1. Tap Feed to buy too.'
  },
  {
    isMatch: ({ buys, day }) => buys.length === 0 && day < COACH_UNTIL,
    text: 'Tap Feed to buy $1 today.'
  },
  {
    isMatch: ({ buys, day }) => buys.length > 0 && day - buys[0] <= 1,
    text: 'Your dashed line: what you paid per coin.'
  },
  {
    isMatch: ({ day }) => day < COACH_UNTIL,
    text: 'Lower line pays less per coin. Lower wins.'
  }
]

/**
 * The first round's few words over the chart for today, or null once it has taught.
 * @param {{ day: number, buys: number[] }} round
 * @returns {string|null}
 */
export const coachOf = (round) => COACH_LINES.find((row) => row.isMatch(round))?.text ?? null

/**
 * The first round's label at a buy as it lands: the plan's first, then the player's first.
 * @param {{ day: number, buys: number[] }} round
 * @returns {{ day: number, who: 'you'|'plan', text: string }|null}
 */
export const buyNoteOf = ({ day, buys }) => {
  if (buys.length === 0 && day <= 1) return { day: 0, who: 'plan', text: 'Plan bought $1' }

  const justBought = buys.length > 0 && day - buys[0] <= 1

  return justBought ? { day: buys[0], who: 'you', text: 'You bought $1' } : null
}

// From this many dollars left for the last day, they decide the round more than the month's
// shape, so the end card's one line says that instead of the lesson.
const LEFT_OVER_SAID_FROM = 3

/**
 * The end card's one line on why the round went as it did: the dollars left for the last day
 * when there were 3 or more ("4 left-over dollars went in on the last day."), else the lesson
 * (lessonLineOf). Null for a round that does not count (nothing fed): nothing to explain.
 * @param {{ days: { close: number }[], buys: number[], planBuys: number[] }} round
 * @param {{ outcome: 'won'|'lost'|'tie', forced: number, counts?: boolean }} result
 * @returns {string|null}
 */
export const endWhyOf = (round, result) => {
  if (result.counts === false) return null
  if (result.forced >= LEFT_OVER_SAID_FROM) {
    return `${ result.forced } left-over dollars went in on the last day.`
  }

  return lessonLineOf({ ...round, outcome: result.outcome })
}

const ALL_LAST = `All ${ PLAN.MEALS } dollars went in on the last day: one guess with everything.`

const leftOverOf = (forced) => {
  return forced === 1
    ? `1 of your ${ PLAN.MEALS } dollars was left over, so it went in on the last day.`
    : `${ forced } of your ${ PLAN.MEALS } dollars were left over, so they went in on the last day.`
}

/**
 * Said first on the end card when dollars were left for the last day, with the same count the
 * chart shows on it: "6 of your 10 dollars went in on the last day: 5 left over and 1 you fed.
 * That is one big guess." Null when every dollar was fed by hand. How the guess went is the
 * lesson line's (lessonLineOf).
 * @param {{ forced: number, fed: number, lastDay?: number }} result From resultOf. `lastDay`
 *   is every dollar bought on the last day, left over or fed
 * @returns {string|null}
 */
export const lastDayLineOf = ({ forced, fed, lastDay = forced }) => {
  if (forced === 0) return null
  if (fed === 0) return ALL_LAST

  const fedThen = lastDay - forced
  const went = fedThen > 0
    ? `${ lastDay } of your ${ PLAN.MEALS } dollars went in on the last day: ${ forced } left over `
      + `and ${ fedThen } you fed.`
    : leftOverOf(forced)

  return `${ went } That is one big guess.`
}

// Why a finished round paid no treat, in a few words.
const UNPAID_LINES = {
  fed: `Feed ${ PLAN_FED_TO_PAY } or more by hand for a treat.`,
  pet: 'This pet paid its treat today. More tomorrow.',
  day: 'No paid plays left today. More tomorrow.'
}

/**
 * "Feed 3 or more by hand for a treat." Null for no reason or one it does not know.
 * @param {'fed'|'pet'|'day'|null} reason `fed`: under 3 dollars fed by hand. `pet`: this pet's
 *   round already paid today. `day`: the day's paid plays are used up
 * @returns {string|null}
 */
export const unpaidLineOf = (reason) => UNPAID_LINES[reason] ?? null

/**
 * "3 meals left, bought today".
 * @param {number} forced
 */
export const forcedLineOf = (forced) => `${ plural(forced, 'meal') } left, bought today`

/**
 * "+3.2%" or "-8.4%", for today's move.
 * @param {number|null} move A share
 */
export const moveOf = (move) => {
  if (move === null || !Number.isFinite(move)) return ''

  const sign = move > 0 ? '+' : ''

  return `${ sign }${ (move * 100).toFixed(1) }%`
}
