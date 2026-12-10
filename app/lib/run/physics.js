// The walk's physics, pure. Distances are grid pixels (the pet's own pixel), y goes up, times
// are seconds of game time. The pet's energy speeds up the game clock instead of the pet, so
// every jump draws the same arc at any energy and one fairness test covers all of them.
//
// What the pet picks up: crumbs, which build the streak and nothing else, and four real treats
// on the level's hardest lines. A streak of 25 pays one more treat. Thorns hang in the air where
// a careless jump goes: touching one is a stumble, and costs a treat, one already picked up if
// there is one, or else the next. Running into a wall is only a bump: the pet stops for a moment
// and hops over, and nothing is knocked away.
//
// Jumps cost a pip. The pet has three, and gets one back for every REFILL seconds without a
// press, so a jump is a choice: mashing empties them and keeps them empty, and the next pit or
// thorn comes with no jump left. Springs and the hop up after a stumble are free.

export const PHYSICS = {
  STEP: 1 / 120,
  SPEED: 48,
  JUMP_SPEED: 124,

  // Holding the button while rising halves gravity. Every press counts as held for its first
  // MIN_HOLD, and letting go cuts the climb to RELEASE_SPEED, so any quick tap tops out at 15 and
  // a full hold at 32: a hold is clearly higher, not a little.
  GRAVITY_HOLD: 240,
  GRAVITY_RISE: 480,
  MIN_HOLD: 0.12,
  RELEASE_SPEED: 42,
  GRAVITY_FALL: 560,
  MAX_FALL: 320,

  // A step up this small is walked up without a jump.
  CLIMB: 4,

  // Airborne, a ledge this close above the feet still counts as reached. Never less than CLIMB,
  // so a step that is walked up never stops a hop.
  CORNER: 4,

  // Half the width of the feet, and the body the treats touch.
  FOOT: 3,
  BODY_HALF: 7,
  BODY_HEIGHT: 18,
  TREAT_RADIUS: 4,

  COYOTE: 0.1,
  BUFFER: 0.12,

  STUMBLE_STILL: 0.35,
  SLOW_FOR: 1,
  SLOW_SPEED: 0.4,

  // How far into a hole the pet falls before it counts as a stumble.
  HOLE_DROP: 8,

  // A stumble knocks away the crumbs this far behind and ahead, a thorn further ahead.
  LOSE_BEHIND: 20,
  LOSE_AHEAD: 40,
  THORN_LOSE_AHEAD: 64,

  // The rescue hop after a stumble clears whatever is this far ahead, plus some air.
  RESCUE_LOOK: 30,
  RESCUE_AIR: 10,

  // A spring throws the pet this high over the ground it lands on, and this much higher when
  // the jump is pressed on its pad.
  SPRING_AIR: 44,
  SUPER_AIR: 24,

  // Without a press a spring goes off this far onto its pad. A press this far before the pad
  // still counts as a press on it, once the pet has stood on the ground PAD_SETTLE: a jump made
  // the moment it lands (mashing) is a plain one.
  PAD_AUTO: 10,
  PAD_EARLY: 10,
  PAD_SETTLE: 0.06,

  // Falling with this much air under it, the pet floats down no faster than FLOAT_FALL. More
  // than a spring's high bounce, so only a real drop floats.
  FLOAT_ABOVE: 72,
  FLOAT_FALL: 150,

  // A thorn's half size.
  THORN_HALF_X: 4,
  THORN_HALF_Y: 3,

  // A thorn also knocks away the next real treat this far ahead.
  THORN_TREAT_REACH: 96,

  // A streak this long pays one bonus treat, once a walk.
  STREAK_BONUS: 25,

  // A treat this far behind the pet's middle can no longer be touched: it is missed.
  PASSED: 12,

  // Jump pips, and the seconds without a press that bring one back.
  JUMPS: 3,
  REFILL: 0.4
}

// HERE: waiting. GOT: picked up. LOST: knocked away by a stumble. MISSED: went by. OFF: on the
// line of a fork that was not taken.
export const TREAT = {
  HERE: 0,
  GOT: 1,
  LOST: 2,
  MISSED: 3,
  OFF: 4
}

export const THORN = {
  HERE: 0,
  HIT: 1
}

const isRealTreat = (treat) => treat.kind === 'treat'

const {
  STEP,
  SPEED,
  JUMP_SPEED,
  GRAVITY_HOLD,
  GRAVITY_RISE,
  MIN_HOLD,
  RELEASE_SPEED,
  GRAVITY_FALL,
  MAX_FALL,
  CLIMB,
  CORNER,
  FOOT,
  BODY_HALF,
  BODY_HEIGHT,
  TREAT_RADIUS,
  COYOTE,
  BUFFER,
  STUMBLE_STILL,
  SLOW_FOR,
  SLOW_SPEED,
  HOLE_DROP,
  LOSE_BEHIND,
  LOSE_AHEAD,
  THORN_LOSE_AHEAD,
  RESCUE_LOOK,
  RESCUE_AIR,
  SPRING_AIR,
  SUPER_AIR,
  PAD_AUTO,
  PAD_EARLY,
  PAD_SETTLE,
  FLOAT_ABOVE,
  FLOAT_FALL,
  THORN_HALF_X,
  THORN_HALF_Y,
  THORN_TREAT_REACH,
  STREAK_BONUS,
  PASSED,
  JUMPS,
  REFILL
} = PHYSICS

/**
 * The ground's top at x, or null over a hole. Before the start and past the end the first and
 * last heights go on.
 * @param {{ heights: (number|null)[] }} level
 * @param {number} x
 */
export const groundAt = (level, x) => {
  const last = level.heights.length - 1
  const cell = Math.min(last, Math.max(0, Math.floor(x)))

  return level.heights[cell]
}

/**
 * The highest ground under the feet, or null when the feet are over a hole.
 * @param {{ heights: (number|null)[] }} level
 * @param {number} x
 */
export const supportAt = (level, x) => {
  let best = null

  for (let cell = Math.floor(x - FOOT); cell <= Math.floor(x + FOOT); cell += 1) {
    const top = groundAt(level, cell)
    if (top !== null && (best === null || top > best)) best = top
  }

  return best
}

const highestAhead = (level, x) => {
  let best = -Infinity

  for (let cell = Math.floor(x); cell <= Math.floor(x + RESCUE_LOOK); cell += 1) {
    const top = groundAt(level, cell)
    if (top !== null && top > best) best = top
  }

  return best
}

const holeAt = (level, x) => {
  const isUnder = (hole) => x >= hole.x0 && x < hole.x1

  return level.holes.find(isUnder) ?? null
}

// Which spring's pad is under x, or -1.
const springAt = (level, x) => {
  const isOn = (spring) => x >= spring.x0 && x < spring.x1

  return (level.springs ?? []).findIndex(isOn)
}

/**
 * The pet at the start of a level.
 * @param {Object} level From levelOf
 */
export const startOf = (level) => ({
  x: level.start,
  y: supportAt(level, level.start),
  vy: 0,
  grounded: true,
  airTime: 0,
  jumpTime: 0,
  groundTime: PAD_SETTLE,
  buffer: Infinity,
  rising: false,
  jumped: false,
  recovering: false,
  still: 0,
  stillInHole: false,
  slow: 0,
  time: 0,
  done: false,
  floating: false,
  thrown: false,
  treats: level.treats.map(() => TREAT.HERE),
  thorns: (level.thorns ?? []).map(() => THORN.HERE),
  next: 0,
  passed: 0,
  forks: {},
  collected: 0,
  crumbs: 0,
  realTreats: 0,
  bonus: 0,
  lost: 0,
  stumbles: 0,
  bumps: 0,
  thornHits: 0,
  streak: 0,
  bestStreak: 0,
  jumps: JUMPS,
  rested: 0,
  empty: 0
})

/**
 * The treats a walk has earned so far: the real ones picked up and the streak bonus.
 * @param {{ realTreats: number, bonus: number }} state
 */
export const treatsOf = (state) => state.realTreats + state.bonus

// How fast the pet runs right now: after a stumble's rescue hop lands it starts at 0.4 and
// is back to 1 a second later.
const paceOf = (state) => {
  if (state.jumped || state.recovering) return 1
  if (state.slow <= 0) return 1

  return SLOW_SPEED + (1 - SLOW_SPEED) * (1 - state.slow / SLOW_FOR)
}

const touches = (state, treat) => {
  const across = Math.abs(treat.x - state.x) <= BODY_HALF + TREAT_RADIUS
  const below = treat.y >= state.y - TREAT_RADIUS
  const above = treat.y <= state.y + BODY_HEIGHT + TREAT_RADIUS

  return across && below && above
}

const hasFork = (treat) => treat.fork !== null && treat.fork !== undefined

// A fork is two lines of treats that cannot both be taken. The first treat touched picks its
// line, and the other line goes off.
const takeFork = (level, state, treat, events) => {
  if (!hasFork(treat) || state.forks[treat.fork]) return state

  const fork = level.forks[treat.fork]
  const other = treat.line === 'high' ? fork.low : fork.high
  const off = other.filter((index) => state.treats[index] === TREAT.HERE)
  const treats = [...state.treats]

  off.forEach((index) => {
    treats[index] = TREAT.OFF
  })

  events.push({ type: 'fork', fork: treat.fork, line: treat.line, off })

  return { ...state, treats, forks: { ...state.forks, [treat.fork]: treat.line } }
}

const takeTreat = (level, state, index) => {
  const treats = [...state.treats]
  const streak = state.streak + 1
  const real = isRealTreat(level.treats[index])

  treats[index] = TREAT.GOT

  return {
    ...state,
    treats,
    collected: state.collected + 1,
    crumbs: state.crumbs + (real ? 0 : 1),
    realTreats: state.realTreats + (real ? 1 : 0),
    streak,
    bestStreak: Math.max(state.bestStreak, streak)
  }
}

// The first time the streak reaches 25 it pays a treat.
const streakBonus = (state, events) => {
  if (state.bonus > 0 || state.streak < STREAK_BONUS) return state

  events.push({ type: 'bonus', streak: state.streak })

  return { ...state, bonus: 1 }
}

const pickUp = (level, state, events) => {
  let { next } = state
  let current = state

  while (next < level.treats.length && level.treats[next].x < state.x - PASSED) next += 1

  for (let index = next; index < level.treats.length; index += 1) {
    const treat = level.treats[index]
    if (treat.x > state.x + PASSED) break
    if (current.treats[index] !== TREAT.HERE || !touches(current, treat)) continue

    current = takeTreat(level, takeFork(level, current, treat, events), index)

    events.push({
      type: 'pickup',
      index,
      treat,
      real: isRealTreat(treat),
      step: current.streak - 1,
      streak: current.streak
    })

    current = streakBonus(current, events)
  }

  return { ...current, next }
}

// A treat that goes by ends the streak. On a fork whose line is not picked yet it does not,
// unless it is the fork's last treat: then neither line was taken.
const breaksStreak = (level, state, index) => {
  const treat = level.treats[index]
  if (!hasFork(treat)) return true

  const picked = state.forks[treat.fork]
  if (picked) return picked === treat.line

  return level.forks[treat.fork].last === index
}

const missOf = (level, state, index, events) => {
  if (state.treats[index] !== TREAT.HERE) return state

  const treats = [...state.treats]
  const breaks = breaksStreak(level, state, index)

  treats[index] = TREAT.MISSED
  if (breaks) events.push({ type: 'miss', index, streak: state.streak })

  return { ...state, treats, streak: breaks ? 0 : state.streak }
}

const passBy = (level, state, events) => {
  let { passed } = state
  let current = state

  while (passed < level.treats.length && level.treats[passed].x < state.x - PASSED) {
    current = missOf(level, current, passed, events)
    passed += 1
  }

  return passed === state.passed ? state : { ...current, passed }
}

const isNear = (x, ahead) => (treat) => treat.x >= x - LOSE_BEHIND && treat.x <= x + ahead

// The next real treat still waiting within reach ahead of x, or -1.
const nextRealTreat = (level, state) => level.treats.findIndex((treat, index) => {
  const ahead = treat.x - state.x
  const waiting = state.treats[index] === TREAT.HERE

  return waiting && isRealTreat(treat) && ahead > 0 && ahead <= THORN_TREAT_REACH
})

// The pet stops where it is, for STUMBLE_STILL, then hops on (rescue).
const stopped = (state, inHole) => ({
  ...state,
  stumbles: state.stumbles + 1,
  vy: inHole ? 0 : Math.min(state.vy, 0),
  rising: false,
  jumped: false,
  thrown: false,
  still: STUMBLE_STILL,
  stillInHole: inHole
})

// A stumble knocks away what is waiting near it. A thorn also costs one real treat: one already
// picked up if there is one, or else the next one waiting.
const stumble = (level, state, events, inHole, thorn = null) => {
  const near = isNear(state.x, thorn === null ? LOSE_AHEAD : THORN_LOSE_AHEAD)
  const dropped = thorn !== null && state.realTreats > 0
  const guarded = thorn === null || dropped ? -1 : nextRealTreat(level, state)
  const realTreats = dropped ? state.realTreats - 1 : state.realTreats
  const lost = []

  const treats = state.treats.map((status, index) => {
    const knocked = status === TREAT.HERE && (near(level.treats[index]) || index === guarded)
    if (knocked) lost.push(index)

    return knocked ? TREAT.LOST : status
  })

  events.push({ type: 'stumble', lost, dropped, inHole, thorn, bump: false, streak: state.streak })

  return {
    ...stopped(state, inHole),
    treats,
    realTreats,
    lost: state.lost + lost.length,
    streak: 0
  }
}

// A wall only stops the pet: it costs the time to hop over, and keeps the treats and the streak.
// It still counts as a stumble for the level's own checks: the plan never bumps.
const bump = (state, events) => {
  events.push({ type: 'stumble', lost: [], inHole: false, thorn: null, bump: true })

  return { ...stopped(state, false), bumps: state.bumps + 1 }
}

// After the stumble the pet hops up and over whatever stopped it, so a run never gets stuck.
const rescue = (level, state) => {
  const target = highestAhead(level, state.x)
  const rise = Math.max(0, target - state.y) + RESCUE_AIR

  return {
    ...state,
    vy: Math.sqrt(2 * GRAVITY_RISE * rise),
    grounded: false,
    recovering: true,
    stillInHole: false,
    airTime: COYOTE
  }
}

// A spring throws the pet up and over the rise behind it. Holding does not change the throw.
// A jump pressed on the pad bounces it higher: that is the only way to the treat at the top.
const launch = (level, state, index, events, high = false) => {
  const spring = level.springs[index]
  const rise = Math.max(0, spring.top + SPRING_AIR + (high ? SUPER_AIR : 0) - state.y)

  events.push({ type: 'spring', index, high })

  return {
    ...state,
    vy: Math.sqrt(2 * GRAVITY_RISE * rise),
    grounded: false,
    rising: false,
    jumped: true,
    thrown: true,
    recovering: false,
    buffer: Infinity,
    airTime: COYOTE + STEP
  }
}

// Past the "now" flag the walk is over: no more jumps, so it always lands and ends.
const canJump = (level, state) => {
  const onGround = state.grounded || state.airTime <= COYOTE
  const over = state.x >= level.chartEnd

  const ready = !over && !state.recovering && state.still <= 0 && onGround

  return ready && state.jumps > 0 && state.buffer <= BUFFER
}

// A jump on a spring's pad, or just before it, from standing, is the high bounce; anywhere else
// a plain jump.
const takeOff = (level, state, events) => {
  const onPad = springAt(level, state.x)
  const nearPad = onPad >= 0 ? onPad : springAt(level, state.x + PAD_EARLY)
  const standing = state.grounded && state.groundTime >= PAD_SETTLE
  const spring = standing ? nearPad : -1
  const paid = { ...state, jumps: state.jumps - 1 }

  return spring >= 0 ? launch(level, paid, spring, events, true) : jump(paid, events)
}

const jump = (state, events) => {
  events.push({ type: 'jump' })

  return {
    ...state,
    vy: JUMP_SPEED,
    grounded: false,
    rising: true,
    jumped: true,
    buffer: Infinity,
    airTime: COYOTE + STEP,
    jumpTime: 0
  }
}

const blockedAt = (level, state, x) => {
  const top = groundAt(level, x + FOOT)
  if (top === null) return false

  const reach = state.grounded ? CLIMB : CORNER

  return top > state.y + reach
}

// Running into the rise behind a spring sets it off too, so jumping early never costs a stumble.
const moveAcross = (level, state, events) => {
  const x = state.x + SPEED * paceOf(state) * STEP
  if (!blockedAt(level, state, x)) return { ...state, x }

  // Thrown already, the pet rises up the rise until it clears it.
  const spring = springAt(level, state.x)
  if (spring >= 0 && state.thrown) return state
  if (spring >= 0) return launch(level, state, spring, events)
  if (state.recovering) return state

  return bump(state, events)
}

// Walking onto a pad without a press, the spring goes off part way along it.
const bounce = (level, state, events) => {
  if (!state.grounded) return state

  const index = springAt(level, state.x)
  if (index < 0) return state

  const goesOff = state.x >= level.springs[index].x0 + PAD_AUTO

  return goesOff ? launch(level, state, index, events) : state
}

const walk = (level, state) => {
  const support = supportAt(level, state.x)
  const fell = support === null || support < state.y - CLIMB

  if (fell) return { ...state, grounded: false, airTime: 0, vy: 0, rising: false }

  return { ...state, y: support, groundTime: state.groundTime + STEP }
}

// Still climbing on a press: held, or in the press's first moment.
const isHolding = (state, held) => {
  return state.rising && state.vy > 0 && (held || state.jumpTime < MIN_HOLD)
}

const gravityOf = (state, holding) => {
  if (state.vy <= 0) return GRAVITY_FALL
  if (holding) return GRAVITY_HOLD

  return GRAVITY_RISE
}

// Letting go on the way up cuts the climb short.
const speedUpOf = (state, holding) => {
  const letGo = state.rising && !holding && state.vy > RELEASE_SPEED

  return letGo ? RELEASE_SPEED : state.vy
}

// A long way down (and not into a hole) the pet floats, all the way to the ground, so a big
// fall is a ride, not a blink.
const isFloating = (state, support) => {
  if (state.floating) return true

  return state.vy < 0 && support !== null && state.y - support > FLOAT_ABOVE
}

const fly = (level, state, held, events) => {
  const holding = isHolding(state, held)
  const support = supportAt(level, state.x)
  const floating = isFloating(state, support)
  const slowest = floating ? FLOAT_FALL : MAX_FALL
  const vy = Math.max(-slowest, speedUpOf(state, holding) - gravityOf(state, holding) * STEP)
  const y = state.y + vy * STEP

  const air = {
    ...state,
    rising: holding,
    vy,
    y,
    floating,
    airTime: state.airTime + STEP,
    jumpTime: state.jumpTime + STEP
  }

  if (support === null) return air

  const landing = vy <= 0 && y <= support && state.y >= support - CORNER
  if (landing) {
    events.push({ type: 'land', speed: -vy })

    return {
      ...air,
      y: support,
      vy: 0,
      floating: false,
      thrown: false,
      grounded: true,
      rising: false,
      jumped: false,
      recovering: false,
      slow: state.recovering ? SLOW_FOR : state.slow,
      airTime: 0,
      groundTime: 0
    }
  }

  // Rising past a ledge corner pushes the pet up onto it instead of through it.
  const climbing = vy > 0 && y < support && state.y >= support - CORNER

  return climbing ? { ...air, y: support } : air
}

const fallIntoHole = (level, state, events) => {
  if (state.grounded) return state

  const hole = holeAt(level, state.x)
  if (!hole || state.y >= hole.top - HOLE_DROP) return state

  // A rescue hop that falls short gets another one, without another stumble.
  if (state.recovering) return state.y < hole.top - HOLE_DROP * 3 ? rescue(level, state) : state

  return stumble(level, { ...state, y: hole.top - HOLE_DROP }, events, true)
}

const standStill = (level, state, held, events) => {
  const still = state.still - STEP

  if (still <= 0) return rescue(level, { ...state, still: 0 })
  if (state.stillInHole || state.grounded) return { ...state, still }

  return { ...fly(level, state, held, events), still }
}

const touchesThorn = (state, thorn) => {
  const across = Math.abs(thorn.x - state.x) < BODY_HALF + THORN_HALF_X - 1
  const below = thorn.y - THORN_HALF_Y < state.y + BODY_HEIGHT - 1
  const above = thorn.y + THORN_HALF_Y > state.y + 1

  return across && below && above
}

// Touching a thorn is a stumble, and the thorn is gone. A rescue hop passes through.
const hitThorns = (level, state, events) => {
  if (state.recovering || state.still > 0) return state

  const index = (level.thorns ?? []).findIndex((thorn, at) => {
    return state.thorns[at] === THORN.HERE && touchesThorn(state, thorn)
  })

  if (index < 0) return state

  const thorns = [...state.thorns]

  thorns[index] = THORN.HIT
  events.push({ type: 'thorn', index })

  const hit = { ...state, thorns, thornHits: state.thornHits + 1 }

  return stumble(level, hit, events, false, index)
}

// The walk ends on the ground past the finish, never in the middle of a jump.
const finish = (level, state, events) => {
  if (state.x < level.finish || !state.grounded) return state

  events.push({ type: 'end' })

  return { ...state, done: true }
}

// A press restarts the rest. A press with no pip left jumps nothing ("empty") and is not kept
// for later, so the pet never jumps on its own when a pip comes back.
const pressOf = (state, input, events) => {
  if (!input.pressed) return restOf(state, events)
  if (state.jumps > 0) return { ...state, rested: 0, buffer: 0 }

  events.push({ type: 'empty' })

  return { ...state, rested: 0, buffer: state.buffer + STEP, empty: state.empty + 1 }
}

// No press: the rest goes on, and a pip comes back for every REFILL seconds of it.
const restOf = (state, events) => {
  const waited = { ...state, buffer: state.buffer + STEP }
  if (state.jumps >= JUMPS) return { ...waited, rested: 0 }

  const rested = state.rested + STEP
  if (rested < REFILL) return { ...waited, rested }

  events.push({ type: 'refill', jumps: state.jumps + 1 })

  return { ...waited, jumps: state.jumps + 1, rested: 0 }
}

/**
 * One fixed step of the walk.
 * @param {Object} level From levelOf
 * @param {Object} state From startOf or a previous step
 * @param {{ pressed: boolean, held: boolean }} input `pressed` is a new press since the last step
 * @param {{ collect?: boolean }} [options] `collect: false` walks past every treat (the stroll)
 * @returns {{ state: Object, events: Object[] }} events: jump, land, spring, pickup, bonus, fork,
 *   miss, thorn, stumble, empty (a press with no jump left), refill, end
 */
export const stepRun = (level, state, input, { collect = true } = {}) => {
  const events = []
  if (state.done) return { state, events }

  let next = pressOf({
    ...state,
    time: state.time + STEP,
    slow: Math.max(0, state.slow - STEP)
  }, input, events)

  if (next.still > 0) {
    return { state: standStill(level, next, input.held, events), events }
  }

  if (canJump(level, next)) next = takeOff(level, next, events)

  next = moveAcross(level, next, events)
  if (next.still > 0) return { state: next, events }

  next = next.grounded
    ? walk(level, next)
    : fly(level, next, input.held, events)

  next = bounce(level, fallIntoHole(level, next, events), events)
  next = hitThorns(level, next, events)
  if (next.still > 0) return { state: next, events }

  // The hop that gets the pet up after a stumble picks nothing up, or stumbling would pay.
  if (collect && !next.recovering) next = pickUp(level, next, events)

  next = passBy(level, next, events)

  return { state: finish(level, next, events), events }
}

/**
 * The game clock's speed from the pet's energy: 0.8 times normal at 0, 1.3 at 100, 1.05 when
 * it is not known.
 * @param {number} energy 0 to 100
 */
export const paceOfEnergy = (energy) => {
  const value = Number.isFinite(energy) ? Math.min(100, Math.max(0, energy)) : 50

  return 0.8 + value / 100 * 0.5
}
