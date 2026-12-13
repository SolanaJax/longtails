import { describe, expect, it } from 'vitest'
import {
  firstTimerBot,
  humanBot,
  idleBot,
  mashBot,
  perfectBot,
  playLevel,
  simpleBot,
  tapBot
} from '@/app/lib/run/bots'
import { SAMPLE_DAYS, randomDay, randomOf } from '@/app/lib/run/charts'
import { LEVEL, SAFE_REACH, SAFE_SECONDS, levelOf } from '@/app/lib/run/level'
import { PHYSICS, paceOfEnergy } from '@/app/lib/run/physics'
import { planBot, walkLevel } from '@/app/lib/run/plan'
import { DEMO_CARDS, demoChart } from '@/app/lib/demo'

// Every level must be fair and have something to get better at. A bot that walks the level's
// plan gets every crumb and all 4 real treats without a stumble, a bot that jumps by one plain
// rule finishes without a stumble, and a walk with no presses still gets to the end. Then, over a
// few hundred random days: a person who presses 120 to 250 ms late, holds 0.2 to 0.5 s and misses
// 1 press in 10 gets 3 to 4 treats a walk, not pressing gets no treat and few crumbs, and mashing
// gets almost no treat. Then again with bugs planted on purpose, to show the check notices.

const DAYS = 360

// A person plays each day this many times.
const TRIES = 3

const shareOf = (result) => result.crumbs / result.total

const problemsOf = (level) => {
  const good = playLevel(level, simpleBot())
  const best = playLevel(level, perfectBot(level))
  const idle = playLevel(level, idleBot())
  const problems = []

  if (!good.done) problems.push('the bot did not finish')
  if (good.stumbles > 0) problems.push(`the bot stumbled ${ good.stumbles } times`)
  if (level.total === 0) problems.push('no crumbs')
  if (!best.done || best.stumbles > 0) problems.push('the perfect walk stumbled')
  if (!best.perfect) problems.push(`the perfect walk got ${ best.crumbs } of ${ best.total }`)
  if (level.realTotal !== LEVEL.REAL_TREATS) problems.push(`${ level.realTotal } real treats`)
  if (!idle.done) problems.push('no presses did not finish')
  if (idle.treats > 0) problems.push('no presses got a treat')

  return problems
}

const averageOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

const days = Array.from({ length: DAYS }, (_, index) => randomDay(index + 1))

// Built once: the checks below play the same levels.
const levels = days.map((day) => levelOf(day.points))

const playAll = (botOf) => levels.map((level, index) => playLevel(level, botOf(level, index)))

// Each test plays a few hundred walks: about 3 s alone, longer when the whole suite runs at once.
const SLOW = { timeout: 30000 }

describe('every level is fair', SLOW, () => {
  it('on the lab samples', () => {
    Object.values(SAMPLE_DAYS).forEach((day) => {
      expect(problemsOf(levelOf(day.points()))).toEqual([])
    })
  })

  it(`on ${ DAYS } random days: calm, trending and wild, full, with gaps and from 5 points`, () => {
    const kinds = new Set(days.map((day) => `${ day.kind } ${ day.shape }`))

    expect(kinds.size).toBe(9)

    levels.forEach((level, index) => {
      const { seed } = days[index]

      expect({ seed, problems: problemsOf(level) }).toEqual({ seed, problems: [] })
    })
  })

  // A held treat needs a hold of about a third of a second, so a person gets most of them: all
  // four is a great walk, none a rare bad one.
  it('gives a person who presses late and misses some 3 to 4 treats a walk', () => {
    const results = levels.flatMap((level, index) => {
      return Array.from({ length: TRIES }, (_, attempt) => {
        return playLevel(level, humanBot(level, { seed: index * TRIES + attempt + 1 }))
      })
    })

    const realOf = (count) => results.filter((result) => result.realTreats === count).length
    const isDone = (result) => result.done

    expect(results.every(isDone)).toBe(true)
    expect(averageOf(results.map((result) => result.treats))).toBeGreaterThan(3)
    expect(averageOf(results.map((result) => result.treats))).toBeLessThan(4)
    expect(realOf(LEVEL.REAL_TREATS) / results.length).toBeGreaterThan(0.1)
    expect(realOf(0) / results.length).toBeLessThan(0.1)
    expect(averageOf(results.map(shareOf))).toBeGreaterThan(0.75)
  })

  // Pits and walls ask for a jump: walking on is a stumble.
  // Walls only bump, so not pressing keeps more crumbs than it did, but still no treat.
  it('makes not pressing cost: no treat and under a third of the crumbs', () => {
    const results = playAll(() => idleBot())

    expect(averageOf(results.map(shareOf))).toBeLessThan(0.33)
    expect(results.every((result) => result.treats === 0)).toBe(true)
    expect(averageOf(results.map((result) => result.stumbles))).toBeGreaterThan(3)
  })

  // A jump costs one of 3 pips, and a pip only comes back after a pause in tapping. Mashing
  // spends the 3 on the flat start and then has no jump left all walk, at any speed a finger can
  // mash: 60 presses a second, 13 (a key held down) or 7.
  it('makes mashing pay nothing, tapped, held or on a fast beat', () => {
    const treatsOf = (results) => averageOf(results.map((result) => result.treats))
    const tapped = treatsOf(playAll(() => mashBot()))
    const held = treatsOf(playAll(() => mashBot({ held: true })))
    const fast = [0.075, 0.15].map((every) => treatsOf(playAll(() => beatBot({ every, first: 0 }))))

    expect(Math.max(tapped, held, ...fast)).toBeLessThanOrEqual(0.5)
  })

  // Aimless taps jump into thorns, and a thorn takes back a treat already picked up.
  it('makes aimless taps pay under 1 treat a walk', () => {
    const results = levels.flatMap((level, index) => [1, 2].map((attempt) => {
      return playLevel(level, aimlessBot(index * 2 + attempt))
    }))

    expect(averageOf(results.map((result) => result.treats))).toBeLessThan(1)
  })

  // 32 columns of 28 at 48 a second: about 19.5 s of game time, under a second more with a fall.
  it('takes 22 to 24 seconds, with a jump or a choice every second or two', () => {
    const results = playAll((level) => perfectBot(level))
    const times = results.map((result) => result.time)
    const presses = levels.map((level) => level.plan.length)

    expect(Math.min(...times)).toBeGreaterThan(22)
    expect(Math.max(...times)).toBeLessThan(24)
    expect(averageOf(presses)).toBeGreaterThan(10)
  })

  // The 4 real treats sit on different jumps, two on one jump at most on a day of few jumps.
  it('spreads the real treats over the walk', () => {
    const mostOnOneJump = (level) => {
      const real = level.treats.filter((treat) => treat.kind === 'treat')
      const counts = Object.groupBy(real, (treat) => treat.group)

      return Math.max(...Object.values(counts).map((group) => group.length))
    }

    expect(Math.max(...levels.map(mostOnOneJump))).toBeLessThanOrEqual(2)
  })

  it('walks the stroll without a stumble and without picking anything up', () => {
    levels.slice(0, 60).forEach((level) => {
      const result = playLevel(level, simpleBot({ chasing: false }), { collect: false })

      expect(result.done).toBe(true)
      expect(result.crumbs).toBe(0)
      expect(result.stumbles).toBe(0)
    })
  })
})

// Every walk: at least 2 of its 4 real treats come with plain, well timed taps, the first real
// treat is one of them, the first 3 seconds have no thorn at all and a new player's first 10
// seconds have none on a tap's way.
const asTap = (action) => ({ ...action, hold: false })
const tapsOnly = (level) => playLevel(level, planBot(level.plan.map(asTap)))
const changeOf = (card) => card.state.vitals?.find((vital) => vital.key === 'change24h')?.value

// A phone shows about 65 grid pixels ahead of the pet, and the first 10 seconds are this far.
const IN_SIGHT = 56
const FIRST_STRETCH = LEVEL.COLUMN + 10 * 48

const isReal = (treat) => treat.kind === 'treat'

const firstRealOf = (level) => level.treats.findIndex(isReal)

const isTreatInSight = (level) => {
  const first = level.plan[0]?.x ?? Infinity

  return level.treats[firstRealOf(level)].x <= first + IN_SIGHT
}

const isFirstTapped = (level) => {
  const pickups = tapsOnly(level).events.filter((event) => event.type === 'pickup')

  return pickups.some((event) => event.index === firstRealOf(level))
}

const earlyThornsOf = (level, seed) => {
  const { events } = playLevel(level, firstTimerBot(level, { seed }))
  const isEarlyThorn = (event) => {
    return event.type === 'thorn' && level.thorns[event.index].x < FIRST_STRETCH
  }

  return events.filter(isEarlyThorn).length
}

const isEasy = (treat) => treat.easy

// The easy treats a walk of short taps (50 ms, as on a phone) misses, by index.
const easyMissedOf = (level) => {
  const { events } = playLevel(level, tapBot(level))
  const isPickup = (event) => event.type === 'pickup'
  const got = new Set(events.filter(isPickup).map((event) => event.index))
  const easy = level.treats.flatMap((treat, index) => (isEasy(treat) ? [index] : []))
  const isMissed = (index) => !got.has(index)

  return { easy, missed: easy.filter(isMissed) }
}

const samplePetLevels = () => Object.values(DEMO_CARDS)
  .map((card) => ({ card, points: demoChart(card, '24h') }))
  .filter(({ points }) => points.length >= 2)
  .map(({ card, points }) => levelOf(points, { change: changeOf(card) }))

const sampleDayLevels = () => Object.values(SAMPLE_DAYS).map((day) => levelOf(day.points()))

// Short taps on a beat, not aimed at anything: every `every` seconds, the first one `first` in.
const BEATS = [0.3, 0.5, 0.7, 1, 1.4].flatMap((every) => {
  return [0, 0.25, 0.5].map((share) => ({ every, first: share * every }))
})

const beatBot = ({ every, first }) => {
  let next = first
  let downUntil = -1

  return (_, state) => {
    if (state.time < next) return { pressed: false, held: state.time < downUntil }

    next += every
    downUntil = state.time + 0.05

    return { pressed: true, held: true }
  }
}

// Taps with no aim: every 0.5 to 2 s of game time, held 0.08 to 0.33 s.
const aimlessBot = (seed) => {
  const random = randomOf(seed)
  let next = 0.5 + random()
  let downUntil = -1

  return (_, state) => {
    if (state.time < next) return { pressed: false, held: state.time < downUntil }

    next += 0.5 + random() * 1.5
    downUntil = state.time + 0.08 + random() * 0.25

    return { pressed: true, held: true }
  }
}

describe('the easy treats', SLOW, () => {
  // A day that only falls can have one line taps get, or none: 1 in 360 random days each.
  it('has 2 easy treats on nearly every walk, and short taps take every one', () => {
    const samples = [...samplePetLevels(), ...sampleDayLevels()].map(easyMissedOf)
    const walks = [...levels.map(easyMissedOf), ...samples]
    const hasTwo = ({ easy }) => easy.length === 2
    const hasNone = ({ easy }) => easy.length === 0
    const isMissing = ({ missed }) => missed.length > 0

    expect(walks.filter(hasTwo).length / walks.length).toBeGreaterThan(0.99)
    expect(walks.filter(hasNone).length).toBeLessThanOrEqual(1)
    expect(samples.every(hasTwo)).toBe(true)
    expect(walks.filter(isMissing)).toEqual([])
  })

  it('hangs no thorn where the pet can touch it in the first 3 seconds', () => {
    const all = [...levels, ...samplePetLevels(), ...sampleDayLevels()]
    const isEarlyThorn = (thorn) => thorn.x - PHYSICS.THORN_HALF_X < SAFE_REACH
    const early = all.flatMap((level) => level.thorns.filter(isEarlyThorn))

    expect(early).toEqual([])
  })

  // BEAM's +38% day has walls a tap does not clear. They only bump: a short-tap player loses
  // treats to thorns and pits alone, aimed or on a beat.
  it('lets short taps lose treats only to thorns and pits, even on a wild coin', () => {
    const card = DEMO_CARDS.moonToken
    const beam = levelOf(demoChart(card, '24h'), { change: changeOf(card) })
    const all = [beam, ...levels.slice(0, 60)]
    const bots = [(level) => tapBot(level), ...BEATS.map((beat) => () => beatBot(beat))]
    const isStumble = (event) => event.type === 'stumble'
    const isUnfair = (event) => event.lost.length > 0 && event.thorn === null && !event.inHole

    const stumblesOf = (level, botOf) => {
      return walkLevel(level, botOf(level)).events.filter(isStumble)
    }

    const beamStumbles = bots.flatMap((botOf) => stumblesOf(beam, botOf))
    const isBump = (event) => event.bump
    const stumbles = all.flatMap((level) => bots.flatMap((botOf) => stumblesOf(level, botOf)))

    expect(beamStumbles.filter(isBump).length).toBeGreaterThan(0)
    expect(stumbles.filter(isBump).every((event) => event.lost.length === 0)).toBe(true)
    expect(stumbles.filter(isUnfair)).toEqual([])
  })

  // Aimed taps, mashing, taps on a beat or no taps at all, at the top pace: no stumble and no
  // thorn in the first 3 seconds of real time.
  it('lets nothing hurt the pet in the first 3 seconds, however the player taps', () => {
    const all = [...levels, ...samplePetLevels(), ...sampleDayLevels()]
    const safeTime = SAFE_SECONDS * paceOfEnergy(100)
    const isHurt = (event) => event.type === 'stumble' || event.type === 'thorn'

    const bots = [
      () => idleBot(),
      () => mashBot(),
      () => mashBot({ held: true }),
      (level) => tapBot(level),
      ...BEATS.map((beat) => () => beatBot(beat))
    ]

    const firstHurtOf = (level, botOf) => {
      const { events, state } = walkLevel(level, botOf(level), { until: safeTime })
      expect(state.time).toBeGreaterThanOrEqual(safeTime - 1e-9)

      return events.find(isHurt)?.time ?? Infinity
    }

    const isEarly = (time) => time < safeTime
    const early = all.flatMap((level) => bots.map((botOf) => firstHurtOf(level, botOf)))

    expect(early.filter(isEarly)).toEqual([])
  })

  it('gives plain taps 2 or more real treats on every sample pet\'s walk', () => {
    Object.values(DEMO_CARDS).forEach((card) => {
      const points = demoChart(card, '24h')
      if (points.length < 2) return

      const level = levelOf(points, { change: changeOf(card) })

      expect(problemsOf(level)).toEqual([])
      expect(tapsOnly(level).realTreats).toBeGreaterThanOrEqual(2)
    })
  })

  it('gives plain taps 2 or more on nearly every random day', () => {
    const isEasy = (level) => tapsOnly(level).realTreats >= 2

    expect(levels.filter(isEasy).length / levels.length).toBeGreaterThan(0.98)
  })

  it('makes the first real treat one a plain tap gets, mostly in sight at the first press', () => {
    expect(levels.filter(isFirstTapped).length / levels.length).toBeGreaterThan(0.98)
    expect(levels.filter(isTreatInSight).length / levels.length).toBeGreaterThan(0.8)
  })

  it('lets a first-timer through the first 10 seconds without a thorn', () => {
    const thorns = levels.flatMap((level, index) => [1, 2, 3].map((attempt) => {
      return earlyThornsOf(level, index * 10 + attempt)
    }))

    expect(thorns.reduce((sum, count) => sum + count, 0)).toBe(0)
  })
})

// Planted bugs: each breaks one level on purpose, and the check above must say so.

const wildLevel = () => levelOf(SAMPLE_DAYS.wild.points())

const withWideHole = (level) => {
  const [hole] = level.holes
  const x0 = hole.x0 - 30
  const heights = level.heights.map((top, x) => (x >= x0 && x < hole.x1 ? null : top))

  return { ...level, heights, holes: [{ ...hole, x0 }, ...level.holes.slice(1)] }
}

const withTallWall = (level) => {
  const wall = level.edges.findIndex((edge) => edge.kind === 'wall')
  const { x0, x1 } = level.columns[wall]
  const heights = level.heights.map((top, x) => (x >= x0 && x < x1 ? top + 40 : top))

  return { ...level, heights }
}

// One real treat at the top of a jump higher than the full held jump reaches.
const isTopTreat = (treat) => treat.kind === 'treat' && treat.spot !== null

const withTreatTooHigh = (level) => {
  const real = level.treats.findIndex(isTopTreat)

  return {
    ...level,
    treats: level.treats.map((treat, index) => {
      return index === real ? { ...treat, y: treat.y + 12 } : treat
    })
  }
}

// A thorn hung low, on the plan's own walk.
const withThornOnThePath = (level) => {
  const [thorn] = level.thorns

  return { ...level, thorns: [{ ...thorn, y: thorn.y - 6 }, ...level.thorns.slice(1)] }
}

const withoutThorns = (level) => ({ ...level, thorns: [] })

// The pits filled in: walking on is safe again.
const withoutPits = (level) => {
  const isPit = (hole) => hole.pit
  const isCliff = (hole) => !hole.pit
  const pits = level.holes.filter(isPit)
  const pitAt = (x) => {
    const isUnder = (pit) => x >= pit.x0 && x < pit.x1

    return pits.find(isUnder)
  }

  const heights = level.heights.map((top, x) => pitAt(x)?.top ?? top)

  return { ...level, heights, holes: level.holes.filter(isCliff) }
}

const calmLevel = () => levelOf(SAMPLE_DAYS.calm.points())

describe('the fairness check catches a broken level', () => {
  it('starts from a fair one', () => {
    expect(problemsOf(wildLevel())).toEqual([])
  })

  it('a hole too wide to jump', () => {
    expect(problemsOf(withWideHole(wildLevel())).join()).toMatch(/stumbled/)
  })

  it('a wall too tall to jump', () => {
    expect(problemsOf(withTallWall(wildLevel())).join()).toMatch(/stumbled/)
  })

  it('one real treat a perfect walk cannot get', () => {
    expect(problemsOf(withTreatTooHigh(wildLevel())).join()).toMatch(/perfect walk got/)
  })

  it('a thorn on the plan\'s walk', () => {
    expect(problemsOf(withThornOnThePath(calmLevel())).join()).toMatch(/stumbled/)
  })

  // Taps slower than the refill never run out: what mashing would get if pips came back while
  // it went on.
  it('a masher whose pips came back, on a level with no thorns', () => {
    const level = withoutThorns(calmLevel())
    const slow = { every: PHYSICS.REFILL * 1.25, first: 0 }

    expect(playLevel(level, mashBot({ held: true })).treats).toBe(0)
    expect(playLevel(level, beatBot(slow)).treats).toBeGreaterThan(0)
  })

  it('a level with no pits, where not pressing is safe', () => {
    const level = withoutPits(calmLevel())
    const idle = playLevel(level, idleBot())

    expect(idle.stumbles).toBe(0)
    expect(shareOf(idle)).toBeGreaterThan(shareOf(playLevel(calmLevel(), idleBot())))
  })
})
