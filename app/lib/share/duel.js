import { LADDER, LADDER_TWO, ladderDaysOf, ladderNumberOf } from '@/app/lib/plan/ladder'
import { priceBesideOf } from '@/app/lib/plan/price'
import {
  PLAN,
  averageOf,
  gapOf,
  gapPercentOf,
  planDaysOf,
  printedOf
} from '@/app/lib/plan/round'
import { buysOf, paidOfBuys } from '@/app/lib/share/buys'
import { sharePriceOf } from '@/app/lib/share/fields'
import { MONTH_KEYS } from '@/app/lib/share/lists'
import { petNameOf } from '@/app/lib/share/pet'

// A challenge: the same made-up ladder month for a friend. The card holds the month, the price
// it starts at, what the sender paid per coin, how many meals they fed by hand, their buys and
// their pet. The friend plays the very same 30 days (ladderDaysOf), then sees the two results
// and the plan's side by side, and sends an answer back: the same month with both rounds in it,
// so the sender sees the two without playing again. One round is mostly luck, so the words never
// say who invests better.

const MONTHS = [...LADDER, ...LADDER_TWO]

const monthOf = (key) => MONTHS.find((month) => month.key === key) ?? null

export const DUEL_LUCK_LINE = 'One round is mostly luck: it says little about who invests better.'

// The card keeps the price paid as the sender's screen printed it (printedOf), which is at most
// half a unit in its 4th digit off the true one: 5 in 10,000.
const EDGE = 1e-3

/**
 * The month's 30 days for a duel card, as both players play them.
 * @param {{ month: string, price: number }} card
 */
export const duelDaysOf = ({ month, price }) => ladderDaysOf(month, price)

const planPaidOf = (days) => averageOf(days, planDaysOf(days.length))

const isInRange = (days, paid) => {
  const closes = days.map((day) => day.close)
  const low = Math.min(...closes) * (1 - EDGE)
  const high = Math.max(...closes) * (1 + EDGE)

  return paid >= low && paid <= high
}

// The buys, when a code has them, must pay the price it says: a link cannot claim a better one.
const isPaidByBuys = (days, paid, buys) => {
  if (!buys) return true

  return Math.abs(paidOfBuys(days, buys) / paid - 1) <= EDGE
}

/**
 * Whether a duel's numbers can be true: a known month, a price paid between the month's lowest
 * and highest day, and the buys, if any, paying that price.
 * @param {{ month: string, price: number, paid: number, buys?: Object[]|null }} card
 */
export const isDuelSound = (card) => {
  const days = duelDaysOf(card)
  if (days.length !== PLAN.DAYS) return false

  return isInRange(days, card.paid) && isPaidByBuys(days, card.paid, card.buys ?? null)
}

/**
 * Whether an answer's two rounds can both be true on its month.
 * @param {Object} card An answer card
 */
export const isAnswerSound = (card) => {
  const { month, price } = card
  const back = { month, price, paid: card.backPaid, buys: card.backBuys }

  return isDuelSound(card) && isDuelSound(back)
}

const OUTCOMES = [
  { isMatch: ({ by }) => by < PLAN.TIE_BELOW, outcome: 'tie' },
  { isMatch: ({ paid, planPaid }) => paid < planPaid, outcome: 'won' },
  { isMatch: () => true, outcome: 'lost' }
]

const VERSUS_PLAN = {
  won: (percent) => `${ percent } less than the plan`,
  lost: (percent) => `${ percent } more than the plan`,
  tie: () => 'Same as the plan'
}

// One player's price next to the plan's: { paid, price, outcome, percent, versus }. `beside` are
// the prices printed on the same screen, so all have the same decimals. gapOf works the percent
// out from the printed prices, so it follows from what the player reads.
const sideOf = (paid, planPaid, beside) => {
  const by = gapOf(paid, planPaid)
  const { outcome } = OUTCOMES.find((row) => row.isMatch({ by, paid, planPaid }))
  const percent = gapPercentOf(by)
  const price = priceBesideOf(paid, beside)

  return { paid, price, outcome, percent, versus: VERSUS_PLAN[outcome](percent) }
}

// Who of the two players paid less: the lower price against the higher one, as gapOf works it
// out from the printed prices.
const BETWEEN_LINES = {
  you: (percent) => `You paid ${ percent } less per coin than your friend`,
  friend: (percent) => `Your friend paid ${ percent } less per coin than you`,
  tie: () => 'You and your friend paid the same per coin'
}

export const betweenOf = (mine, theirs) => {
  const [low, high] = [mine, theirs].sort((a, b) => a - b)
  const by = gapOf(low, high)
  const who = by < PLAN.TIE_BELOW ? 'tie' : mine < theirs ? 'you' : 'friend'
  const percent = gapPercentOf(by)

  return { who, percent, line: BETWEEN_LINES[who](percent) }
}

const FRIEND_SAID = {
  won: (percent) => `I paid ${ percent } less per coin than the plan`,
  lost: (percent) => `I paid ${ percent } more per coin than the plan`,
  tie: () => 'The plan and I paid the same per coin'
}

const MONTH_LUCK = 'One made-up month is mostly luck.'

// The big words against the plan say who paid less, so a loss never reads like a win at a
// glance, and fit the picture's big size (13 letters at the least, 14 at the smallest size).
export const PLAN_STAT = {
  won: (percent) => `${ percent } less`,
  lost: () => 'Plan paid less',
  tie: () => 'Same as plan'
}

/**
 * The duel card's words. The month's name stays hidden: it would give its shape away.
 * @param {Object} card A sound duel card
 */
export const duelWords = (card) => {
  const planPaid = planPaidOf(duelDaysOf(card))
  const beside = [card.paid, planPaid]
  const friend = sideOf(card.paid, planPaid, beside)
  const said = FRIEND_SAID[friend.outcome](friend.percent)
  const planPrice = priceBesideOf(planPaid, beside)
  const prices = `${ friend.price } against ${ planPrice }`

  return {
    title: 'Same month, your turn',
    stat: PLAN_STAT[friend.outcome](friend.percent),
    tone: friend.outcome,
    line: `I paid ${ friend.price } per coin, the plan ${ planPrice }. ${ MONTH_LUCK }`,
    posts: [
      `${ said } on a made-up month in Longtails, ${ prices }. Same month, your turn.`,
      `I played a made-up month in Longtails. ${ said }, ${ prices }. Your turn, same 30 days.`,
      `Same month, your turn. ${ said } in Longtails, ${ prices }. One round is mostly luck.`
    ]
  }
}

// The answer's words are the friend's, to the sender: "I" is the friend, "you" the sender.
const ANSWER_SAID = {
  you: (percent) => `I paid ${ percent } less per coin than you`,
  friend: (percent) => `you paid ${ percent } less per coin than me`,
  tie: () => 'we paid the same per coin'
}

// An answer's big words, the friend's: who of the two paid less. Both players read it, so
// neither side is coloured as a loss; only a tie looks plain.
export const ANSWER_STAT = {
  you: () => 'I paid less',
  friend: () => 'You paid less',
  tie: () => 'Same price'
}

export const ANSWER_TONE = { you: null, friend: null, tie: 'tie' }

const capitalOf = (words) => `${ words.charAt(0).toUpperCase() }${ words.slice(1) }`

/**
 * The answer card's words, the friend's to the sender. The month's name stays hidden.
 * @param {Object} card A sound answer card
 */
export const answerWords = (card) => {
  const beside = [card.backPaid, card.paid]
  const mine = priceBesideOf(card.backPaid, beside)
  const yours = priceBesideOf(card.paid, beside)
  const { who, percent } = betweenOf(card.backPaid, card.paid)
  const said = ANSWER_SAID[who](percent)
  const prices = `${ mine } against your ${ yours }`

  return {
    title: 'I played your month',
    stat: ANSWER_STAT[who](),
    tone: ANSWER_TONE[who],
    line: `I paid ${ mine } per coin, you paid ${ yours }. ${ MONTH_LUCK }`,
    posts: [
      `I played your Longtails month: ${ said }, ${ prices }. ${ MONTH_LUCK }`,
      `${ capitalOf(said) } on the same made-up month in Longtails, ${ prices }. Mostly luck!`,
      `Your month, my turn in Longtails: ${ said }. ${ MONTH_LUCK } Your move.`
    ]
  }
}

/**
 * The three numbers after the friend played: { you, friend, plan, between, month, lesson, luck }.
 * Each of `you` and `friend` is { paid, price, outcome, percent, versus, fed }; `plan` is
 * { paid, price }. `between` says who of the two paid less: { who: 'you'|'friend'|'tie',
 * percent, line }. `month` is "Month 2: The crash" and `lesson` its true line.
 * @param {Object} card A sound duel card
 * @param {{ paid: number, fed: number }} mine The visitor's round (PlanRun onDone)
 */
export const duelResultOf = (card, mine) => {
  const planPaid = planPaidOf(duelDaysOf(card))
  const beside = [mine.paid, card.paid, planPaid]
  const month = monthOf(card.month)

  return {
    you: { ...sideOf(mine.paid, planPaid, beside), fed: mine.fed },
    friend: { ...sideOf(card.paid, planPaid, beside), fed: card.fed },
    plan: { paid: planPaid, price: priceBesideOf(planPaid, beside) },
    between: betweenOf(mine.paid, card.paid),
    month: `Month ${ ladderNumberOf(card.month) }: ${ month.name }`,
    lesson: month.lesson,
    luck: DUEL_LUCK_LINE
  }
}

/**
 * The same result for the sender opening their friend's answer: `you` is the sender's round,
 * `friend` the answer's.
 * @param {Object} card A sound answer card
 */
export const answerResultOf = (card) => {
  const theirs = { month: card.month, price: card.price, paid: card.backPaid, fed: card.backFed }

  return duelResultOf(theirs, { paid: card.paid, fed: card.fed })
}

/**
 * A duel card for a finished ladder round, or null when it cannot be one: an unknown month or
 * price, or a round with nothing fed by hand (it does not count).
 * @param {{ month: string, price: number, result: { paid: number, fed: number } }} round
 *   `price` is what the month started from (the pet's price passed to ladderDaysOf)
 */
export const duelCardOf = ({ month, price, result, pet = null }) => {
  if (!MONTH_KEYS.includes(month) || !(result?.fed > 0)) return null

  const card = {
    kind: 'duel',
    month,
    price: sharePriceOf(price),
    paid: sharePriceOf(printedOf(result.paid)),
    fed: Math.min(PLAN.MEALS, result.fed),
    buys: buysOf(result.spend),
    pet
  }

  return card.price && card.paid && isDuelSound(card) ? card : null
}

/**
 * The answer to a challenge: its month and the sender's round as the challenge had them, and
 * the friend's round (PlanRun onDone, `spend` in). Null for a round with nothing fed by hand or
 * no buys.
 * @param {Object} card The sound duel card that was played
 * @param {{ paid: number, fed: number, spend: Object[] }} mine
 */
export const answerCardOf = (card, mine) => {
  if (!(mine?.fed > 0)) return null

  const answer = {
    kind: 'answer',
    month: card.month,
    price: card.price,
    paid: card.paid,
    fed: card.fed,
    buys: card.buys ?? null,
    backPaid: sharePriceOf(printedOf(mine.paid)),
    backFed: Math.min(PLAN.MEALS, mine.fed),
    backBuys: buysOf(mine.spend),
    pet: card.pet ?? null
  }

  return answer.backPaid && answer.backBuys && isAnswerSound(answer) ? answer : null
}

/**
 * The ready card's line for a friend opening a challenge (PlanRun `readyLine`): who sent it,
 * what they are about to play, how long, no wallet. "Your friend played this made-up month
 * with SUNNY. Now you play the same 30 days: about 35 seconds, no wallet. Their buys show at
 * the end." A code from before buys only has the friend's price to show.
 * @param {Object} card A sound duel card
 */
export const duelReadyLineOf = (card) => {
  const name = card.pet ? petNameOf(card.pet) : null
  const played = name
    ? `Your friend played this made-up month with ${ name }.`
    : 'Your friend played this made-up month.'

  const shown = card.buys ? 'Their buys show at the end.' : 'Their price shows at the end.'

  return `${ played } Now you play the same 30 days: about 35 seconds, no wallet. ${ shown }`
}

/**
 * The friend's round as PlanRun's `rival` takes it. `buys` is left out for a code from before
 * buys were in it: then only the friend's average line shows.
 * @param {{ paid: number, buys?: Object[]|null }} round
 * @param {string} label
 */
export const rivalOf = ({ paid, buys }, label) => {
  return buys ? { label, paid, buys } : { label, paid }
}
