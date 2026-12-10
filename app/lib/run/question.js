import { formatPercent } from '@/app/lib/format'
import { priceBesideOf } from '@/app/lib/plan/price'
import { printedOf } from '@/app/lib/plan/round'
import { cleanPoints, lastDayOf } from '@/app/lib/run/level'

// The walk's end question, about the shape the pet just walked: three spots on a small drawing
// of the day, and one tap. It asks where $1 bought the most coins (the cheapest spot) or the
// fewest (the dearest). A day too flat to call asks if the time of buying mattered instead, with
// three answers to pick from. Pure, so the tests read it.

export const QUESTION = 'Where would $1 have bought the most coins?'
export const QUESTION_WHY = 'Lowest price, most coins for $1.'

export const FEWEST_QUESTION = 'Where would $1 have bought the fewest coins?'
export const FEWEST_WHY = 'Highest price, fewest coins for $1.'

export const FLAT_QUESTION = 'The price barely moved today. Did it matter when you bought?'
export const FLAT_RIGHT = 'same'

const FLAT_CHOICES = [
  { key: FLAT_RIGHT, label: 'Hardly: start, middle and end cost about the same' },
  { key: 'start', label: 'Yes: the start was much cheaper' },
  { key: 'end', label: 'Yes: the end was much cheaper' }
]

// A day whose high is under 3% over its low is flat enough to say it barely moved.
const FLAT_RANGE = 0.03

// A flat day's drawing spans this much up and down from the day's mean (5%), so it looks flat.
const FLAT_DRAWN = 0.05

const HOUR = 60 * 60 * 1000

// A middle spot this close to the start or the end, as a share of the day, is the same place.
const SPOT_ROOM = 0.15

// Spots closer in price than this (1%) are too close to call, so a flat day gets the flat question.
const CALL_APART = 0.01

// The drawing keeps at most this many points of the day.
const DRAWN = 48

const atIndex = (points, index, key) => ({ key, index, close: points[index].close })

const byClose = (a, b) => a.close - b.close
const byDearest = (a, b) => b.close - a.close

// A day that climbed has its cheapest spot at the start nearly every time, and one that fell at
// the end, so the question also asks for the dearest spot. `middles` are the middle spots to
// try, best first.
const ASKS = {
  most: { prompt: QUESTION, why: QUESTION_WHY, order: byClose, middles: ['low', 'high'] },
  fewest: { prompt: FEWEST_QUESTION, why: FEWEST_WHY, order: byDearest, middles: ['high', 'low'] }
}

// Which way a day is asked: from its last hour and how far it moved, so the same chart always
// asks the same, and the next hour or the next pet may ask the other way.
const askKeyOf = (points) => {
  const hour = Math.floor(points.at(-1).t / HOUR)
  const move = Math.round(points[0].close / points.at(-1).close * 100)

  return (hour + move) % 2 === 0 ? 'most' : 'fewest'
}

const lowestOf = (points) => points.reduce((best, point, index) => {
  return point.close < points[best].close ? index : best
}, 0)

const highestOf = (points) => points.reduce((best, point, index) => {
  return point.close > points[best].close ? index : best
}, 0)

// A spot this far from both ends, as the index of a price in the day, is a place of its own.
const isApartIn = (points) => {
  const last = points.length - 1

  return (index) => index >= last * SPOT_ROOM && index <= last * (1 - SPOT_ROOM)
}

// The middle spots to try, best first: the ask's (the day's low first for the most coins, its
// high first for the fewest), then the middle of the day. Only those apart from both ends are
// kept.
const middlesOf = (points, ask) => {
  const isApart = isApartIn(points)

  const found = {
    low: atIndex(points, lowestOf(points), 'low'),
    high: atIndex(points, highestOf(points), 'high')
  }

  const choices = [
    ...ask.middles.map((key) => found[key]),
    atIndex(points, Math.round((points.length - 1) / 2), 'middle')
  ]

  return choices.filter((choice) => isApart(choice.index))
}

// How far the right spot is from the next best, as a share of the cheaper of the two.
const gapOf = (spots, ask) => {
  const [right, next] = [...spots].sort(ask.order)

  return Math.abs(next.close - right.close) / Math.min(right.close, next.close)
}

// When none of those sets the spots 1% apart: the middle that sets them furthest apart.
const clearestMiddleOf = (points, start, end, ask) => {
  const isApart = isApartIn(points)
  const middles = points.map((_, index) => atIndex(points, index, 'middle'))
  const gapWith = (middle) => gapOf([start, middle, end], ask)
  const clearer = (best, middle) => (gapWith(middle) > gapWith(best) ? middle : best)

  return middles.filter((middle) => isApart(middle.index)).reduce(clearer)
}

const drawingOf = (points, min, max) => {
  const last = points.length - 1
  const every = Math.max(1, Math.ceil(points.length / DRAWN))
  const isKept = (_, index) => index % every === 0 || index === last
  const kept = points.filter(isKept)
  const shareOf = (close) => (max > min ? (close - min) / (max - min) : 0.5)
  const heightOf = (close) => Math.min(1, Math.max(0, shareOf(close)))

  return kept.map((point) => ({
    p: (point.t - points[0].t) / (points[last].t - points[0].t || 1),
    v: heightOf(point.close)
  }))
}

const apartWordsOf = (low, high) => {
  const apart = ((high - low) / low) * 100

  return apart < 1 ? 'under 1%' : `only ${ formatPercent(apart) }`
}

// The day's own high and low, with the same decimals, and a tiny price's zeros counted.
const flatWhyOf = (low, high) => {
  const [highText, lowText] = [high, low].map((price) => priceBesideOf(price, [high, low]))

  return `High ${ highText }, low ${ lowText }: ${ apartWordsOf(low, high) }`
    + ' apart, so any time cost about the same.'
}

// The answers move round from hour to hour, so the right one is not always in the same place.
const flatChoicesOf = (points) => {
  const turn = Math.floor(points.at(-1).t / HOUR) % FLAT_CHOICES.length

  return [...FLAT_CHOICES.slice(turn), ...FLAT_CHOICES.slice(0, turn)]
}

const flatQuestionOf = (points, min, max) => {
  const mean = (min + max) / 2
  const low = mean * (1 - FLAT_DRAWN)
  const high = mean * (1 + FLAT_DRAWN)

  return {
    kind: 'choices',
    prompt: FLAT_QUESTION,
    why: flatWhyOf(min, max),
    choices: flatChoicesOf(points),
    answer: FLAT_RIGHT,
    line: drawingOf(points, low, high)
  }
}

// With no chart, as for a coin nobody traded today, all that is known is two prices: now, and a
// day ago from the 24 hour change. The question asks about those two times only, and says
// nothing about the day's high, low or path, which nobody saw.
export const NO_CHART_QUESTION = 'No chart today. When did $1 buy more coins?'

const NO_CHART_CHOICES = [
  { key: 'ago', label: 'A day ago' },
  { key: 'now', label: 'Now' },
  { key: 'same', label: 'About the same' }
]

const NO_CHART_ENDS = {
  same: 'under 1% apart.',
  now: (apart) => `down ${ apart }. Cheaper now, so $1 buys more coins.`,
  ago: (apart) => `up ${ apart }. Cheaper a day ago, so $1 bought more coins.`
}

const noChartWhyOf = ({ ago, now, move, answer }) => {
  const [agoText, nowText] = [ago, now].map((price) => priceBesideOf(price, [ago, now]))
  const prices = `A day ago ${ agoText }, now ${ nowText }`
  const end = NO_CHART_ENDS[answer]
  const words = typeof end === 'function' ? end(formatPercent(Math.abs(move) * 100)) : end

  return `${ prices }: ${ words }`
}

// Both ends sit this far from the middle at least (5%), so a small change looks small.
const noChartLineOf = (move) => {
  const lift = Math.min(0.5, Math.abs(move) / (2 * Math.max(FLAT_DRAWN, Math.abs(move))))
  const sign = Math.sign(move)

  return [{ p: 0, v: 0.5 - sign * lift }, { p: 1, v: 0.5 + sign * lift }]
}

const noChartQuestionOf = (price, change) => {
  const knownChange = Number.isFinite(change) && change > -100
  if (!knownChange) return null

  const ago = price / (1 + change / 100)
  const move = printedOf(price) / printedOf(ago) - 1

  const answer = Math.abs(move) < CALL_APART
    ? 'same'
    : move < 0
      ? 'now'
      : 'ago'

  return {
    kind: 'choices',
    prompt: NO_CHART_QUESTION,
    why: noChartWhyOf({ ago, now: price, move, answer }),
    choices: NO_CHART_CHOICES,
    answer,
    line: noChartLineOf(move),
    dashed: true
  }
}

// The spots are named by when they are, never by what the price did there: "low" or "high"
// would give the answer away. The middle one by the time of day it was, on the player's clock.
const PARTS_OF_DAY = [
  { from: 5, word: 'Morning' },
  { from: 12, word: 'Afternoon' },
  { from: 17, word: 'Evening' },
  { from: 21, word: 'Night' }
]

/**
 * "Morning", "Afternoon", "Evening" or "Night": when `t` was on the local clock.
 * @param {number} t Milliseconds
 */
export const partOfDayOf = (t) => {
  const hour = new Date(t).getHours()
  const isStarted = (part) => hour >= part.from

  return PARTS_OF_DAY.findLast(isStarted)?.word ?? 'Night'
}

const spotLabelOf = (spot, t) => {
  if (spot.key === 'start') return 'Start'
  if (spot.key === 'end') return 'End'

  return partOfDayOf(t)
}

// Each spot says its price, with the same digits as the others: on a day that moved a lot, two
// spots 1% apart sit nearly level in the drawing, and the prices tell them apart.
const spotsOf = (points, chosen, min, max) => {
  const last = points.length - 1
  const span = points[last].t - points[0].t || 1
  const closes = chosen.map((spot) => spot.close)

  return chosen.map((spot) => ({
    key: spot.key,
    label: spotLabelOf(spot, points[spot.index].t),
    price: priceBesideOf(spot.close, closes),
    p: (points[spot.index].t - points[0].t) / span,
    v: max > min ? (spot.close - min) / (max - min) : 0.5,
    close: spot.close
  }))
}

const spotsQuestionOf = (points, chosen, min, max, ask) => {
  const [right] = [...chosen].sort(ask.order)

  return {
    kind: 'spots',
    prompt: ask.prompt,
    why: ask.why,
    spots: spotsOf(points, chosen, min, max),
    answer: right.key,
    line: drawingOf(points, min, max)
  }
}

/**
 * The question for a walk on these prices. A chart with one price or none asks about the two
 * prices known, a day ago and now (from `price` and `change`), with a dashed drawing. A day of 2
 * prices that moved 3% or more asks between its start and end. Null with no chart and no price
 * or change.
 * @param {{ t: number, close: number }[]} rawPoints The walk's prices, any order
 * @param {{ price?: number, change?: number, ask?: 'most'|'fewest' }} [options] The coin's
 *   price now and its 24 hour change in percent, for a chart with fewer than 2 prices. `ask`
 *   picks the question for a day that moved: where $1 bought the most coins (QUESTION) or the
 *   fewest (FEWEST_QUESTION). Left out, the chart picks, so the same chart always asks the same
 * @returns {{ kind: 'spots'|'choices', prompt: string, why: string, answer: string,
 *   line: { p: number, v: number }[], spots?: { key: 'start'|'low'|'high'|'middle'|'end',
 *   label: string, price: string, p: number, v: number, close: number }[],
 *   choices?: { key: string, label: string }[] }|null}
 *   A day that moved asks with `spots` in order along the day, `p` from 0 (start) to 1 (end) and
 *   `v` from 0 (the day's low) to 1 (its high). The right spot is the cheapest of the three, or
 *   the dearest when it asks for the fewest coins. `label` says when a spot is: "Start", "End", or
 *   the time of day for the middle one (partOfDayOf), never what the price did there. A flat
 *   day asks with `choices` instead. `answer` is the key of the right spot or choice, `why` the
 *   line said after it. `line` is the day to
 *   draw, and `dashed` is true when it is only two known prices, not the day's path
 */
export const questionOf = (rawPoints, { price, change, ask: askKey } = {}) => {
  const points = lastDayOf(cleanPoints(rawPoints))
  const now = points[0]?.close ?? price
  const hasPrice = Number.isFinite(now) && now > 0
  if (!hasPrice) return null
  if (points.length < 2) return noChartQuestionOf(now, change)

  const last = points.length - 1
  const closes = points.map((point) => point.close)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const flat = (max - min) / min < FLAT_RANGE
  const [start, end] = [atIndex(points, 0, 'start'), atIndex(points, last, 'end')]
  const ask = ASKS[askKey ?? askKeyOf(points)]
  const isClear = (middle) => gapOf([start, middle, end], ask) >= CALL_APART

  if (points.length < 3) {
    if (flat) return flatQuestionOf(points, min, max)

    return spotsQuestionOf(points, [start, end], min, max, ask)
  }

  const middle = middlesOf(points, ask).find(isClear) ?? clearestMiddleOf(points, start, end, ask)
  if (!isClear(middle) && flat) return flatQuestionOf(points, min, max)

  return spotsQuestionOf(points, [start, middle, end], min, max, ask)
}
