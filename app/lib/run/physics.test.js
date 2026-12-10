import { describe, expect, it } from 'vitest'
import { LEVEL, levelOf } from '@/app/lib/run/level'
import {
  PHYSICS,
  THORN,
  TREAT,
  paceOfEnergy,
  startOf,
  stepRun,
  treatsOf
} from '@/app/lib/run/physics'

const { STEP } = PHYSICS
const HOUR = 60 * 60 * 1000

// A level drawn by hand: one height per 28 grid pixels, null for a hole.
const levelFrom = (tops, treats = []) => {
  const heights = tops.flatMap((top) => Array.from({ length: 28 }, () => top))

  const holes = tops.flatMap((top, index) => {
    return top === null ? [{ x0: index * 28, x1: (index + 1) * 28, top: tops[index - 1] }] : []
  })

  return { heights, holes, treats, start: 10, finish: heights.length - 10 }
}

const NONE = { pressed: false, held: false }
const PRESS = { pressed: true, held: true }
const HOLD = { pressed: false, held: true }

const stepsOf = (seconds) => Math.round(seconds / STEP)

const typesOf = (events) => events.map((event) => event.type)

// Runs `count` steps, `first` on the first one and `rest` after, and gives back the last state
// and every event.
const run = (level, state, count, first = NONE, rest = NONE) => {
  let current = state
  const events = []

  for (let step = 0; step < count; step += 1) {
    const result = stepRun(level, current, step === 0 ? first : rest)

    current = result.state
    events.push(...result.events)
  }

  return { state: current, events }
}

const runUntil = (level, state, isDone) => {
  let current = state
  let steps = 0

  while (!isDone(current) && steps < stepsOf(60)) {
    current = stepRun(level, current, NONE).state
    steps += 1
  }

  return { state: current, steps }
}

// How high a jump goes when the button is held this many seconds: 0 is a one step tap.
const heightHeldFor = (seconds) => {
  const level = levelFrom([0, 0, 0, 0, 0])
  const heldSteps = stepsOf(seconds)
  let state = startOf(level)
  let top = 0

  for (let step = 0; step < stepsOf(1.5); step += 1) {
    const input = step === 0 ? PRESS : step < heldSteps ? HOLD : NONE

    state = stepRun(level, state, input).state
    top = Math.max(top, state.y)
  }

  return top
}

const jumpHeight = (input) => heightHeldFor(input === 'hold' ? 1.5 : 0)

describe('jumping', () => {
  it('answers a press on the very next step', () => {
    const level = levelFrom([0, 0, 0])
    const { state, events } = run(level, startOf(level), 1, PRESS)

    expect(typesOf(events)).toContain('jump')
    expect(state.grounded).toBe(false)
  })

  it('hops about 15 on a tap and jumps about 32 when held', () => {
    expect(jumpHeight('tap')).toBeGreaterThan(14)
    expect(jumpHeight('tap')).toBeLessThan(16)
    expect(jumpHeight('hold')).toBeGreaterThan(31)
    expect(jumpHeight('hold')).toBeLessThan(33)
  })

  // A person's tap is down for about a tenth of a second: that must still be the low hop, or a
  // hold looks like hardly more.
  it('makes a quick finger tap the same hop as a one step tap', () => {
    expect(heightHeldFor(0.1)).toBeCloseTo(jumpHeight('tap'), 0)
    expect(heightHeldFor(0.25)).toBeGreaterThan(jumpHeight('tap') + 8)
    expect(heightHeldFor(0.4)).toBeGreaterThan(29)
  })

  const pressBeforeLanding = (seconds) => {
    const level = levelFrom([0, 0, 0, 0, 0, 0])
    const inAir = run(level, startOf(level), 1, PRESS).state
    const { steps } = runUntil(level, inAir, (state) => state.grounded)
    const pressAt = steps - stepsOf(seconds)
    let state = inAir
    let jumps = 0

    for (let step = 0; step < steps + stepsOf(0.1); step += 1) {
      const result = stepRun(level, state, step === pressAt ? PRESS : NONE)

      state = result.state
      jumps += typesOf(result.events).filter((type) => type === 'jump').length
    }

    return jumps
  }

  it('keeps a press made up to 120 ms before landing', () => {
    expect(pressBeforeLanding(0.1)).toBe(1)
    expect(pressBeforeLanding(0.03)).toBe(1)
  })

  it('drops a press made long before landing', () => {
    expect(pressBeforeLanding(0.2)).toBe(0)
  })

  it('still jumps up to 100 ms after running off a ledge', () => {
    const level = levelFrom([40, 40, 0, 0, 0, 0])
    const offTheEdge = runUntil(level, startOf(level), (state) => !state.grounded).state
    const late = run(level, offTheEdge, stepsOf(0.08)).state
    const tooLate = run(level, offTheEdge, stepsOf(0.13)).state

    expect(late.grounded).toBe(false)
    expect(typesOf(run(level, late, 1, PRESS).events)).toContain('jump')
    expect(typesOf(run(level, tooLate, 1, PRESS).events)).not.toContain('jump')
  })

  it('walks up a small step and stops at a tall one', () => {
    const level = levelFrom([0, 4, 4, 20, 20])
    const { state, events } = run(level, startOf(level), stepsOf(1.8))

    expect(typesOf(events)).toContain('stumble')
    expect(state.stumbles).toBe(1)
  })

  it('clears a tall step with a held jump', () => {
    const level = levelFrom([0, 0, 20, 20, 20])
    const start = { ...startOf(level), x: 56 - PHYSICS.FOOT - 18 }
    const { state } = run(level, start, stepsOf(1.2), PRESS, HOLD)

    expect(state.stumbles).toBe(0)
    expect(state.y).toBe(20)
  })
})

describe('stumbles', () => {
  const treatsNear = (x) => [-30, -10, 0, 10, 30, 60].map((dx, id) => ({
    id,
    x: x + dx,
    y: 60,
    golden: false
  }))

  // A wall is only a bump: it costs the time to hop over, never a treat.
  it('stops at a wall without costing a treat, then hops over and carries on', () => {
    const level = levelFrom([0, 0, 20, 20, 20, 20], treatsNear(56))
    const { state, events } = run(level, startOf(level), stepsOf(3))
    const bump = events.find((event) => event.type === 'stumble')
    const isLost = (status) => status === TREAT.LOST

    expect(bump.bump).toBe(true)
    expect(bump.lost).toEqual([])
    expect(state.bumps).toBe(1)
    expect(state.treats.some(isLost)).toBe(false)
    expect(state.x).toBeGreaterThan(80)
    expect(state.y).toBe(20)
  })

  it('climbs out of a hole, and costs the treats near it', () => {
    const level = levelFrom([10, 10, null, 10, 10, 10], treatsNear(56))
    const { state, events } = run(level, startOf(level), stepsOf(3))
    const stumble = events.find((event) => event.type === 'stumble')

    expect(stumble.inHole).toBe(true)
    expect(stumble.bump).toBe(false)
    expect(stumble.lost.length).toBeGreaterThan(0)
    expect(state.bumps).toBe(0)
    expect(state.stumbles).toBe(1)

    stumble.lost.forEach((index) => expect(state.treats[index]).toBe(TREAT.LOST))
    expect(state.treats[5]).not.toBe(TREAT.LOST)
    expect(state.y).toBe(10)
    expect(state.x).toBeGreaterThan(100)
  })

  it('walks slower for about a second after the hop lands', () => {
    const level = levelFrom([0, 0, 20, 20, 20, 20, 20, 20, 20])
    const stumbled = runUntil(level, startOf(level), (state) => state.recovering).state
    const landed = runUntil(level, stumbled, (state) => !state.recovering).state

    const pace = (state, seconds) => {
      const after = run(level, state, stepsOf(seconds)).state

      return (after.x - state.x) / seconds
    }

    const later = run(level, landed, stepsOf(1.1)).state

    expect(pace(landed, 0.1)).toBeLessThan(PHYSICS.SPEED * 0.5)
    expect(pace(later, 0.1)).toBeCloseTo(PHYSICS.SPEED, 0)
  })

  it('never gets stuck: a walk with no presses always ends', () => {
    const level = levelFrom([0, 0, 22, null, 0, 22, 44, null, 10, 32, 32, 32])
    const { state } = runUntil(level, startOf(level), (current) => current.done)

    expect(state.done).toBe(true)
  })
})

describe('treats', () => {
  it('picks up treats in a row, each one step higher', () => {
    const treats = [40, 48, 56].map((x, id) => ({ id, x, y: 8, golden: false }))
    const level = levelFrom([0, 0, 0, 0], treats)
    const { events } = run(level, startOf(level), stepsOf(1.2))
    const pickups = events.filter((event) => event.type === 'pickup')

    expect(pickups.map((event) => event.step)).toEqual([0, 1, 2])
  })

  it('counts a streak, and a treat that goes by ends it', () => {
    const treats = [40, 48, 56, 80, 120].map((x, id) => ({ id, x, y: id === 3 ? 60 : 8 }))
    const level = levelFrom([0, 0, 0, 0, 0], treats)
    const { state, events } = run(level, startOf(level), stepsOf(2.4))
    const misses = events.filter((event) => event.type === 'miss')

    expect(state.bestStreak).toBe(3)
    expect(state.streak).toBe(1)
    expect(misses.map((event) => event.streak)).toEqual([3])
  })

  it('takes one line of a fork and turns the other off, without ending the streak', () => {
    const treats = [
      { id: 0, x: 40, y: 8, fork: 0, line: 'low' },
      { id: 1, x: 44, y: 60, fork: 0, line: 'high' },
      { id: 2, x: 52, y: 60, fork: 0, line: 'high' },
      { id: 3, x: 56, y: 8, fork: 0, line: 'low' }
    ]

    const level = {
      ...levelFrom([0, 0, 0, 0], treats),
      forks: [{ high: [1, 2], low: [0, 3], last: 3 }]
    }

    const { state, events } = run(level, startOf(level), stepsOf(1.5))

    const fork = events.find((event) => event.type === 'fork')

    expect(fork).toMatchObject({ line: 'low', off: [1, 2] })
    expect(state.treats).toEqual([TREAT.GOT, TREAT.OFF, TREAT.OFF, TREAT.GOT])
    expect(state.streak).toBe(2)
  })

  it('walks past every treat on a stroll', () => {
    const treats = [40, 48, 56].map((x, id) => ({ id, x, y: 8, golden: false }))
    const level = levelFrom([0, 0, 0, 0], treats)
    let state = startOf(level)

    for (let step = 0; step < stepsOf(1.2); step += 1) {
      state = stepRun(level, state, NONE, { collect: false }).state
    }

    expect(state.collected).toBe(0)
  })
})

describe('springs', () => {
  const springLevel = () => ({
    ...levelFrom([0, 0, 40, 40, 40, 40]),
    springs: [{ x0: 56 - 16, x1: 56, top: 40, column: 2 }]
  })

  it('throws the pet up and over the rise behind it', () => {
    const level = springLevel()
    const { state, events } = run(level, startOf(level), stepsOf(2.5))

    expect(typesOf(events)).toContain('spring')
    expect(state.stumbles).toBe(0)
    expect(state.y).toBe(40)
    expect(state.x).toBeGreaterThan(100)
  })

  it('bounces higher on a press on its pad', () => {
    const highest = (press) => {
      const level = springLevel()
      let state = runUntil(level, startOf(level), (current) => current.x >= 44).state
      let top = 0

      state = stepRun(level, state, press ? PRESS : NONE).state

      for (let step = 0; step < stepsOf(1.5); step += 1) {
        state = stepRun(level, state, NONE).state
        top = Math.max(top, state.y)
      }

      return top
    }

    expect(highest(false)).toBeCloseTo(40 + PHYSICS.SPRING_AIR, -1)
    expect(highest(true) - highest(false)).toBeGreaterThan(PHYSICS.SUPER_AIR - 3)
  })

  it('throws a pet that jumped early instead of tripping it on the rise', () => {
    const level = springLevel()
    const { state, events } = run(level, startOf(level), stepsOf(2.5), PRESS, HOLD)

    expect(typesOf(events)).toContain('spring')
    expect(state.stumbles).toBe(0)
    expect(state.y).toBe(40)
  })
})

describe('thorns', () => {
  const thornLevel = (treats = []) => ({
    ...levelFrom([0, 0, 0, 0, 0, 0], treats),
    thorns: [{ x: 70, y: 24 }]
  })

  it('lets a walking pet pass under', () => {
    const level = thornLevel()
    const { state } = run(level, startOf(level), stepsOf(2))

    expect(state.thornHits).toBe(0)
    expect(state.stumbles).toBe(0)
  })

  it('trips a jump into it: a stumble that ends the streak and costs the crumbs ahead', () => {
    const treats = [[30, 8], [76, 8], [100, 8], [120, 8]].map(([x, y], id) => ({ id, x, y }))
    const level = thornLevel(treats)
    const before = runUntil(level, startOf(level), (current) => current.x >= 52).state
    const { state, events } = run(level, before, stepsOf(2), PRESS)
    const stumble = events.find((event) => event.type === 'stumble')

    expect(before.streak).toBe(1)
    expect(typesOf(events)).toContain('thorn')
    expect(stumble).toMatchObject({ thorn: 0, streak: 1 })
    expect(state.thorns).toEqual([THORN.HIT])
    expect(state.treats.slice(1)).toEqual([TREAT.LOST, TREAT.LOST, TREAT.LOST])
    expect(state.streak).toBe(0)
  })

  it('costs a real treat: one picked up if there is one, or else the next one waiting', () => {
    const carried = { id: 0, x: 30, y: 8, kind: 'treat' }
    const next = { id: 1, x: 150, y: 8, kind: 'treat' }

    const hitWith = (treats) => {
      const level = thornLevel(treats)
      const before = runUntil(level, startOf(level), (current) => current.x >= 52).state
      const after = run(level, before, stepsOf(1), PRESS)

      return { before, ...after, stumble: after.events.find((event) => event.type === 'stumble') }
    }

    const both = hitWith([carried, next])
    const onlyNext = hitWith([{ ...next, id: 0 }])

    expect(both.before.realTreats).toBe(1)
    expect(both.state.realTreats).toBe(0)
    expect(both.state.treats[1]).toBe(TREAT.HERE)
    expect(both.stumble).toMatchObject({ dropped: true, lost: [] })

    expect(onlyNext.state.realTreats).toBe(0)
    expect(onlyNext.state.treats[0]).toBe(TREAT.LOST)
    expect(onlyNext.stumble).toMatchObject({ dropped: false, lost: [0] })
  })

  it('trips only once', () => {
    const level = thornLevel()
    const start = { ...startOf(level), x: 50 }
    let state = start
    let hits = 0

    for (let step = 0; step < stepsOf(3); step += 1) {
      const result = stepRun(level, state, PRESS)

      state = result.state
      hits += typesOf(result.events).filter((type) => type === 'thorn').length
    }

    expect(hits).toBe(1)
  })
})

describe('pickups', () => {
  it('counts crumbs and real treats apart', () => {
    const kindOf = (id) => (id === 1 ? 'treat' : 'crumb')
    const treats = [40, 48, 56].map((x, id) => ({ id, x, y: 8, kind: kindOf(id) }))
    const level = levelFrom([0, 0, 0, 0], treats)
    const { state, events } = run(level, startOf(level), stepsOf(1.2))
    const pickups = events.filter((event) => event.type === 'pickup')

    expect(state.crumbs).toBe(2)
    expect(state.realTreats).toBe(1)
    expect(pickups.map((event) => event.real)).toEqual([false, true, false])
  })

  it('pays one bonus treat for a streak of 25, once', () => {
    const xs = Array.from({ length: 60 }, (_, index) => 40 + index * 8)
    const treats = xs.map((x, id) => ({ id, x, y: 8, kind: 'crumb' }))
    const level = levelFrom(Array.from({ length: 20 }, () => 0), treats)
    const { state, events } = run(level, startOf(level), stepsOf(12))
    const bonuses = events.filter((event) => event.type === 'bonus')

    expect(state.streak).toBe(60)
    expect(bonuses).toEqual([{ type: 'bonus', streak: PHYSICS.STREAK_BONUS }])
    expect(state.bonus).toBe(1)
    expect(treatsOf(state)).toBe(1)
  })
})

describe('jump pips', () => {
  const flat = () => levelFrom([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  const waited = (level, state, seconds) => run(level, state, stepsOf(seconds)).state

  it('starts with 3, takes one for each jump and jumps nothing with none left', () => {
    const level = flat()
    const last = stepRun(level, { ...startOf(level), jumps: 1 }, PRESS)
    const none = stepRun(level, last.state, PRESS)

    expect(startOf(level).jumps).toBe(PHYSICS.JUMPS)
    expect(typesOf(last.events)).toContain('jump')
    expect(last.state.jumps).toBe(0)
    expect(typesOf(none.events)).toEqual(['empty'])
    expect(none.state.empty).toBe(1)
  })

  it('brings one back for every REFILL seconds without a press', () => {
    const level = flat()
    const spent = { ...startOf(level), jumps: 0 }

    expect(waited(level, spent, PHYSICS.REFILL * 0.9).jumps).toBe(0)
    expect(waited(level, spent, PHYSICS.REFILL * 1.1).jumps).toBe(1)
    expect(waited(level, spent, PHYSICS.REFILL * 3.3).jumps).toBe(PHYSICS.JUMPS)
    expect(waited(level, spent, PHYSICS.REFILL * 9).jumps).toBe(PHYSICS.JUMPS)
  })

  it('starts the wait again on a press with none left, so mashing never gets one back', () => {
    const level = flat()
    let state = { ...startOf(level), jumps: 0 }

    for (let press = 0; press < 10; press += 1) {
      state = waited(level, stepRun(level, state, PRESS).state, PHYSICS.REFILL * 0.8)
    }

    expect(state.jumps).toBe(0)
    expect(state.empty).toBe(10)
  })

  it('lets a spring throw the pet for free', () => {
    const level = { ...flat(), springs: [{ x0: 40, x1: 56, top: 0 }] }
    const { events } = run(level, { ...startOf(level), jumps: 0 }, stepsOf(1))

    expect(typesOf(events)).toContain('spring')
  })
})

describe('the end', () => {
  it('takes no jump past the "now" flag, so a mashed walk lands and ends', () => {
    const level = { ...levelFrom([0, 0, 0, 0, 0]), chartEnd: 84 }
    let state = startOf(level)
    let lastJump = 0

    for (let step = 0; step < stepsOf(4) && !state.done; step += 1) {
      const result = stepRun(level, state, PRESS)

      state = result.state
      if (typesOf(result.events).includes('jump')) lastJump = state.x
    }

    expect(state.done).toBe(true)
    expect(lastJump).toBeLessThan(level.chartEnd + 1)
  })
})

describe('long falls', () => {
  it('floats down a long drop no faster than FLOAT_FALL', () => {
    const level = levelFrom([300, 300, 0, 0, 0, 0, 0, 0])
    let state = runUntil(level, startOf(level), (current) => !current.grounded).state
    let fastest = 0
    let floated = false

    while (!state.grounded) {
      state = stepRun(level, state, NONE).state
      fastest = Math.max(fastest, -state.vy)
      floated = floated || state.floating
    }

    expect(floated).toBe(true)
    expect(fastest).toBeLessThanOrEqual(PHYSICS.FLOAT_FALL)
    expect(state.stumbles).toBe(0)
  })

  it('drops a short way at full speed', () => {
    const level = levelFrom([30, 30, 0, 0, 0])
    let state = runUntil(level, startOf(level), (current) => !current.grounded).state

    while (!state.grounded) {
      state = stepRun(level, state, NONE).state
      expect(state.floating).toBe(false)
    }
  })
})

describe('paceOfEnergy', () => {
  it('runs from 0.8 to 1.3 times normal', () => {
    expect(paceOfEnergy(0)).toBe(0.8)
    expect(paceOfEnergy(100)).toBe(1.3)
    expect(paceOfEnergy(undefined)).toBe(1.05)
    expect(paceOfEnergy(500)).toBe(1.3)
  })
})

describe('a whole walk', () => {
  // Long enough for a dozen jumps, short enough to play again. The first 3 seconds or so are
  // the flat runway.
  it('takes about 22 seconds, 17 to 29 by energy', () => {
    const level = levelOf([{ t: 0, close: 1 }, { t: 24 * HOUR, close: 1 }])
    const distance = level.finish - level.start
    const seconds = (energy) => distance / PHYSICS.SPEED / paceOfEnergy(energy)

    expect(seconds(0)).toBeLessThan(30)
    expect(seconds(100)).toBeGreaterThan(17)
    expect(seconds(50)).toBeGreaterThan(21)
    expect(seconds(50)).toBeLessThan(23)
    expect(level.columns).toHaveLength(LEVEL.RUNWAY_BEFORE + LEVEL.COLUMNS + LEVEL.RUNWAY_AFTER)
  })
})
