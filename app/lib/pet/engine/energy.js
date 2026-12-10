import { formatUsd, plural } from '@/app/lib/format'
import { ASLEEP, ENERGY } from '@/app/lib/pet/engine/thresholds'
import { timesWords } from '@/app/lib/pet/engine/words'

const clampEnergy = (value) => Math.min(ENERGY.high, Math.max(ENERGY.low, Math.round(value)))

// Turnover is 24h volume divided by liquidity. 0.05 or less is 10, 1 or more is 90, and the
// range in between is spread on a log curve, so 0.22 (the middle on that curve) is 50.
export const energyOf = (turnover) => {
  if (turnover === null) return ENERGY.unknown
  if (turnover <= ENERGY.lowTurnover) return ENERGY.low
  if (turnover >= ENERGY.highTurnover) return ENERGY.high

  const span = Math.log(ENERGY.highTurnover / ENERGY.lowTurnover)
  const position = Math.log(turnover / ENERGY.lowTurnover) / span

  return Math.round(ENERGY.low + (ENERGY.high - ENERGY.low) * position)
}

// A usual day is 50, twice that is 70, half of it 30.
export const energyFromUsualDay = (ratio) => {
  if (!(ratio > 0)) return ENERGY.low

  return clampEnergy(ENERGY.usual + ENERGY.perDoubling * Math.log2(ratio))
}

/**
 * How busy trading is, 10 to 90: the last 24 hours against the token's usual day when that is
 * known, else against the money in its pools. Takes the signals.
 */
export const energyFor = (signals) => {
  return signals.usualDay
    ? energyFromUsualDay(shownRatioOf(signals.usualDay.ratio))
    : energyOf(signals.turnover)
}

// The share of a usual day as the sentence prints it, so the score follows from the printed
// number: OAK's 20 sat next to "about 40% of its usual day", where 40% gives 24. Under a usual
// day it prints whole percents, a little over it one decimal of times.
const SHOWN_RATIOS = [
  { isMatch: (ratio) => ratio >= 0.1 && ratio <= 0.8, shown: (ratio) => Math.round(ratio * 100) / 100 },
  { isMatch: (ratio) => ratio >= 1.2 && ratio < 1.75, shown: (ratio) => Math.round(ratio * 10) / 10 }
]

const shownRatioOf = (ratio) => {
  const row = SHOWN_RATIOS.find((candidate) => candidate.isMatch(ratio))

  return row ? row.shown(ratio) : ratio
}

// One row per kind of day, busiest first. `ratio` is the last 24 hours over a usual day.
const USUAL_DAY_WORDS = [
  { isMatch: (ratio) => ratio >= 10, words: () => 'over 10 times' },
  { isMatch: (ratio) => ratio >= 2.5, words: (ratio) => `about ${ Math.round(ratio) } times` },
  { isMatch: (ratio) => ratio >= 1.75, words: () => 'about twice' },
  { isMatch: (ratio) => ratio >= 1.2, words: (ratio) => `about ${ ratio.toFixed(1) } times` },
  { isMatch: (ratio) => ratio > 0.8, words: () => 'about the same as' },
  { isMatch: (ratio) => ratio >= 0.1, words: (ratio) => `about ${ Math.round(ratio * 100) }% of` },
  { isMatch: () => true, words: () => 'under a tenth of' }
]

// The score is not the share of a usual day: 71 is about twice a usual day's 50, so a line that
// names a times says how the score counts, and where it stops when it got there.
const SCALE_WORDS = [
  {
    isMatch: (ratio) => ratio >= 1.2,
    words: `Energy is ${ ENERGY.usual } on a usual day and goes up ${ ENERGY.perDoubling } ` +
      'each time trading doubles',
    stop: ENERGY.high,
    edge: 'top'
  },
  {
    isMatch: (ratio) => ratio <= 0.8,
    words: `Energy is ${ ENERGY.usual } on a usual day and goes down ${ ENERGY.perDoubling } ` +
      'each time trading halves',
    stop: ENERGY.low,
    edge: 'bottom'
  }
]

const scaleText = (ratio, energy) => {
  const scale = SCALE_WORDS.find((candidate) => candidate.isMatch(ratio))
  if (!scale) return null

  const { words, stop, edge } = scale

  return energy === stop
    ? `${ words }. ${ stop } is the ${ edge } of the scale, so it shows ${ stop }.`
    : `${ words }.`
}

const usualDayText = ({ ratio, basis }) => {
  const row = USUAL_DAY_WORDS.find((candidate) => candidate.isMatch(ratio))
  const trading = basis === 'pool' ? 'Trading in its main pool' : 'Trading'
  const text = `${ trading } is ${ row.words(ratio) } its usual day.`
  const scale = scaleText(ratio, energyFromUsualDay(shownRatioOf(ratio)))

  return scale ? `${ text } ${ scale }` : text
}

// Energy means one thing everywhere: how busy trading is next to a usual day. Without a usual
// day it is guessed from the pools, and the sentence says so.
const GUESSED = 'No usual day known yet, so this is guessed from its pools.'

const turnoverText = (turnover) => {
  if (turnover === null) return 'Couldn\'t see how much it traded yet.'
  if (turnover >= 1) {
    return `${ GUESSED } It traded ${ timesWords(turnover, 1) } the money in them in 24 hours.`
  }

  // Whole percents: SUSD's 360K against 4.2M is 8.6%, which read "about 10%" in tens.
  const share = Math.round(turnover * 100)
  const amount = share === 0 ? 'under 1%' : `about ${ share }%`

  return `${ GUESSED } It traded ${ amount } of the money in them in 24 hours.`
}

// The score stops at 10 and 90, so a day far off the usual one says where it stopped: "about 10%
// of its usual day" next to a 10 would read as a sum that does not come out. "90 / 100 ...
// Energy stops at 90, the highest score" read oddly, so it says the scale runs out instead.
const CLAMP_WORDS = [
  { score: ENERGY.low, words: `That is off the scale, so energy shows its least, ${ ENERGY.low }.` },
  { score: ENERGY.high, words: `That is off the scale, so energy shows its most, ${ ENERGY.high }.` }
]

const withClamp = (text, energy) => {
  const clamp = CLAMP_WORDS.find((row) => row.score === energy)

  return clamp ? `${ text } ${ clamp.words }` : text
}

// An asleep coin says how little traded, never a ratio: a coin that trades $800 on a day can be
// 4 times its usual day and still be asleep.
const asleepText = ({ volume24, trades24 }) => {
  if (volume24 === 0) return 'Nothing traded in the last 24 hours, so it is asleep.'
  if (volume24 !== null) {
    return `Only ${ formatUsd(volume24) } traded in the last 24 hours, so it is asleep.`
  }

  const inPool = 'in its main pool in the last 24 hours, so it is asleep.'

  return trades24 === 0
    ? `No trades ${ inPool }`
    : `Only ${ plural(trades24, 'trade') } ${ inPool }`
}

/**
 * One plain sentence on what the energy number means for this pet. Takes the signals. An asleep
 * coin says how little traded. Next to a usual day that is not about the same, it says how the
 * score counts ("Energy is 50 on a usual day and goes up 20 each time trading doubles."). At 10
 * or 90 it adds that the score stops there.
 */
export const energyTextFor = (signals) => {
  if (isAsleep(signals)) return asleepText(signals)

  if (signals.usualDay) return usualDayText(signals.usualDay)

  return withClamp(turnoverText(signals.turnover), energyFor(signals))
}

export const fewTrades = (signals) => {
  return signals.trades24 !== null && signals.trades24 < ASLEEP.tradesBelow
}

export const lowVolume = (signals) => {
  return signals.volume24 !== null && signals.volume24 < ASLEEP.volumeBelow
}

// The trade count comes from the main pool only, while the volume covers every pool, so a busy
// token can show a handful of trades in an idle main pool. The count decides only without volume.
export const isAsleep = (signals) => {
  return signals.volume24 === null
    ? fewTrades(signals)
    : lowVolume(signals)
}
