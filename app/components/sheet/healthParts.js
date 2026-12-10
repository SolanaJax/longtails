// What the health score is made of, for the sheet's stats: every part that cost points, from
// state.healthParts. Pure, so it is easy to test.

// How many parts show before "Show all".
export const FEW_PARTS = 3

/**
 * The parts to explain the score with, or null when there is nothing to say: a ghost, a health
 * that is not known yet, or older data without healthParts.
 * @param {{ health?: number | null, healthParts?: Array<{ key: string, label: string,
 *   points: number, text: string }> }} state
 * @param {{ ghost: boolean, health: number | null }} facts
 */
export const healthPartsOf = (state, { ghost, health }) => {
  if (ghost || health === null) return null
  if (!Array.isArray(state.healthParts)) return null

  return state.healthParts
}

export const pointsText = (points) => (points < 0 ? `-${ Math.abs(points) }` : `${ points }`)

export const partsShown = (parts, open) => (open ? parts : parts.slice(0, FEW_PARTS))

export const toggleText = (parts, open) => (open ? 'Show fewer' : `Show all ${ parts.length }`)

// The id of a check-up row, so a part can jump to the row that explains it.
export const checkupRowId = (key) => `checkup-${ key }`
