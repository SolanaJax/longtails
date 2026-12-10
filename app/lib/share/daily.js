import { bundledDailyOf, dailyDayOf, dailyNumberOf, indexedOf } from '@/app/lib/daily'
import { priceBesideOf } from '@/app/lib/plan/price'
import {
  PLAN,
  averageOf,
  gapOf,
  gapPercentOf,
  planDaysOf,
  printedOf
} from '@/app/lib/plan/round'
import { boughtDaysOf, buysOf, paidOfBuys } from '@/app/lib/share/buys'
import {
  ANSWER_STAT,
  ANSWER_TONE,
  PLAN_STAT,
  betweenOf
} from '@/app/lib/share/duel'
import { sharePriceOf } from '@/app/lib/share/fields'

// The daily month on a card: the same real 30 days of one coin for every player that day, its
// name hidden, prices scaled so day 1 is $1.00. The card holds the month's number, what the
// player paid per coin and what the plan paid, the player's buys and pet. Never the coin: a
// link must not spoil the month for a friend. A friend who plays it sends back an answer with
// both rounds in it. One month is mostly luck, so the words never say who invests better.

const DAY_MS = 24 * 60 * 60 * 1000

// Scaled prices start at $1.00, so a price paid sits far inside these.
const PAID_LEAST = 0.001
const PAID_MOST = 1000

const isPaid = (price) => price >= PAID_LEAST && price <= PAID_MOST

/**
 * Whether a daily card's prices can be from a round: both inside the scaled range. The page
 * works the prices out again from the buys once it has the month.
 * @param {{ paid: number, planPaid: number }} card
 */
export const isDailySound = ({ paid, planPaid }) => isPaid(paid) && isPaid(planPaid)

/**
 * Whether a daily answer's prices can be from two rounds of one month.
 * @param {{ paid: number, planPaid: number, backPaid: number }} card
 */
export const isDailyAnswerSound = (card) => isDailySound(card) && isPaid(card.backPaid)

const FILLED = '\u{1F7E9}'
const EMPTY = '⬜'

/**
 * The row of 30 squares: a green one for a day the player bought, a white one otherwise. It
 * says when, never at what price.
 * @param {{ day: number }[]} buys
 */
export const squaresOf = (buys) => {
  return boughtDaysOf(buys).map((bought) => (bought ? FILLED : EMPTY)).join('')
}

const PLAN_SAID = {
  won: (percent) => `I paid ${ percent } less per coin than the plan.`,
  lost: (percent) => `I paid ${ percent } more per coin than the plan.`,
  tie: () => 'The plan and I paid the same per coin.'
}

const outcomeOf = (paid, planPaid) => {
  const by = gapOf(paid, planPaid)
  const outcome = by < PLAN.TIE_BELOW ? 'tie' : paid < planPaid ? 'won' : 'lost'

  return { outcome, percent: gapPercentOf(by) }
}

const MOSTLY_LUCK = 'One month is mostly luck.'

/**
 * The daily card's words. No coin name anywhere: the X text is the number, the squares and the
 * result, like a daily puzzle.
 * @param {Object} card A sound daily card
 */
export const dailyWords = (card) => {
  const { outcome, percent } = outcomeOf(card.paid, card.planPaid)
  const result = PLAN_SAID[outcome](percent)
  const squares = squaresOf(card.buys)
  const title = `Daily month ${ card.number }`

  return {
    title,
    stat: PLAN_STAT[outcome](percent),
    tone: outcome,
    line: `${ result } ${ MOSTLY_LUCK } Same 30 days for everyone, coin hidden.`,
    squares: boughtDaysOf(card.buys),
    posts: [
      `Longtails ${ title.toLowerCase() }\n${ squares }\n${ result } ${ MOSTLY_LUCK }`,
      `${ title } in Longtails, same 30 days for all:\n${ squares }\n${ result } Mostly luck. Your turn?`,
      `${ squares }\nLongtails ${ title.toLowerCase() }: ${ result } Mostly luck. Can you pay less?`
    ]
  }
}

const ANSWER_SAID = {
  you: (percent) => `I paid ${ percent } less per coin than you.`,
  friend: (percent) => `You paid ${ percent } less per coin than me.`,
  tie: () => 'We paid the same per coin.'
}

/**
 * A daily answer's words, the friend's to the sender: "I" is the friend.
 * @param {Object} card A sound daily answer card
 */
export const dailyAnswerWords = (card) => {
  const { who, percent } = betweenOf(card.backPaid, card.paid)
  const said = ANSWER_SAID[who](percent)
  const squares = squaresOf(card.backBuys)
  const title = `Daily month ${ card.number }`

  return {
    title: `${ title }: my answer`,
    stat: ANSWER_STAT[who](),
    tone: ANSWER_TONE[who],
    line: `${ said } ${ MOSTLY_LUCK }`,
    squares: boughtDaysOf(card.backBuys),
    posts: [
      `Longtails ${ title.toLowerCase() }, my answer:\n${ squares }\n${ said } ${ MOSTLY_LUCK }`,
      `I played your ${ title.toLowerCase() } in Longtails:\n${ squares }\n${ said } Mostly luck!`,
      `${ squares }\n${ title } in Longtails, my turn: ${ said } ${ MOSTLY_LUCK }`
    ]
  }
}

/**
 * A daily card for a finished daily round (game.daily: `{ number, result }`, `result` PlanRun's
 * on the scaled prices, `spend` in), or null when it cannot be one.
 * @param {{ number: number, result: Object, pet?: Object|null }} round
 */
export const dailyCardOf = ({ number, result, pet = null }) => {
  if (!Number.isInteger(number) || !(result?.fed > 0)) return null

  const card = {
    kind: 'daily',
    number,
    paid: sharePriceOf(printedOf(result.paid)),
    planPaid: sharePriceOf(printedOf(result.planPaid)),
    buys: buysOf(result.spend),
    pet
  }

  return card.paid && card.planPaid && card.buys && isDailySound(card) ? card : null
}

/**
 * The answer to a daily card: the sender's round as the card had it and the friend's round.
 * @param {Object} card The daily card that was played
 * @param {{ paid: number, fed: number, spend: Object[] }} mine PlanRun onDone
 */
export const dailyAnswerCardOf = (card, mine) => {
  if (!(mine?.fed > 0)) return null

  const answer = {
    kind: 'dailyAnswer',
    number: card.number,
    paid: card.paid,
    planPaid: card.planPaid,
    buys: card.buys,
    backPaid: sharePriceOf(printedOf(mine.paid)),
    backBuys: buysOf(mine.spend),
    pet: card.pet ?? null
  }

  return answer.backPaid && answer.backBuys && isDailyAnswerSound(answer) ? answer : null
}

/**
 * The ready card's line for a friend opening a daily month link (PlanRun `readyLine`, in place
 * of the mystery line): who sent it, what it is, how long, no wallet. The scaled-prices line
 * still shows under it.
 * @param {{ number: number }} card A sound daily card
 */
export const dailyReadyLineOf = ({ number }) => {
  return `Your friend played daily month ${ number }: 30 days of a real coin, its name ` +
    'hidden. Now you play the same days: about 35 seconds, no wallet. The coin and their buys ' +
    'show at the end.'
}

/**
 * Where the page gets the month of daily number `number`.
 * @param {number} number
 */
export const dailyUrlOf = (number) => `/api/daily?day=${ dailyDayOf(number) }`

/**
 * The 30 days the round plays: the month's prices scaled so day 1 is $1.00, one a day from its
 * first day.
 * @param {{ prices: number[], from: string }} answer The /api/daily answer
 * @returns {{ t: number, close: number }[]}
 */
export const dailyPointsOf = (answer) => {
  const start = Date.parse(`${ answer.from }T00:00:00Z`)

  return indexedOf(answer.prices).map((close, index) => ({ t: start + index * DAY_MS, close }))
}

const utcDayOf = (time) => new Date(time).toISOString().slice(0, 10)

/**
 * Whether daily number `number`'s day has come, in UTC as the game counts days.
 * @param {number} number
 * @param {number} [now]
 */
export const isDailyOut = (number, now = Date.now()) => {
  return number <= (dailyNumberOf(utcDayOf(now)) ?? 0)
}

const fetchedOf = async (number, fetcher) => {
  const response = await fetcher(dailyUrlOf(number))
  if (!response.ok) return null

  return response.json()
}

/**
 * The month a friend's daily link plays: `{ answer, days }` from /api/daily or, when that fails
 * or says no, from the month bundled with the app, as the in-app daily does. `{ notYet: true }`
 * for a number whose day has not come, `{ failed: true }` when neither has the month.
 * @param {number} number
 * @param {{ now?: number, fetcher?: Function }} [options] `fetcher` is fetch, or a stand-in
 */
export const loadDailyMonth = async (number, { now = Date.now(), fetcher = fetch } = {}) => {
  if (!isDailyOut(number, now)) return { notYet: true }

  const fetched = await fetchedOf(number, fetcher).catch(() => null)
  const answer = fetched ?? bundledDailyOf(number)

  return answer ? { answer, days: dailyPointsOf(answer) } : { failed: true }
}

const planPaidOf = (days) => averageOf(days, planDaysOf(days.length))

/**
 * Two rounds of the month side by side, worked out from their buys on the month's own prices,
 * never from the prices in the link: { you, friend, plan, between }. Each player is
 * { paid, price, buys }; `between` says who paid less.
 * @param {{ t: number, close: number }[]} days dailyPointsOf
 * @param {{ buys: Object[] }} mine
 * @param {{ buys: Object[] }} theirs
 */
export const dailyResultOf = (days, mine, theirs) => {
  const planPaid = planPaidOf(days)
  const you = paidOfBuys(days, mine.buys)
  const friend = paidOfBuys(days, theirs.buys)
  const beside = [you, friend, planPaid]
  const sideOf = (paid, buys) => ({ paid, price: priceBesideOf(paid, beside), buys })

  return {
    you: sideOf(you, mine.buys),
    friend: sideOf(friend, theirs.buys),
    plan: { paid: planPaid, price: priceBesideOf(planPaid, beside) },
    between: betweenOf(you, friend)
  }
}
