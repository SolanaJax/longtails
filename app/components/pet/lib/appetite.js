// Feeding: how hungry the pet is, what a feed looks like, and where the bowl and the gift stand.

export const APPETITES = ['hungry', 'peckish', 'full', 'sick', 'none']

// The eating animation, in seconds: each piece of food flies in, the pet chomps, then a happy
// beat with sparkles and a little hop.
const BITE_GAP = 0.38
const BITE_SECONDS = 0.5
const CHEW_START = 0.42
const CHOMP_SECONDS = 0.26
const YUM_SECONDS = 0.85

const timelineOf = ({ pieces, chews }) => {
  const chomps = chews * 2
  const yumAt = CHEW_START + chomps * CHOMP_SECONDS + 0.05

  return {
    bites: Array.from({ length: pieces }, (_, index) => index * BITE_GAP),
    biteSeconds: BITE_SECONDS,
    chewStart: CHEW_START,
    chompSeconds: CHOMP_SECONDS,
    chomps,
    yumAt,
    yumSeconds: YUM_SECONDS,
    seconds: yumAt + YUM_SECONDS
  }
}

// A feed is $1, $5 or $20. A bigger meal brings more and bigger food, more crumbs, more chewing
// and a longer happy beat. `timeline.seconds` is how long the eating animation runs. A treat is
// free: one small bite of a star biscuit instead of the pet's own food.
const SIZES = {
  crumb: { usd: 1, pieces: 1, chews: 1, scale: 0.75, crumbs: 2 },
  snack: { usd: 5, pieces: 2, chews: 2, scale: 0.95, crumbs: 4 },
  meal: { usd: 20, pieces: 3, chews: 3, scale: 1.15, crumbs: 6 },
  treat: { usd: 0, pieces: 1, chews: 1, scale: 0.75, crumbs: 2 }
}

export const MEALS = Object.fromEntries(
  Object.entries(SIZES).map(([size, meal]) => [size, { ...meal, timeline: timelineOf(meal) }])
)

// The paid sizes. The treat is not one.
export const MEAL_SIZES = Object.keys(MEALS).filter((size) => MEALS[size].usd > 0)

/**
 * The meal size to draw for any feed amount: under $5 is a crumb, under $20 a snack, else a meal.
 * @param {number} usd
 */
export const mealSizeOf = (usd) => {
  if (!(usd >= MEALS.snack.usd)) return 'crumb'
  if (usd < MEALS.meal.usd) return 'snack'

  return 'meal'
}

// Ghosts and eggs do not eat, so they have no appetite, no meal and no bowl.
const eats = (stage) => stage !== 'ghost' && stage !== 'egg'

/**
 * The appetite level to draw. Anything unknown or missing is 'none', and so is any ghost or egg.
 * @param {{ appetite?: { level?: string }, stage?: string }} state
 */
export const appetiteOf = (state) => {
  const level = state?.appetite?.level
  if (!eats(state?.stage)) return 'none'

  return APPETITES.includes(level)
    ? level
    : 'none'
}

/**
 * The meal being eaten, or null. A meal needs a known size and a key that changes on every feed.
 * @param {{ size?: string, key?: number|string }|null} meal
 * @param {string} stage
 */
export const mealOf = (meal, stage) => {
  if (!meal || !MEALS[meal.size] || !eats(stage)) return null

  return { size: meal.size, key: meal.key ?? 0, ...MEALS[meal.size] }
}

// Where things stand on the floor. The suitcase always takes the right; the bowl and the gift
// take the free sides, bowl first. Friends leave the slots those use.
const SIDES = {
  right: 168,
  left: 40
}

const FREE_ORDER = ['right', 'left']

/**
 * @param {Object} things
 * @param {boolean} things.suitcase
 * @param {boolean} things.bowl
 * @param {boolean} things.gift
 * @returns {{ bowl: { side: string, x: number }|null, gift: { side: string, x: number }|null,
 *   taken: number[] }}
 */
export const floorOf = ({ suitcase, bowl, gift }) => {
  const isFree = (side) => !(suitcase && side === 'right')
  const free = FREE_ORDER.filter(isFree)
  const wanted = [bowl && 'bowl', gift && 'gift'].filter(Boolean)
  const placed = Object.fromEntries(wanted.map((thing, index) => [thing, free[index] ?? null]))
  const slotOf = (side) => (side ? { side, x: SIDES[side] } : null)

  const slots = {
    bowl: slotOf(placed.bowl),
    gift: slotOf(placed.gift)
  }

  const taken = [slots.bowl, slots.gift].filter(Boolean).map((slot) => slot.x)

  return { ...slots, taken }
}
