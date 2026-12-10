import {
  APPETITES,
  CONDITIONS,
  MOODS,
  NEEDS,
  STAGES,
  VERDICTS
} from '@/app/lib/pet/contract'

// Named handles for the contract's strings, so the engine never types them again.
// The contract lists are ordered (life order, best to worst), names.test.js pins that order.

const [EGG, BABY, KID, ADULT, ELDER, GHOST] = STAGES

export const STAGE = { EGG, BABY, KID, ADULT, ELDER, GHOST }

const [ECSTATIC, HAPPY, CALM, WORRIED, SAD, DEVASTATED] = MOODS

export const MOOD = { ECSTATIC, HAPPY, CALM, WORRIED, SAD, DEVASTATED }

const [ASLEEP, THIN, PACKING, NERVOUS, NEWS, CROWD, LEASH, STUCK] = Object.keys(CONDITIONS)

export const CONDITION = { ASLEEP, THIN, PACKING, NERVOUS, NEWS, CROWD, LEASH, STUCK }

const [GOOD, WATCH, BAD, UNKNOWN, INFO] = VERDICTS

export const VERDICT = { GOOD, WATCH, BAD, UNKNOWN, INFO }

const [GREET, COMFORT, CELEBRATE, CHECKUP, READ, REST, FAREWELL, FEED, MEAL, SKIP, GIFT] = NEEDS

export const NEED = {
  GREET,
  COMFORT,
  CELEBRATE,
  CHECKUP,
  READ,
  REST,
  FAREWELL,
  FEED,
  MEAL,
  SKIP,
  GIFT
}

const [HUNGRY, PECKISH, FULL, SICK, NONE] = APPETITES

export const APPETITE = { HUNGRY, PECKISH, FULL, SICK, NONE }
