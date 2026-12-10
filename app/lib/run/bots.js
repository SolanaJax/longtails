import { randomOf } from '@/app/lib/run/charts'
import { LEVEL } from '@/app/lib/run/level'
import { PHYSICS, THORN, TREAT, groundAt, treatsOf } from '@/app/lib/run/physics'
import { planBot, walkLevel } from '@/app/lib/run/plan'

// Scripted players. The simple bot only sees what a person sees, the ground ahead, the pickups
// and the thorns, and jumps by one plain rule. The fairness tests play every level with it, and
// the "Just stroll" button walks with it without picking anything up. The perfect bot walks the
// level's own plan, to prove every pickup can be had in one walk. The human bot walks it like a
// person: late, uneven and missing a press now and then. The masher presses all the time, to
// prove that does not pay.

const { CLIMB, FOOT, BODY_HEIGHT } = PHYSICS
const { TAP_WALL, WALL_LEAD, HOLE_LEAD } = LEVEL

const LOOK_AHEAD = 40

// A treat this far above the feet is out of reach without a jump, and this close ahead is
// worth a hop.
const HIGH_TREAT = BODY_HEIGHT + 2
const TREAT_LEAD = 6

// A thorn this far behind or ahead of the middle, and this high over the feet, is in the way of
// a hop (it lands about 23 ahead).
const THORN_BEHIND = 10
const THORN_AHEAD = 34
const THORN_LOW = 12
const THORN_HIGH = 50

const NOTHING = { kind: null, distance: Infinity, rise: 0 }

const isOnPad = (level, x) => (level.springs ?? []).some((spring) => {
  return x >= spring.x0 && x < spring.x1
})

const thornInTheWay = (level, state) => (level.thorns ?? []).some((thorn, index) => {
  const ahead = thorn.x - state.x
  const above = thorn.y - state.y
  const near = ahead >= -THORN_BEHIND && ahead <= THORN_AHEAD
  const inReach = above >= THORN_LOW && above <= THORN_HIGH

  return state.thorns[index] === THORN.HERE && near && inReach
})

// The first wall, hole or spring ahead of the feet. A wall is a sudden step up, not a slope.
const obstacleAhead = (level, state) => {
  const front = state.x + FOOT
  let previous = groundAt(level, front)

  for (let distance = 0; distance <= LOOK_AHEAD; distance += 1) {
    const x = front + distance
    const top = groundAt(level, x)

    if (top === null) return { kind: 'hole', distance, rise: 0 }
    if (isOnPad(level, x)) return { kind: 'spring', distance, rise: 0 }

    const sudden = top - (previous ?? top) > CLIMB

    if (sudden && top > state.y + CLIMB) return { kind: 'wall', distance, rise: top - state.y }

    previous = top
  }

  return NOTHING
}

const highTreatAhead = (level, state) => {
  return level.treats.some((treat, index) => {
    const ahead = treat.x - state.x
    const waiting = state.treats[index] === TREAT.HERE

    return waiting && ahead >= 0 && ahead <= TREAT_LEAD && treat.y - state.y > HIGH_TREAT
  })
}

const isTallWall = (obstacle) => obstacle.kind === 'wall' && obstacle.rise > TAP_WALL

const RULES = [
  { isMatch: ({ onPad }) => onPad, press: true, hold: false },
  { isMatch: ({ obstacle }) => obstacle.kind === 'spring', press: false, hold: false },
  {
    isMatch: ({ obstacle }) => obstacle.kind === 'hole' && obstacle.distance <= HOLE_LEAD,
    press: true,
    hold: false
  },
  {
    isMatch: ({ obstacle }) => {
      const lead = isTallWall(obstacle) ? WALL_LEAD.high : WALL_LEAD.hop

      return obstacle.kind === 'wall' && obstacle.distance <= lead
    },
    press: true,
    hold: true
  },
  { isMatch: ({ chasing, treat, thorn }) => chasing && treat && !thorn, press: true, hold: false }
]

const PRESS = { pressed: true, held: true }
const LET_GO = { pressed: false, held: false }

/**
 * The simple rule: on the ground, jump when a hole is right ahead (a hop), a wall is close (held
 * high for a tall wall), or a pickup hangs out of reach just ahead (a hop) with no thorn in the
 * way. On a spring's pad, press for the high bounce. In the air, keep holding a high jump until
 * its top.
 * @param {{ chasing?: boolean }} [options] `chasing: false` ignores pickups and springs (the
 *   stroll)
 * @returns {(level: Object, state: Object) => { pressed: boolean, held: boolean }}
 */
export const simpleBot = ({ chasing = true } = {}) => {
  let holding = false

  return (level, state) => {
    if (!state.grounded) {
      holding = holding && state.vy > 0

      return { pressed: false, held: holding }
    }

    const obstacle = obstacleAhead(level, state)
    const treat = chasing && highTreatAhead(level, state)
    const thorn = thornInTheWay(level, state)
    const onPad = chasing && isOnPad(level, state.x)
    const rule = RULES.find((row) => row.isMatch({ obstacle, chasing, treat, thorn, onPad }))
    if (!rule?.press) return LET_GO

    holding = rule.hold && isTallWall(obstacle)

    return { ...PRESS, held: holding }
  }
}

/**
 * Never presses anything.
 */
export const idleBot = () => () => LET_GO

/**
 * Presses again the moment it can, all walk long, like someone mashing the button.
 * @param {{ held?: boolean }} [options] `held: true` keeps the button down between presses
 */
export const mashBot = ({ held = false } = {}) => {
  let up = true

  return () => {
    up = !up

    return { pressed: !up, held: held || !up }
  }
}

/**
 * Walks the level's own plan: every pickup, no stumble.
 * @param {Object} level From levelOf
 */
export const perfectBot = (level) => planBot(level.plan)

// A person's press comes this many seconds after the moment it was meant for, a tap is down
// this long and a hold this long. About 1 press in 10 never happens.
const REACTION = { least: 0.12, most: 0.25 }
const TAP_DOWN = { least: 0.06, most: 0.15 }
const HOLD_DOWN = { least: 0.2, most: 0.5 }
const MISSES = 0.1

const between = (random, { least, most }) => least + random() * (most - least)

/**
 * Plays like a person who knows where to jump: it presses where the level's plan does, but
 * every press comes 120 to 250 ms late, taps and holds last as long as a finger's do, and about
 * 1 press in 10 is missed.
 * @param {Object} level From levelOf
 * @param {{ seed?: number, pace?: number }} [options] `pace` is the game clock's speed: a late
 *   press in real time is later in game time on a fast clock
 */
export const humanBot = (level, { seed = 1, pace = 1.05 } = {}) => {
  const random = randomOf(seed)
  let next = 0
  let pending = null
  let downUntil = -1

  const schedule = (state) => {
    while (pending === null && next < level.plan.length && state.x >= level.plan[next].x) {
      const action = level.plan[next]

      next += 1

      const late = between(random, REACTION) * pace

      if (random() >= MISSES) pending = { action, at: state.time + late }
    }
  }

  return (_, state) => {
    schedule(state)

    if (pending && state.time >= pending.at) {
      const down = between(random, pending.action.hold ? HOLD_DOWN : TAP_DOWN)

      downUntil = state.time + down * pace
      pending = null

      return { pressed: true, held: true }
    }

    return { pressed: false, held: state.time < downUntil }
  }
}

// A first-timer's press lands this far from where it was meant, in seconds: a bit early to a bit
// late.
const FIRST_TIMING = { least: -0.2, most: 0.3 }

/**
 * Plays like a new player: it sees each jump coming and taps for it, never holds, presses from
 * 0.2 s early to 0.3 s late, and misses about 1 press in 10.
 * @param {Object} level From levelOf
 * @param {{ seed?: number }} [options]
 */
export const firstTimerBot = (level, { seed = 1 } = {}) => {
  const random = randomOf(seed)
  const isMade = () => random() >= MISSES

  const presses = level.plan.filter(isMade).map((action) => ({
    x: action.x + between(random, FIRST_TIMING) * PHYSICS.SPEED,
    down: between(random, TAP_DOWN)
  }))

  const byX = (a, b) => a.x - b.x
  const sorted = presses.sort(byX)
  let next = 0
  let downUntil = -1

  return (_, state) => {
    if (next >= sorted.length || state.x < sorted[next].x) {
      return { pressed: false, held: state.time < downUntil }
    }

    downUntil = state.time + sorted[next].down

    while (next < sorted.length && sorted[next].x <= state.x) next += 1

    return { pressed: true, held: true }
  }
}

// A short tap on a phone: the finger is down this long.
const SHORT_TAP = 0.05

/**
 * Taps where the level's plan jumps and never holds: every press is a short tap, down for
 * `down` seconds, held or not in the plan. What a new player who aims each jump does.
 * @param {Object} level From levelOf
 * @param {{ down?: number }} [options]
 */
export const tapBot = (level, { down = SHORT_TAP } = {}) => {
  let next = 0
  let downUntil = -1

  return (_, state) => {
    if (next >= level.plan.length || state.x < level.plan[next].x) {
      return { pressed: false, held: state.time < downUntil }
    }

    downUntil = state.time + down

    while (next < level.plan.length && level.plan[next].x <= state.x) next += 1

    return { pressed: true, held: true }
  }
}

/**
 * Plays a level to the end with a bot, all in one go.
 * @param {Object} level From levelOf
 * @param {Function} bot From simpleBot, idleBot or perfectBot
 * @param {{ collect?: boolean }} [options]
 * @returns {{ done: boolean, crumbs: number, total: number, treats: number, realTreats: number,
 *   realTotal: number, bonus: number, stumbles: number, bumps: number, thornHits: number,
 *   time: number, bestStreak: number, perfect: boolean, events: Object[] }} `treats` counts the
 *   bonus. `stumbles` counts the bumps at walls too
 */
export const playLevel = (level, bot, options = {}) => {
  const { state, events } = walkLevel(level, bot, options)
  const allCrumbs = state.crumbs === level.total
  const allTreats = state.realTreats === level.realTotal

  return {
    done: state.done,
    crumbs: state.crumbs,
    total: level.total,
    treats: treatsOf(state),
    realTreats: state.realTreats,
    realTotal: level.realTotal,
    bonus: state.bonus,
    stumbles: state.stumbles,
    bumps: state.bumps,
    thornHits: state.thornHits,
    time: state.time,
    bestStreak: state.bestStreak,
    perfect: allCrumbs && allTreats,
    events
  }
}
