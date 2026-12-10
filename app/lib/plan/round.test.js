import { describe, expect, it } from 'vitest'
import { BOTS, playRound, randomBot } from '@/app/lib/plan/bots'
import { SAMPLE_MONTHS, randomMonth, sampleMonthOf } from '@/app/lib/plan/charts'
import {
  PLAN,
  averageOf,
  bigDaysOf,
  canFeed,
  dayAt,
  daysOf,
  edgeOf,
  feedOf,
  finishOf,
  gapOf,
  mealsLeftOf,
  movesOf,
  nextDayOf,
  planDaysOf,
  recordAfter,
  resultOf,
  scheduleOf,
  shapeOf,
  startOf,
  windowOf
} from '@/app/lib/plan/round'
import {
  CHEAP_DAYS,
  buyNoteOf,
  coachOf,
  endWhyOf,
  forcedLineOf,
  lastDayLineOf,
  lessonLineOf,
  moveOf,
  planDaysLineOf,
  planPaidOf,
  proofOf,
  recordLineOf,
  luckLineOf,
  LUCK_LINE,
  scoreOf,
  headlineOf,
  shownPricesOf,
  showsRecord,
  showsScore,
  unpaidLineOf,
  youPaidOf
} from '@/app/lib/plan/words'

const DAY = 24 * 60 * 60 * 1000
const FIRST = Date.UTC(2026, 8, 1)

const daysFrom = (closes) => closes.map((close, index) => ({ t: FIRST + index * DAY, close }))

const flat = (count, close = 1) => daysFrom(Array.from({ length: count }, () => close))

const playDays = (days, feedDays) => {
  let round = startOf(days)

  days.forEach((_, day) => {
    if (day > 0) round = nextDayOf(round, days)
    if (feedDays.includes(day)) round = feedOf(round)
  })

  return round
}

describe('averageOf', () => {
  it('is dollars spent over coins bought, not the mean of the prices', () => {
    const days = daysFrom([1, 2])

    expect(averageOf(days, [0, 1])).toBeCloseTo(2 / 1.5)
    expect(averageOf(days, [0, 1])).not.toBeCloseTo(1.5)
  })

  it('counts a day once per meal', () => {
    const days = daysFrom([1, 4])

    expect(averageOf(days, [0, 1, 1])).toBeCloseTo(3 / 1.5)
  })

  it('is null before the first meal', () => {
    expect(averageOf(daysFrom([1]), [])).toBeNull()
  })
})

describe('planDaysOf', () => {
  it('feeds on days 1, 4, 7 and so on to 28, in every round', () => {
    expect(planDaysOf(30)).toEqual([0, 3, 6, 9, 12, 15, 18, 21, 24, 27])
  })

  it('still feeds 10 meals on a short month', () => {
    expect(planDaysOf(5)).toHaveLength(PLAN.MEALS)
    expect(Math.max(...planDaysOf(5))).toBe(4)
  })
})

describe('a round', () => {
  it('feeds once a day at most, 10 times at most', () => {
    const days = flat(30)
    const once = feedOf(startOf(days))

    expect(feedOf(once)).toBe(once)
    expect(canFeed(once)).toBe(false)

    const all = playDays(days, days.map((_, index) => index))

    expect(mealsLeftOf(all)).toBe(0)
    expect(all.buys).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('shows the plan\'s feeds only once their day has come', () => {
    const days = flat(30)
    let round = startOf(days)

    expect(round.planBuys).toEqual([0])

    round = nextDayOf(nextDayOf(round, days), days)
    expect(round.planBuys).toEqual([0])

    round = nextDayOf(round, days)
    expect(round.planBuys).toEqual([0, 3])
  })

  it('buys the meals left on the last day', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => index + 1))
    const finished = finishOf(playDays(days, [0, 5, 9]), days)

    expect(finished.forced).toBe(7)
    expect(finished.buys.filter((day) => day === 29)).toHaveLength(7)
    expect(finished.planBuys).toEqual(planDaysOf(30))
    expect(finished.done).toBe(true)
    expect(canFeed(finished)).toBe(false)
  })

  it('stays on the last day', () => {
    const days = flat(3)
    const last = nextDayOf(nextDayOf(startOf(days), days), days)

    expect(nextDayOf(last, days)).toBe(last)
  })
})

describe('resultOf', () => {
  it('says who paid less and by how much, as a share of the plan\'s price', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => (index < 15 ? 1 : 2)))
    const cheap = finishOf(playDays(days, [0, 2, 3, 5, 6, 8, 9, 11, 12, 14]), days)
    const result = resultOf(days, cheap)

    expect(result.outcome).toBe('won')
    expect(result.won).toBe(true)
    expect(result.paid).toBe(1)
    expect(result.by).toBeCloseTo((result.planPaid - result.paid) / result.planPaid)
    expect(edgeOf(result)).toBeCloseTo(result.by)
  })

  it('calls a flat month a tie', () => {
    const days = flat(30, 3)
    const result = resultOf(days, finishOf(playDays(days, [0, 1]), days))

    expect(result.outcome).toBe('tie')
    expect(result.won).toBe(false)
  })

  it('calls prices under 0.5% apart a tie, and 0.5% or more a win', () => {
    const isPlanDay = (index) => index % 3 === 0
    const closesOf = (planPrice) => Array.from({ length: 30 }, (_, index) => {
      return isPlanDay(index) ? planPrice : 1
    })

    const offPlanDays = [1, 2, 4, 5, 7, 8, 10, 11, 13, 14]
    const outcomeOf = (planPrice) => {
      const days = daysFrom(closesOf(planPrice))

      return resultOf(days, finishOf(playDays(days, offPlanDays), days)).outcome
    }

    expect(outcomeOf(1.004)).toBe('tie')
    expect(outcomeOf(1.006)).toBe('won')
  })

  it('counts the dollars fed by hand', () => {
    const days = flat(30, 3)

    expect(resultOf(days, finishOf(playDays(days, [0, 5, 9]), days)).fed).toBe(3)
    expect(resultOf(days, finishOf(playDays(days, []), days)).fed).toBe(0)
  })
})

describe('windowOf', () => {
  const points = SAMPLE_MONTHS.wild.points()
  const noon = Date.UTC(2026, 11, 7, 12)

  it('keeps 30 days of a longer chart', () => {
    expect(windowOf(points, noon)).toHaveLength(PLAN.DAYS)
  })

  it('is the same all through a UTC day and new the next day', () => {
    const early = windowOf(points, Date.UTC(2026, 11, 7, 0, 0, 1))
    const late = windowOf(points, Date.UTC(2026, 11, 7, 23, 59, 59))

    expect(early).toEqual(late)
    expect(windowOf(points, noon)).toEqual(early)

    for (let day = 0; day < 120; day += 1) {
      const today = windowOf(points, noon + day * DAY)
      const tomorrow = windowOf(points, noon + (day + 1) * DAY)

      expect(tomorrow[0].t).not.toBe(today[0].t)
    }
  })

  it('reaches many windows of a 90 day chart', () => {
    const firsts = new Set(Array.from({ length: 61 * 3 }, (_, index) => {
      const day = index % 61
      const round = Math.floor(index / 61)

      return windowOf(points, noon + day * DAY, round)[0].t
    }))

    expect(firsts.size).toBeGreaterThan(20)
  })

  // A fixed trick must not win most rounds: waiting wins a month that ended down and loses one
  // that ended up, so the rounds take turns.
  it('takes turns: a month that ended up, one that ended down, one that ended flat', () => {
    const pet = { seed: 11, priceUsd: 0.2 }
    const shapes = Array.from({ length: 9 }, (_, round) => {
      return shapeOf(windowOf(sampleMonthOf(pet, round, noon), noon, round))
    })

    expect(new Set(shapes.slice(0, 3)).size).toBe(3)
    expect(new Set(shapes.slice(3, 6)).size).toBe(3)
    expect(new Set(shapes.slice(6, 9)).size).toBe(3)
  })

  // In one fixed order (up, down, flat) doing what would have won last round lost the next one
  // every time. Shuffled, what follows a month of each shape changes.
  it('makes no month for a pet with no price', () => {
    expect(sampleMonthOf({ seed: 3, priceUsd: null }, 0, noon)).toEqual([])
  })

  it('never lets one shape always follow another', () => {
    const pet = { seed: 11, priceUsd: 0.2 }
    const shapes = Array.from({ length: 30 }, (_, round) => {
      return shapeOf(windowOf(sampleMonthOf(pet, round, noon), noon, round))
    })

    const nextOf = (shape) => new Set(shapes.slice(1).filter((_, round) => shapes[round] === shape))

    expect(['up', 'down', 'flat'].map((shape) => nextOf(shape).size)).toEqual([3, 3, 3])
  })

  it('plays a flat month when the chart has no month of this turn\'s shape', () => {
    const falling = daysFrom(Array.from({ length: 90 }, (_, day) => 100 * 0.97 ** day))
    const months = Array.from({ length: 6 }, (_, round) => windowOf(falling, noon, round))
    const isNew = (month, round) => round === 0 || month[0].t !== months[round - 1][0].t

    expect(months.every(isNew)).toBe(true)
    expect(months.map(shapeOf).every((shape) => shape === 'down')).toBe(true)
  })

  it('lets waiting for the last day lose about as often as it wins in the sample', () => {
    const pets = Array.from({ length: 12 }, (_, index) => ({ seed: index * 101 + 3, priceUsd: 1 }))
    const outcomes = pets.flatMap((pet) => Array.from({ length: 6 }, (_, round) => {
      const days = windowOf(sampleMonthOf(pet, round, noon), noon, round)

      return playRound(days, () => false).outcome
    }))

    const shareOf = (outcome) => {
      return outcomes.filter((each) => each === outcome).length / outcomes.length
    }

    expect(shareOf('won')).toBeGreaterThan(0.35)
    expect(shareOf('won')).toBeLessThan(0.6)
    expect(shareOf('lost')).toBeGreaterThan(0.35)
  })

  // A month learned by heart is no test: each round shows one the player has not just seen.
  it('shows a new month each round, never the same one twice in a row', () => {
    const firsts = Array.from({ length: 40 }, (_, round) => windowOf(points, noon, round)[0].t)
    const isNew = (first, round) => round === 0 || first !== firsts[round - 1]

    expect(firsts.every(isNew)).toBe(true)
    expect(windowOf(points, noon, 3)).toEqual(windowOf(points, noon, 3))
  })

  it('makes up a new sample month each round', () => {
    const pet = { seed: 7, priceUsd: 0.5 }
    const closesOf = (round) => sampleMonthOf(pet, round).map((point) => point.close)

    expect(closesOf(0)).not.toEqual(closesOf(1))
    expect(closesOf(1)).not.toEqual(closesOf(2))
    expect(closesOf(2)).toEqual(closesOf(2))
    expect(closesOf(1).at(-1)).toBeCloseTo(0.5)
  })

  // The tester saw POND's month end at $0.0109 with POND at $0.0151 today.
  it('ends the sample month played at the pet\'s price today', () => {
    const pond = { seed: 5, priceUsd: 0.0151 }
    const played = (round) => windowOf(sampleMonthOf(pond, round, noon), noon, round)

    Array.from({ length: 6 }, (_, round) => {
      expect(played(round)).toHaveLength(PLAN.DAYS)
      expect(played(round).at(-1).close).toBeCloseTo(0.0151, 8)
    })
  })

  it('keeps all of a chart of 30 days or fewer', () => {
    expect(windowOf(flat(30), noon)).toHaveLength(30)
    expect(windowOf(flat(12), noon)).toHaveLength(12)
  })

  it('reads points out of order, with junk and two closes in one day', () => {
    const days = flat(31)
    const late = { t: days[3].t + 60 * 60 * 1000, close: 9 }
    const messy = [...days].reverse().concat([late, null, { t: NaN, close: 1 }, { t: 5, close: 0 }])
    const cleaned = daysOf(messy)

    expect(cleaned).toHaveLength(31)
    expect(cleaned[3].close).toBe(9)
  })
})

describe('the pace', () => {
  it('plays 30 days in 30 to 45 seconds', () => {
    Object.values(SAMPLE_MONTHS).forEach((sample) => {
      const { end } = scheduleOf(windowOf(sample.points(), FIRST))

      expect(end).toBeGreaterThanOrEqual(30)
      expect(end).toBeLessThanOrEqual(45)
    })
  })

  // A person who needs 0.7 s to see the price, compare it and tap still buys the day they saw.
  it('gives a player who needs 0.7 s to react the day they reacted to', () => {
    const REACTION = 0.7
    const late = Object.values(SAMPLE_MONTHS).flatMap((sample) => {
      const { starts } = scheduleOf(windowOf(sample.points(), FIRST))
      const isLate = (start, day) => dayAt({ starts }, start + REACTION) !== day

      return starts.filter(isLate)
    })

    expect(late).toEqual([])
  })

  it('starts slower, for a new player to find their feet', () => {
    const { starts } = scheduleOf(flat(30))

    expect(starts[1] - starts[0]).toBeGreaterThan(starts[10] - starts[9])
  })

  it('holds on the biggest moves only, and never on a calm month', () => {
    const closes = Array.from({ length: 30 }, (_, index) => 10 * (1 + 0.01 * (index % 2)))

    closes[12] = closes[11] * 1.2

    expect(bigDaysOf(daysFrom(closes))).toContain(12)
    expect(bigDaysOf(windowOf(SAMPLE_MONTHS.calm.points(), FIRST))).toEqual([])
  })

  it('finds the day showing at a time', () => {
    const schedule = scheduleOf(flat(30))

    expect(dayAt(schedule, 0)).toBe(0)
    expect(dayAt(schedule, schedule.starts[1] + 0.1)).toBe(1)
    expect(dayAt(schedule, 999)).toBe(29)
  })
})

describe('the words', () => {
  // One month is no proof either way, so the headline says what happened, not who is right. The
  // gap is a share of the plan's average, the same number the round shows while it plays.
  // The tester's numbers: each percent shown works out from the two prices shown.
  it('works every percent out from the prices as printed', () => {
    const percent = (share) => (share * 100).toFixed(1)
    const [, move] = movesOf([{ close: 0.0171234 }, { close: 0.0172478 }])

    expect(percent(move)).toBe('0.8')
    expect(percent(gapOf(0.0134049, 0.0114081))).toBe('17.4')
    expect(percent(gapOf(0.0256124, 0.0221148))).toBe('15.8')
  })

  it('says the end plainly, without cheering a win, with one number for the gap', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => (index < 15 ? 1.38 : 1.46)))
    const result = resultOf(days, finishOf(playDays(days, [15, 16, 17, 18, 19]), days))

    expect(youPaidOf(1.42)).toBe('You paid $1.42 a coin.')
    expect(planPaidOf(1.38)).toBe('The plan paid $1.38.')
    expect(result.by).toBeCloseTo(gapOf(result.paid, result.planPaid))
    expect(headlineOf({ outcome: 'lost', by: gapOf(1.459, 1.38) })).toBe(
      'You paid 5.7% more than the plan'
    )

    expect(headlineOf({ outcome: 'won', by: gapOf(1.3262, 1.38) })).toBe(
      'You paid 3.9% less than the plan'
    )

    expect(headlineOf({ outcome: 'tie', by: 0, paid: 1.5213, planPaid: 1.5208 })).toBe(
      'A tie: the same price'
    )

    expect(headlineOf({ outcome: 'tie', by: gapOf(1.522, 1.521), paid: 1.522, planPaid: 1.521 }))
      .toBe('A tie: 0.1% apart')

    expect(headlineOf({ outcome: 'tie', by: gapOf(2.0001, 2), paid: 2.0004, planPaid: 2.0001 }))
      .toBe('A tie: the same price')

    expect(headlineOf({ outcome: 'tie', by: gapOf(9999, 10000), paid: 9999, planPaid: 10000 }))
      .toBe('A tie: under 0.1% apart')
  })
})

// The lesson line must be true for every round, so a checker works each claim out again from the
// round's own numbers, the long way.
const meanOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

const SAME = 'You fed on the plan\'s days: nothing to guess.'
const SKILL = /skill|smart|clever|well done|good job|great|you beat/i

const LESSON = new RegExp([
  '^(Prices rose later|Prices fell later',
  '|Prices stayed about level|Prices went up and down)(.*)$'
].join(''))

const TIMING_END = /^, so (waiting|buying early) (won|cost you)\.$/

// What the month's shape meant, with no word on who paid less.
const SHAPE_ENDS = {
  ', so the early days were cheaper.': 'higher',
  ', so the late days were cheaper.': 'lower',
  ', so no part was a sure pick.': 'even',
  ', so no day was a sure pick.': 'mixed'
}

// The headline says the result, so the lesson never says it again.
const RESULT_WORDS = /paid the same|paid what|less per coin|more per coin|cheaper days|pricier days/

const SHAPES = {
  'Prices rose later': 'higher',
  'Prices fell later': 'lower',
  'Prices stayed about level': 'even',
  'Prices went up and down': 'mixed'
}

const sideOf = (first, second) => {
  return second >= first * 1.02 ? 'higher' : second <= first * 0.98 ? 'lower' : 'even'
}

// The second half's average close next to the first's, and the last close next to the first,
// worked out again here. A side is only said when both agree.
const halvesOf = (days) => {
  const first = meanOf(days.slice(0, 15).map((day) => day.close))
  const second = meanOf(days.slice(15).map((day) => day.close))
  const halves = sideOf(first, second)
  const ends = sideOf(days[0].close, days.at(-1).close)

  return halves === ends ? halves : 'mixed'
}

const falsesOf = (days, { buys, planBuys, outcome }) => {
  const line = lessonLineOf({ days, buys, planBuys, outcome })
  const sorted = (list) => [...list].sort((a, b) => a - b).join()
  const words = line.split(' ').length
  const lesson = line.match(LESSON)

  if (SKILL.test(line)) return [`claims skill: ${ line }`]
  if (words > 12) return [`${ words } words: ${ line }`]
  if (line === SAME) {
    return sorted(buys) === sorted(planBuys) ? [] : [`not the same days: ${ line }`]
  }

  const [, start, end] = lesson ?? []
  const timing = end?.match(TIMING_END)
  const shapeEnd = SHAPE_ENDS[end]
  if (!timing && !shapeEnd) return [`unknown line: ${ line }`]

  const [, who, how] = timing ?? []
  const apart = meanOf(buys) - meanOf(planBuys)
  const lean = apart >= 3 ? 'waiting' : apart <= -3 ? 'buying early' : null
  const later = halvesOf(days)
  const cheaperSide = later === 'lower' ? 'waiting' : 'buying early'

  return [
    RESULT_WORDS.test(line) && `says the result again: ${ line }`,
    SHAPES[start] !== later && `says ${ start }, the chart says ${ later }: ${ line }`,
    shapeEnd && shapeEnd !== later && `ends on ${ shapeEnd }, the chart says ${ later }: ${ line }`,
    who && who !== lean && `says ${ who }, buys leaned ${ lean }: ${ line }`,
    who && ['even', 'mixed'].includes(later) && `names timing in a ${ later } month: ${ line }`,
    how === 'won' && who !== cheaperSide && `credits the dearer side: ${ line }`,
    how === 'cost you' && who === cheaperSide && `blames the cheaper side: ${ line }`,
    how === 'won' && outcome !== 'won' && `says won, was ${ outcome }: ${ line }`,
    how === 'cost you' && outcome !== 'lost' && `says lost, was ${ outcome }: ${ line }`
  ].filter(Boolean)
}

const feedOnDays = (picked) => ({ day }) => picked.includes(day)

const STRATEGIES = {
  early: () => feedOnDays([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  late: () => feedOnDays([20, 21, 22, 23, 24, 25, 26, 27, 28, 29]),
  never: () => () => false,
  dips: () => BOTS.dip(),
  bottom: () => BOTS.bottom(),
  chase: () => BOTS.chase(),
  random1: () => randomBot(1),
  random2: () => randomBot(2),
  random3: () => randomBot(3),
  plan: (days) => BOTS.copy(days),
  threeThenWait: () => feedOnDays([5, 6, 7])
}

describe('the lesson line', () => {
  it('is true on 300 random months for every way of buying, in 12 words at most', () => {
    const problems = []
    const kinds = new Set()

    Array.from({ length: 300 }, (_, index) => randomMonth(index + 1)).forEach((days, seed) => {
      Object.entries(STRATEGIES).forEach(([name, make]) => {
        const { round, outcome } = playRound(days, make(days))
        const line = lessonLineOf({ days, ...round, outcome })

        kinds.add(line.replace(LESSON, '$2'))
        falsesOf(days, { ...round, outcome }).forEach((problem) => {
          problems.push(`${ seed } ${ name }: ${ problem }`)
        })
      })
    })

    expect(problems).toEqual([])
    expect(kinds.size).toBe(9)
  })

  it('says waiting won a month that got cheaper', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => 30 - index))
    const { round, outcome } = playRound(days, () => false)

    expect(lessonLineOf({ days, ...round, outcome })).toBe('Prices fell later, so waiting won.')
  })

  it('says what the month meant when timing does not explain the round', () => {
    const dipOf = (index) => (index % 3 === 1 ? -0.05 : 0)
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => 1 + index / 30 + dipOf(index)))
    const dips = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28]
    const { round, outcome } = playRound(days, feedOnDays(dips))

    expect(lessonLineOf({ days, ...round, outcome })).toBe(
      'Prices rose later, so the early days were cheaper.'
    )
  })

  // The tester's month: 0.01824 at the start, 0.01725 at the end (-5.4%), halves within 2%.
  it('does not call a month the same when its first and last prices are 5% apart', () => {
    const humpOf = (index) => (index < 15 ? 0.01824 - index * 0.0001 : 0.0171 + index * 0.00004)
    const closes = Array.from({ length: 30 }, (_, index) => humpOf(index))
    const days = daysFrom([...closes.slice(0, 29), 0.01725])
    const { round, outcome } = playRound(days, feedOnDays([20, 21, 22]))

    expect(lessonLineOf({ days, ...round, outcome })).toMatch(/^Prices went up and down,/)
  })

  it('calls the halves of a stablecoin month about the same', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => 1 - index * 0.0001))
    const { round, outcome } = playRound(days, STRATEGIES.late())

    const line = lessonLineOf({ days, ...round, outcome })

    expect(line).toMatch(/^Prices stayed about level, /)
  })

  it('says copying the plan left nothing to guess', () => {
    const days = randomMonth(4)
    const copied = playRound(days, BOTS.copy(days))

    expect(lessonLineOf({ days, ...copied.round, outcome: copied.outcome })).toBe(SAME)
  })

  // The end card has room for one line on why: 3 or more dollars left for the last day decide
  // the round more than the month's shape, so they are said instead. A round with nothing fed
  // does not count, so it gets no line.
  it('says the left-over dollars instead when 3 or more went in on the last day', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => 30 - index))
    const never = playRound(days, () => false)
    const some = playRound(days, feedOnDays([20, 21, 22, 23, 24, 25]))
    const most = playRound(days, feedOnDays([20, 21, 22, 23, 24, 25, 26, 27, 28]))
    const whyOf = ({ round, ...result }) => endWhyOf({ days, ...round }, { ...result, round })

    expect(whyOf(some)).toBe('4 left-over dollars went in on the last day.')
    expect(whyOf(most)).toBe(lessonLineOf({ days, ...most.round, outcome: most.outcome }))
    expect(whyOf(never)).toBeNull()
  })
})

describe('the first round', () => {
  it('teaches on the first days in a few words, then stops', () => {
    const lines = [
      coachOf({ day: 0, buys: [] }),
      coachOf({ day: 2, buys: [] }),
      coachOf({ day: 3, buys: [3] }),
      coachOf({ day: 6, buys: [3] }),
      coachOf({ day: 12, buys: [3] })
    ]

    expect(lines).toEqual([
      'The plan bought $1. Tap Feed to buy too.',
      'Tap Feed to buy $1 today.',
      'Your dashed line: what you paid per coin.',
      'Lower line pays less per coin. Lower wins.',
      null
    ])

    const wordsOf = (line) => line.split(' ').length

    expect(Math.max(...lines.filter(Boolean).map(wordsOf))).toBeLessThanOrEqual(9)
  })

  it('labels the plan\'s first buy, then the player\'s', () => {
    expect(buyNoteOf({ day: 0, buys: [] })).toEqual({ day: 0, who: 'plan', text: 'Plan bought $1' })
    expect(buyNoteOf({ day: 2, buys: [] })).toBeNull()
    expect(buyNoteOf({ day: 3, buys: [2] })).toEqual({ day: 2, who: 'you', text: 'You bought $1' })
    expect(buyNoteOf({ day: 4, buys: [2] })).toBeNull()
  })
})

describe('the record', () => {
  it('keeps the score with this round in it, ties for nobody but counted as rounds', () => {
    const lost = { outcome: 'lost', paid: 1.088, planPaid: 1 }
    const won = { outcome: 'won', paid: 0.939, planPaid: 1 }
    const tie = { outcome: 'tie', paid: 1, planPaid: 1 }

    const close = (value) => expect.closeTo(value, 9)

    expect(recordAfter({ you: 2, plan: 4 }, lost)).toEqual({
      you: 2,
      plan: 5,
      rounds: 7,
      best: close(-0.088),
      worst: close(-0.088)
    })

    expect(recordAfter(null, won)).toEqual({
      you: 1,
      plan: 0,
      rounds: 1,
      best: close(0.061),
      worst: close(0.061)
    })

    const after = recordAfter(recordAfter(recordAfter(null, won), lost), tie)

    expect(after).toEqual({ you: 1, plan: 1, rounds: 3, best: close(0.061), worst: close(-0.088) })
    expect(scoreOf({ you: 2, plan: 5 })).toBe('You 2, the plan 5')
  })

  it('teaches the maths every round, and what the score means from the sixth round', () => {
    expect(CHEAP_DAYS).toBe('Same $1 buys more coins on cheap days.')
    expect(proofOf({ planPlain: 1.4, planPaid: 1.38, meals: 10 })).toBe(
      'Plain average of the plan\'s 10 days: $1.40, more than it paid.'
    )

    expect(proofOf({ planPlain: 1.0001, planPaid: 1, meals: 10 })).toBe(
      'Plain average of the plan\'s 10 days: $1.00, the same as it paid.'
    )

    expect(proofOf({ planPlain: 1.4, planPaid: 1.38, meals: 10 })).not.toMatch(/1\.38/)

    expect(showsScore({ rounds: 1 })).toBe(false)
    expect(showsScore({ rounds: 2 })).toBe(true)
    expect(showsRecord({ rounds: 5 })).toBe(false)
    expect(showsRecord({ rounds: 6 })).toBe(true)
    expect(recordLineOf({ you: 4, plan: 2 }))
      .toBe('You 4, the plan 2. Who wins a month is mostly luck.')
  })

  it('carries the luck next to any score, and says when a lopsided one is few rounds', () => {
    expect(luckLineOf({ you: 4, plan: 2 })).toBe(LUCK_LINE)
    expect(luckLineOf({ you: 1, plan: 1 })).toBe(LUCK_LINE)
    expect(luckLineOf({ you: 0, plan: 2 })).toBe(LUCK_LINE)
    expect(luckLineOf({ you: 0, plan: 8 })).toBe(
      'You won 0 of 8 so far. That can be luck: 8 rounds are few.'
    )

    expect(luckLineOf({ you: 7, plan: 1 })).toBe(
      'You won 7 of 8 so far. That can be luck: 8 rounds are few.'
    )

    expect(luckLineOf({ you: 2, plan: 30 })).toBe(LUCK_LINE)
    expect(LUCK_LINE.split(' ').length).toBeLessThanOrEqual(8)
  })

  it('says in a few words why a round paid nothing', () => {
    expect(unpaidLineOf('fed')).toBe('Feed 3 or more by hand for a treat.')
    expect(unpaidLineOf('pet')).toBe('This pet paid its treat today. More tomorrow.')
    expect(unpaidLineOf('day')).toBe('No paid plays left today. More tomorrow.')
    expect(unpaidLineOf(null)).toBeNull()
  })

  it('says what the end bought', () => {
    expect(forcedLineOf(3)).toBe('3 meals left, bought today')
    expect(forcedLineOf(1)).toBe('1 meal left, bought today')
    expect(moveOf(0.0321)).toBe('+3.2%')
    expect(moveOf(-0.084)).toBe('-8.4%')
    expect(moveOf(null)).toBe('')
  })

  it('says first when dollars went in on the last day', () => {
    expect(lastDayLineOf({ forced: 0, fed: 10, lastDay: 1 })).toBeNull()
    expect(lastDayLineOf({ forced: 7, fed: 3, lastDay: 7 })).toBe(
      '7 of your 10 dollars were left over, so they went in on the last day. That is one big guess.'
    )

    expect(lastDayLineOf({ forced: 10, fed: 0, lastDay: 10 })).toBe(
      'All 10 dollars went in on the last day: one guess with everything.'
    )

    expect(lastDayLineOf({ forced: 1, fed: 9, lastDay: 1 })).toBe(
      '1 of your 10 dollars was left over, so it went in on the last day. That is one big guess.'
    )
  })

  it('says the plan\'s own days for a coin with fewer than 30', () => {
    expect(planDaysLineOf(25)).toBe('The plan buys on days 1, 3, 6 and so on to 23.')
  })

  it('shows every price of the day so far and both averages, none to come', () => {
    const days = daysFrom([1, 2, 3, 4])
    const round = { day: 1, buys: [0], planBuys: [] }

    expect(shownPricesOf(days, round)).toEqual([1, 2, 1])
  })

  // The tester's round: 1 fed on day 30 and 5 left over, so the chart shows x6 there.
  it('counts every dollar of the last day, as the chart does', () => {
    const days = daysFrom(Array.from({ length: 30 }, (_, index) => 1 + index / 100))
    const fedOn = [0, 5, 9, 29]
    const { round } = playRound(days, ({ day }) => fedOn.includes(day))
    const result = resultOf(days, round)

    expect(result.lastDay).toBe(7)
    expect(lastDayLineOf(result)).toBe(
      '7 of your 10 dollars went in on the last day: 6 left over and 1 you fed. That is one big guess.'
    )
  })

  it('does not count a round with nothing fed, and keeps the score as it was', () => {
    const days = randomMonth(3)
    const { round } = playRound(days, () => false)
    const result = resultOf(days, round)
    const before = { you: 2, plan: 3, rounds: 6, best: 0.04, worst: -0.1 }

    expect(result.counts).toBe(false)
    expect(headlineOf(result)).toBe('This round does not count: you never fed.')
    expect(recordAfter(before, result)).toEqual(before)
    expect(planDaysLineOf()).toBe('The plan buys on days 1, 4, 7 and so on to 28.')
  })

})
