import { DEMO_CARDS, dayClosesOf } from '@/app/lib/demo'
import { usualMoveOf } from '@/app/lib/game/rules'

// A sample pet's usual 24 hour move, read from the sample's own past days, so its guess band
// fits it from the first day. A real wallet's pets learn theirs from the visits (rules.js
// usualMoveFor). Pure, and kept per pet and day, since the hook asks on every price tick.

// The usual move looks back this many days.
export const SAMPLE_USUAL_DAYS = 14

const keyOf = (mint) => {
  return Object.values(DEMO_CARDS).find((card) => card.state.address === mint)?.sample.key ?? null
}

const usualMoves = new Map()

/**
 * The usual move of a sample pet on a sample day, in whole percent, from its day closes over the
 * 14 days up to that day. Null for a pet that is not a sample pet.
 * @param {string} mint
 * @param {number} day The sample day, 1 or more
 */
export const sampleUsualMoveOf = (mint, day) => {
  const id = `${ mint }|${ day }`
  if (usualMoves.has(id)) return usualMoves.get(id)

  const key = keyOf(mint)
  const closes = key ? dayClosesOf({ sample: { key, day } }, SAMPLE_USUAL_DAYS) : []
  const usual = key ? usualMoveOf(closes) : null

  usualMoves.set(id, usual)

  return usual
}
