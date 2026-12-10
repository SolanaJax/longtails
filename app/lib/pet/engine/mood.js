import { isAsleep } from '@/app/lib/pet/engine/energy'
import { CONDITION, MOOD } from '@/app/lib/pet/engine/names'
import { clean } from '@/app/lib/pet/engine/signals'
import {
  MOOD_LIMITS,
  STABLECOIN_LIMITS
} from '@/app/lib/pet/engine/thresholds'
import { MOOD_WORDS } from '@/app/lib/words'

// Exactly +8% is happy and exactly -8% is worried: reaching a limit crosses into the next band.
const MOOD_ROWS = [
  { mood: MOOD.ECSTATIC, isMatch: (change) => change >= MOOD_LIMITS.ecstatic },
  { mood: MOOD.HAPPY, isMatch: (change) => change >= MOOD_LIMITS.happy },
  { mood: MOOD.CALM, isMatch: (change) => change > MOOD_LIMITS.worried },
  { mood: MOOD.WORRIED, isMatch: (change) => change > MOOD_LIMITS.sad },
  { mood: MOOD.SAD, isMatch: (change) => change > MOOD_LIMITS.devastated },
  { mood: MOOD.DEVASTATED, isMatch: () => true }
]

const STABLECOIN_ROWS = [
  { mood: MOOD.DEVASTATED, isMatch: (offPercent) => offPercent > STABLECOIN_LIMITS.devastated },
  { mood: MOOD.WORRIED, isMatch: (offPercent) => offPercent > STABLECOIN_LIMITS.worried },
  { mood: MOOD.CALM, isMatch: () => true }
]

const NEUTRAL = { mood: MOOD.CALM, baseMood: MOOD.CALM, nudged: false }

export const moodForChange = (scaledChange) => {
  return MOOD_ROWS.find((row) => row.isMatch(scaledChange)).mood
}

export const pegOffPercent = (priceUsd) => clean(Math.abs(priceUsd - 1) * 100)

// How far off $1 the price has stayed: the smallest gap across the last few readings, or 0
// while there are too few readings, or they span too short a time, to tell.
export const steadyPegOffOf = (signals) => {
  const { priceUsd, savedPrices = [], now } = signals
  if (priceUsd === null) return null

  const earlier = savedPrices.slice(0, STABLECOIN_LIMITS.readings - 1)
  const enough = earlier.length === STABLECOIN_LIMITS.readings - 1
  const longEnough = enough && now - earlier.at(-1).t >= STABLECOIN_LIMITS.spanMs
  if (!longEnough) return 0

  const prices = [priceUsd, ...earlier.map((point) => point.priceUsd)]

  return Math.min(...prices.map(pegOffPercent))
}

const stablecoinMood = (signals) => {
  const offPercent = steadyPegOffOf(signals)
  if (offPercent === null) return NEUTRAL

  const mood = STABLECOIN_ROWS.find((row) => row.isMatch(offPercent)).mood

  return { mood, baseMood: mood, nudged: false }
}

// The face is the last 24 hours only, so it never disagrees with the 24 hour move shown next to
// it. A big last hour shows as the nervous condition instead. `nudged` stays in the shape and is
// always false.
export const moodOf = (signals) => {
  if (signals.isStablecoin) return stablecoinMood(signals)
  if (signals.scaled24 === null) return NEUTRAL

  const mood = moodForChange(signals.scaled24)

  return { mood, baseMood: mood, nudged: false }
}

const vitalValueOf = (state, key) => {
  const vital = (state.vitals ?? []).find((row) => row.key === key)

  return vital?.value ?? null
}

// The same rule as the asleep condition, read from the trading rows. A pet whose check-up waits
// is drawn without its conditions, and its trading rows still say it is asleep.
const isAsleepByVitals = (state) => {
  return isAsleep({
    volume24: vitalValueOf(state, 'volume'),
    trades24: vitalValueOf(state, 'trades')
  })
}

const isAsleepState = (state) => {
  return (state.conditions ?? []).includes(CONDITION.ASLEEP) || isAsleepByVitals(state)
}

/**
 * The word on a pet's mood chip: its mood word ("Calm", "Pumping"), but "Asleep" for an asleep
 * pet whose mood is calm. Its price only sits still because nobody trades it, so "Calm" would
 * say more than anyone knows. A big move still shows as its mood. Asleep is read from the
 * conditions or the trading rows, so a pet drawn without its conditions while its check-up waits
 * still says it. Null without a mood.
 * @param {Object} state A PetState
 */
export const moodLabelOf = (state) => {
  if (!state) return null
  if (state.mood === MOOD.CALM && isAsleepState(state)) return 'Asleep'

  return MOOD_WORDS[state.mood] ?? null
}
