import { PHYSICS, startOf, stepRun } from '@/app/lib/run/physics'

// A plan is the list of jumps one good walk makes: where each press starts and whether it is
// held to the top. The level is built by walking its own plan, so every treat sits on a path a
// player can really take, and the perfect bot walks the same plan to prove it.

const LET_GO = { pressed: false, held: false }

// A press that could not happen this far past its place (the pet was in the air) is let go.
const STALE = 8

/**
 * A player that follows a plan. A press waits until the pet is on the ground (or just off a
 * ledge), so a jump is never thrown away in the air, and a press still waiting well past its
 * place is dropped.
 * @param {{ x: number, hold: boolean }[]} plan Sorted by x
 * @returns {(level: Object, state: Object) => { pressed: boolean, held: boolean }}
 */
export const planBot = (plan) => {
  let next = 0
  let holding = false

  return (level, state) => {
    while (plan[next] && state.x > plan[next].x + STALE) next += 1

    const action = plan[next]
    const canPress = state.grounded || (!state.jumped && state.airTime <= PHYSICS.COYOTE)

    if (action && state.x >= action.x && canPress) {
      next += 1
      holding = action.hold

      return { pressed: true, held: holding }
    }

    holding = holding && (state.grounded || state.vy > 0)

    return holding ? { pressed: false, held: true } : LET_GO
  }
}

// A walk that takes longer than this has got stuck.
const MAX_SECONDS = 120

/**
 * Plays a level to the end with a bot, all in one go, and keeps where the pet was at every
 * step when asked.
 * @param {Object} level From levelOf, or a level being built
 * @param {Function} bot
 * @param {{ collect?: boolean, path?: boolean, until?: number }} [options] Stop at this many
 *   seconds of simulation when only the opening matters. `path: true` keeps every step.
 * @returns {{ state: Object, events: Object[], path: Object[] }}
 */
export const walkLevel = (level, bot, options = {}) => {
  const { collect = true, path = false, until = MAX_SECONDS } = options
  let state = startOf(level)
  const events = []
  const steps = []
  const most = Math.ceil(Math.min(until, MAX_SECONDS) / PHYSICS.STEP)

  for (let step = 0; step < most && !state.done; step += 1) {
    const result = stepRun(level, state, bot(level, state), { collect })

    state = result.state
    result.events.forEach((event) => events.push({ ...event, x: state.x, time: state.time }))

    if (path) {
      const { x, y, grounded, vy, recovering } = state

      steps.push({ x, y, grounded, vy, recovering })
    }
  }

  return { state, events, path: steps }
}
