import { describe, expect, it } from 'vitest'
import { longZerosOf } from '@/app/lib/format'
import { BOTS, playRound, randomBot } from '@/app/lib/plan/bots'
import {
  LADDER,
  LADDER_TWO,
  isLadderDone,
  isLadderTwoKey,
  ladderAfter,
  ladderClearLineOf,
  ladderDaysOf,
  ladderLessonOf,
  ladderNumberOf,
  ladderOpenOf,
  ladderReadyLineOf,
  ladderRowsOf,
  ladderStartedOn,
  ladderTwoRowsOf
} from '@/app/lib/plan/ladder'
import { PLAN, gapOf, planDaysOf, printedOf } from '@/app/lib/plan/round'

// Every month's lesson must hold however the month is played, so each one is played many ways:
// random days, all early, all late, only the last day, one day by hand and the rest left over,
// the plan's own days and the cheats that know the month. Each claim is worked out again from
// the prices as printed.

const PRICES = [0.0151, 0.000041, 0.6066, 58.7, 1.002, 4200]

const feedOn = (picked) => ({ day }) => picked.includes(day)

const STRATEGIES = [
  ...Array.from({ length: 40 }, (_, seed) => () => randomBot(seed + 1)),
  () => feedOn([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  () => feedOn([20, 21, 22, 23, 24, 25, 26, 27, 28, 29]),
  () => () => false,
  ...Array.from({ length: PLAN.DAYS }, (_, day) => () => feedOn([day])),
  ...Object.values(BOTS)
]

const playsOf = (days) => STRATEGIES.map((make) => playRound(days, make(days)))

const below = (a, b) => printedOf(a) < printedOf(b)

const isRising = (closes) => {
  const isOverDayBefore = (close, day) => day === 0 || close > closes[day - 1]

  return closes.every(isOverDayBefore)
}

const isFalling = (closes) => {
  const isUnderDayBefore = (close, day) => day === 0 || close < closes[day - 1]

  return closes.every(isUnderDayBefore)
}

const coinsOf = (closes, buys) => buys.reduce((sum, day) => sum + 1 / closes[day], 0)

const PLAN_DAYS = planDaysOf(PLAN.DAYS)

const lowestOf = (values) => Math.min(...values.map(printedOf))

const highestOf = (values) => Math.max(...values.map(printedOf))

// Every day from `from` on is above the day before.
const risesFrom = (closes, from) => isRising(closes.slice(from))

// The days of a proof line: "on day 7" is index 6.
const proofDaysOf = (proof) => [...proof.matchAll(/on day (\d+)/g)].map((found) => found[1] - 1)

// The prices of a proof line, as printed.
const PROOF_PRICE = /\$[\d,]+(?:\.\d+)?/g

const proofPricesOf = (proof) => [...longZerosOf(proof).matchAll(PROOF_PRICE)].map((found) => {
  return Number(found[0].replace(/[$,]/g, ''))
})

const STEP_DAYS = 6

const stepsOf = (closes) => Array.from({ length: PLAN.DAYS / STEP_DAYS }, (_, step) => {
  return closes.slice(step * STEP_DAYS, (step + 1) * STEP_DAYS)
})

// What each month's lesson and proof claim, checked against one play. Returns the problems.
const CHECKS = {
  climb: (closes, play) => [
    !isRising(closes) && 'did not only climb',
    below(play.paid, closes[0]) && 'paid under day 1',
    below(closes.at(-1), play.paid) && 'paid over day 30'
  ],
  crash: (closes, play, proof) => [
    !below(closes.at(-1), play.planPaid) && 'did not end under the plan\'s price',
    proof.includes('you and the plan') && !below(closes.at(-1), play.paid) && 'says under yours',
    !(closes.at(-1) < Math.min(...closes.slice(0, 10))) && 'no crash'
  ],
  roundTrip: (closes, play) => [
    printedOf(closes[0]) !== printedOf(closes.at(-1)) && 'did not end where it started',
    !closes.slice(1, -1).every((close) => close < closes[0]) && 'a day not in the dip',
    !below(play.planPaid, closes[0]) && 'the plan did not pay under the start'
  ],
  spike: (closes) => {
    const top = closes.indexOf(Math.max(...closes))

    return [
      top !== 9 && `top on day ${ top + 1 }`,
      !planDaysOf(PLAN.DAYS).includes(top) && 'the top is not a plan day',
      !below(closes.at(-1), closes[top] * 0.5) && 'did not fade'
    ]
  },
  flat: (closes, play) => [
    Math.max(...closes) / Math.min(...closes) > 1.01 && 'moved over 1%',
    gapOf(play.paid, play.planPaid) >= 0.01 && 'you and the plan 1% apart or more'
  ],
  nearZero: (closes, play) => {
    const planWorth = coinsOf(closes, play.round.planBuys) * closes.at(-1)
    const worth = coinsOf(closes, play.round.buys) * closes.at(-1)

    return [
      !isFalling(closes) && 'did not only fall',
      closes.at(-1) > closes[0] * 0.05 && 'not near zero',
      planWorth >= 10 * 0.5 && 'the plan kept half',
      worth > 10 + 1e-9 && 'yours grew'
    ]
  },
  doubleDip: (closes, play, proof) => {
    const days = proofDaysOf(proof)
    const isDip = (day) => below(closes[day], closes[0] * 0.85)
    const between = closes.slice(days[0] + 1, days[1])

    return [
      days.length !== 2 && 'not two dips',
      !days.every((day) => PLAN_DAYS.includes(day)) && 'a dip day the plan did not buy on',
      !days.every(isDip) && 'a plan buy not in a dip',
      !(highestOf(between) > printedOf(closes[days[0]]) * 1.15) && 'no climb between the dips',
      !proofPricesOf(proof).every((price, at) => price === printedOf(closes[days[at]]))
        && 'proof prices are not the days\' prices'
    ]
  },
  lateDrop: (closes, play, proof) => {
    const calm = closes.slice(0, 22)
    const days = proofDaysOf(proof)
    const planAfter = PLAN_DAYS.filter((day) => day >= 22)
    const isLow = (day) => printedOf(closes[day]) < lowestOf(calm)

    return [
      highestOf(calm) / lowestOf(calm) > 1.01 && 'the first three weeks moved over 1%',
      planAfter.length !== 2 && `the plan had ${ planAfter.length } buys after the drop`,
      String(days) !== String(planAfter) && 'the proof names other days',
      !planAfter.every(isLow) && 'a plan buy after the drop not under every calm day'
    ]
  },
  fakeOut: (closes, play, proof) => {
    const low = closes.indexOf(Math.min(...closes))

    return [
      !(low > 0 && low < 7) && `the dip is on day ${ low + 1 }`,
      !risesFrom(closes, low) && 'not up every day after the dip',
      !below(closes[0], closes.at(-1)) && 'did not end over the start',
      proofDaysOf(proof)[0] !== low && 'the proof names another day'
    ]
  },
  stairs: (closes) => {
    const steps = stepsOf(closes)
    const isFlat = (step) => highestOf(step) / lowestOf(step) <= 1.01
    const isHigher = (step, at) => at === 0 || lowestOf(step) > highestOf(steps[at - 1])

    return [
      !steps.every(isFlat) && 'a step moved over 1%',
      !steps.every(isHigher) && 'a step not over the one before'
    ]
  },
  vee: (closes, play, proof) => {
    const low = closes.indexOf(Math.min(...closes))

    return [
      !(low >= 12 && low <= 17) && `the bottom is on day ${ low + 1 }`,
      !isFalling(closes.slice(0, low + 1)) && 'not straight down',
      !risesFrom(closes, low) && 'not straight up',
      !below(closes[0], closes.at(-1)) && 'did not end past the start',
      proofDaysOf(proof)[0] !== low && 'the proof names another day'
    ]
  },
  oneJump: (closes) => {
    const calm = closes.slice(0, 26)
    const after = closes.slice(26)
    const before = PLAN_DAYS.filter((day) => day < 26)

    return [
      highestOf(calm) / lowestOf(calm) > 1.01 && 'not flat before the jump',
      !(lowestOf(after) > highestOf(calm) * 1.3) && 'no jump',
      before.length !== 9 && `${ before.length } plan buys before the jump`
    ]
  }
}

const MONTHS = [...LADDER, ...LADDER_TWO]

// None of these, ever: the plan does not win most of the time, it does not stop a fall, and
// prices do not go up over time.
const NEVER = [
  /most of the time/i,
  /beats? guessing/i,
  /(?<!not )stops? a fall/i,
  /prices? (always )?go(es)? up/i,
  /over time/i,
  /lucky|skill|smart|clever|well done/i
]

describe('the month ladder', () => {
  it('has two ladders of six months, each a different shape with its own lesson', () => {
    expect(LADDER).toHaveLength(6)
    expect(LADDER_TWO).toHaveLength(6)
    expect(new Set(MONTHS.map((month) => month.key)).size).toBe(12)
    expect(new Set(MONTHS.map((month) => month.lesson)).size).toBe(12)
    expect(new Set(MONTHS.map((month) => month.reward)).size).toBe(12)
    expect(Object.keys(CHECKS)).toEqual(MONTHS.map((month) => month.key))
  })

  it('keeps every lesson true for any play of its month, at any price', () => {
    const problems = MONTHS.flatMap((month) => PRICES.flatMap((price) => {
      const days = ladderDaysOf(month.key, price)
      const closes = days.map((day) => day.close)

      return playsOf(days).flatMap((play, index) => {
        const said = ladderLessonOf(month.key, days, play.round)
        const found = CHECKS[month.key](closes, play, said.proof).filter(Boolean)

        return found.map((problem) => `${ month.key } at ${ price }, play ${ index }: ${ problem }`)
      })
    }))

    expect(problems).toEqual([])
  })

  it('never says the plan wins most of the time, stops a fall or that prices go up', () => {
    const lines = MONTHS.flatMap((month) => {
      const days = ladderDaysOf(month.key, 0.0151)

      return playsOf(days).flatMap((play) => {
        const { lesson, proof } = ladderLessonOf(month.key, days, play.round)

        return [lesson, proof]
      })
    })

    const isBanned = (line) => NEVER.some((pattern) => pattern.test(line))

    expect(lines.filter(isBanned)).toEqual([])
  })

  it('starts each month at the pet\'s price today, as printed', () => {
    MONTHS.forEach((month) => {
      const days = ladderDaysOf(month.key, 0.0151)
      const isPrinted = (day) => printedOf(day.close) === day.close

      expect(days).toHaveLength(PLAN.DAYS)
      expect(days[0].close).toBe(0.0151)
      expect(days.every(isPrinted)).toBe(true)
    })

    expect(ladderDaysOf('nope', 1)).toEqual([])
    expect(ladderDaysOf('climb', 0)).toEqual([])
  })

  it('says the lessons with the round\'s own numbers', () => {
    const days = ladderDaysOf('crash', 0.0151)
    const play = playRound(days, feedOn([0]))
    const { proof } = ladderLessonOf('crash', days, play.round)

    expect(proof).toMatch(/^Day 30: \$0\.00\d+, under what you and the plan paid\.$/)
  })
})

describe('opening and clearing the ladder', () => {
  const DAY = 20000

  it('opens month 1 on the day of the first counted round, then one more a day', () => {
    expect(ladderOpenOf(null, DAY)).toBe(0)

    const ladder = ladderStartedOn(null, DAY)

    expect(ladderStartedOn(ladder, DAY + 3)).toEqual(ladder)
    expect([0, 1, 2, 5, 9].map((after) => ladderOpenOf(ladder, DAY + after))).toEqual([
      1,
      2,
      3,
      6,
      6
    ])
  })

  it('clears a month with one dollar fed by hand, win or lose, and keeps the best edge', () => {
    const days = ladderDaysOf('climb', 0.6)
    const late = playRound(days, feedOn([29]))
    const early = playRound(days, feedOn([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]))
    const never = playRound(days, () => false)
    const start = ladderStartedOn(null, DAY)

    const unplayed = ladderAfter(start, 'climb', never)

    expect(unplayed.cleared).toBe(false)
    expect(ladderClearLineOf('climb', unplayed)).toBe(
      'Feed at least once by hand to clear this month.'
    )

    const lost = ladderAfter(unplayed.ladder, 'climb', late)

    expect(late.outcome).toBe('lost')
    expect(lost.firstClear).toBe(true)
    expect(ladderClearLineOf('climb', lost)).toBe('Month 1 cleared: a snail stamp.')

    const won = ladderAfter(lost.ladder, 'climb', early)

    expect(won.firstClear).toBe(false)
    expect(ladderClearLineOf('climb', won)).toBe('Month 1 is already cleared.')
    expect(won.ladder.months.climb).toMatchObject({ plays: 3, cleared: true })
    expect(won.ladder.months.climb.best.edge).toBeGreaterThan(0)

    const unfed = ladderAfter(won.ladder, 'climb', never)

    expect(ladderClearLineOf('climb', unfed)).toBe('Month 1 is already cleared.')
  })

  it('gives the calendar hat with the sixth month cleared', () => {
    const played = LADDER.reduce((sofar, month) => {
      const days = ladderDaysOf(month.key, 1)

      return ladderAfter(sofar.ladder, month.key, playRound(days, feedOn([3])))
    }, { ladder: ladderStartedOn(null, DAY) })

    expect(played.allCleared).toBe(true)
    expect(ladderClearLineOf('nearZero', played)).toBe(
      'Month 6 cleared: an empty bowl stamp. All six cleared: the calendar hat!'
    )
  })

  it('names a month only once it is cleared, and says when the rest open', () => {
    const days = ladderDaysOf('climb', 1)
    const first = playRound(days, feedOn([29]))
    const { ladder } = ladderAfter(ladderStartedOn(null, DAY), 'climb', first)
    const rows = ladderRowsOf(ladder, DAY + 1)

    expect(rows.map((row) => row.title)).toEqual([
      'Month 1: The slow climb',
      'Month 2',
      'Month 3',
      'Month 4',
      'Month 5',
      'Month 6'
    ])

    expect(rows.map((row) => row.note)).toEqual([
      'Closest: 18.7% more per coin than the plan.',
      'New',
      'Opens tomorrow',
      'Opens in 2 days',
      'Opens in 3 days',
      'Opens in 4 days'
    ])

    expect(ladderRowsOf(null, DAY)[0].note).toBe(
      'Play a round of Beat the plan to open the first month.'
    )

    expect(ladderReadyLineOf('roundTrip', 'POND')).toBe(
      'Made-up month 3 of 6. It starts at POND\'s price today.'
    )
  })
})

describe('the second ladder', () => {
  const DAY = 20000

  const clearAll = (months, start) => months.reduce((sofar, month) => {
    const days = ladderDaysOf(month.key, 1)

    return ladderAfter(sofar.ladder, month.key, playRound(days, feedOn([3])))
  }, { ladder: start })

  it('opens once all six of the first ladder are cleared', () => {
    const first = ladderStartedOn(null, DAY)
    const five = clearAll(LADDER.slice(0, 5), first)
    const six = clearAll(LADDER.slice(5), five.ladder)

    expect(isLadderDone(null)).toBe(false)
    expect(isLadderDone(five.ladder)).toBe(false)
    expect(isLadderDone(six.ladder)).toBe(true)
  })

  it('tells which ladder a key is on and its number', () => {
    expect(ladderNumberOf('climb')).toBe(1)
    expect(ladderNumberOf('doubleDip')).toBe(7)
    expect(ladderNumberOf('oneJump')).toBe(12)
    expect(ladderNumberOf('nope')).toBe(null)
    expect(isLadderTwoKey('vee')).toBe(true)
    expect(isLadderTwoKey('climb')).toBe(false)
  })

  it('numbers its months 7 to 12, names them once cleared and opens one a day', () => {
    const second = ladderStartedOn(null, DAY)
    const days = ladderDaysOf('doubleDip', 1)
    const { ladder } = ladderAfter(second, 'doubleDip', playRound(days, feedOn([6])))
    const rows = ladderTwoRowsOf(ladder, DAY + 1)

    expect(rows.map((row) => row.title)).toEqual([
      'Month 7: The double dip',
      'Month 8',
      'Month 9',
      'Month 10',
      'Month 11',
      'Month 12'
    ])

    expect(rows.map((row) => row.note).slice(1)).toEqual([
      'New',
      'Opens tomorrow',
      'Opens in 2 days',
      'Opens in 3 days',
      'Opens in 4 days'
    ])

    const NOTE = /^(Best|Closest): \d+(\.\d)?% (less|more) per coin than the plan\.$/

    expect(rows[0].note).toMatch(NOTE)
    expect(ladderTwoRowsOf(null, DAY)[0].note).toBe('Clear all six months above to open these.')
    expect(ladderReadyLineOf('vee', 'POND')).toBe(
      'Made-up month 11 of 12. It starts at POND\'s price today.'
    )
  })

  it('says each month cleared with its stamp, and the sundial for all six', () => {
    const second = ladderStartedOn(null, DAY)
    const days = ladderDaysOf('doubleDip', 1)
    const one = ladderAfter(second, 'doubleDip', playRound(days, feedOn([3])))
    const all = clearAll(LADDER_TWO, second)

    expect(ladderClearLineOf('doubleDip', one)).toBe('Month 7 cleared: a wave stamp.')
    expect(all.allCleared).toBe(true)
    expect(ladderClearLineOf('oneJump', all)).toBe(
      'Month 12 cleared: a frog stamp. All six cleared: the sundial!'
    )

    const again = ladderAfter(all.ladder, 'vee', playRound(ladderDaysOf('vee', 1), feedOn([3])))

    expect(ladderClearLineOf('vee', again)).toBe('Month 11 is already cleared.')
  })

  it('keeps the first ladder\'s saved shape: its keys and its months as they were', () => {
    const best = { edge: 0.05, paid: 0.95, planPaid: 1 }
    const saved = { from: DAY, months: { climb: { plays: 2, cleared: true, best } } }

    expect(LADDER.map((month) => month.key)).toEqual([
      'climb',
      'crash',
      'roundTrip',
      'spike',
      'flat',
      'nearZero'
    ])

    expect(ladderRowsOf(saved, DAY)[0].title).toBe('Month 1: The slow climb')
    expect(ladderAfter(saved, 'crash', playRound(ladderDaysOf('crash', 1), feedOn([3]))).ladder)
      .toMatchObject({ from: DAY, months: { climb: { plays: 2, cleared: true } } })
  })
})
