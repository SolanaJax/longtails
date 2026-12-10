import { DAY } from '@/app/lib/format'
import { STAGE } from '@/app/lib/pet/engine/names'
import { numberOrNull } from '@/app/lib/pet/engine/signals'
import { STAGE_DAYS } from '@/app/lib/pet/engine/thresholds'

// A pet is only an egg when we know it was bought less than a day ago. Without a purchase date
// (still loading, or the lookup found none) its age is unknown, so it shows as an adult, the
// stage where its mood is easiest to read. The first time this device saw it only proves the
// wallet held it at least that long, so it can make the pet older (an elder), never younger.
export const UNKNOWN_AGE_STAGE = STAGE.ADULT

const LIFE_ORDER = STAGE_DAYS.map((row) => row.stage)

const stageForAge = (heldSince, now) => {
  const days = (now - heldSince) / DAY

  return STAGE_DAYS.find((row) => days < row.below).stage
}

const olderOf = (a, b) => (LIFE_ORDER.indexOf(a) >= LIFE_ORDER.indexOf(b) ? a : b)

export const stageOf = ({ holding, firstSeenAt, now }) => {
  const acquiredAt = numberOrNull(holding?.acquiredAt)
  if (acquiredAt !== null) return stageForAge(acquiredAt, now)

  const seenSince = numberOrNull(firstSeenAt)
  if (seenSince === null) return UNKNOWN_AGE_STAGE

  return olderOf(UNKNOWN_AGE_STAGE, stageForAge(seenSince, now))
}
