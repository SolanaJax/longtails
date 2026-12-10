import { describe, expect, it } from 'vitest'
import { longZerosOf } from '@/app/lib/format'
import { BOTS, playRound, randomBot } from '@/app/lib/plan/bots'
import { randomMonth, sampleMonthOf } from '@/app/lib/plan/charts'
import { ladderBestOf, ladderDaysOf, ladderLessonOf } from '@/app/lib/plan/ladder'
import { PLAN, gapOf, gapPercentOf, plainAverageOf, resultOf } from '@/app/lib/plan/round'
import {
  NOT_COUNTED,
  headlineOf,
  planPaidOf,
  proofOf,
  rivalHeadlineOf,
  rivalPaidOf,
  youPaidOf
} from '@/app/lib/plan/words'

// Every percent the round prints must be the one a player gets from the prices it prints, with
// a pen: the gap over the plan's price, to one decimal, halves rounding up. The check works in
// whole numbers (BigInt), so it has no float rounding of its own.

const SEEDS = 300

const TINY_PRICES = [0.00000000000064, 0.00000000064, 0.0000000077, 0.00000004321]

const PRICES = [...TINY_PRICES, 0.0000071, 0.000034, 0.0123, 0.07, 0.5, 1, 3.3, 17, 250, 4200]

const NOW = Date.UTC(2026, 11, 4)

const NOTE_WORDS = 8

// "$0.01493" as 1493 over 10^5.
const exactOf = (printed) => {
  const [whole, fraction = ''] = printed.replace(/[$,]/g, '').split('.')

  return { units: BigInt(`${ whole }${ fraction }`), places: fraction.length }
}

const PRICE = /\$[\d,]+(?:\.\d+)?/g

const priceIn = (line) => longZerosOf(line).match(PRICE)[0]

// Two printed prices as whole numbers of the same unit.
const sameUnitsOf = (a, b) => {
  const [x, y] = [exactOf(a), exactOf(b)]
  const places = Math.max(x.places, y.places)
  const scale = (price) => price.units * 10n ** BigInt(places - price.places)

  return [scale(x), scale(y)]
}

// |you - plan| / plan, in tenths of a percent, halves rounding up.
const tenthsOf = (you, plan) => {
  const [a, b] = sameUnitsOf(you, plan)
  const apart = a > b ? a - b : b - a

  return (apart * 2000n + b) / (2n * b)
}

// The percent a pen gets from two printed prices: one decimal, halves rounding up, no ".0" on a
// whole number, and a whole number from 100% up.
const percentText = (you, plan) => {
  const [a, b] = sameUnitsOf(you, plan)
  const apart = a > b ? a - b : b - a
  if (apart >= b) return `${ (apart * 200n + b) / (2n * b) }%`

  const tenths = tenthsOf(you, plan)

  return tenths % 10n === 0n ? `${ tenths / 10n }%` : `${ tenths / 10n }.${ tenths % 10n }%`
}

// Under 0.5% of the plan's price is a tie: 200 * gap < plan.
const isTie = (you, plan) => {
  const [a, b] = sameUnitsOf(you, plan)
  const apart = a > b ? a - b : b - a

  return apart * 200n < b
}

const isBelow = (a, b) => {
  const [x, y] = sameUnitsOf(a, b)

  return x < y
}

const scaled = (days, price) => days.map((day) => ({ ...day, close: day.close * price }))

const monthsOf = (seed, price) => [
  scaled(randomMonth(seed), price),
  sampleMonthOf({ seed, priceUsd: price }, seed % 7, NOW)
]

// A random player most of the time, and each of the bots in turn.
const botOf = (seed, days) => {
  const bots = Object.values(BOTS)
  const pick = seed % (bots.length * 2)

  return pick < bots.length ? bots[pick](days) : randomBot(seed * 31 + 7)
}

const plays = PRICES.flatMap((price) => {
  return Array.from({ length: SEEDS }, (_, index) => index + 1).flatMap((seed) => {
    return monthsOf(seed, price).map((days) => ({
      price,
      days,
      result: playRound(days, botOf(seed, days))
    }))
  })
})

// Printed prices whose gap is an exact half of a tenth (241 / 3856 is 6.25%) or exactly the
// tie line (0.5%), where float noise would round the wrong way. Each pair is played as a round of
// one meal each, at prices from $0.0001 up.
const isEdge = (plan, apart) => {
  const halves = 2000 * apart

  return apart * 200 === plan || (halves % plan === 0 && (halves / plan) % 2 === 1)
}

const bothSides = (plan, apart) => [[plan + apart, plan], [plan - apart, plan]]

const nearPairs = Array.from({ length: 9000 }, (_, index) => index + 1000).flatMap((plan) => {
  return Array.from({ length: 400 }, (_, index) => index + 1)
    .filter((apart) => isEdge(plan, apart))
    .flatMap((apart) => bothSides(plan, apart))
})

// Every half from 0.05% to 299.95%, with plans of 2000 to 8000 so the gaps are whole.
const oddHalves = Array.from({ length: 3000 }, (_, index) => 2 * index + 1)

const widePairs = [2000, 4000, 6000, 8000].flatMap((plan) => {
  return oddHalves.flatMap((halves) => bothSides(plan, halves * plan / 2000))
})

const isPositive = ([you]) => you > 0

const edgePairs = [...nearPairs, ...widePairs].filter(isPositive)

const edgePlays = [1e-7, 1e-6, 1e-4, 1e-3].flatMap((scale) => edgePairs.map(([you, plan]) => {
  const days = [{ close: you * scale }, { close: plan * scale }]
  const round = { buys: [0], planBuys: [1], forced: PLAN.MEALS - 1 }

  return { days, result: { ...resultOf(days, round), round } }
}))

const FLAT_PRICES = Array.from({ length: 520 }, (_, index) => 10 ** (-9 + index / 40))

const wordCount = (line) => line.split(' ').length

// The three prices as the end card prints them side by side, and its proof line.
const cardOf = ({ days, result }) => {
  const { planBuys } = result.round
  const planPlain = plainAverageOf(days, planBuys)
  const beside = [result.paid, result.planPaid, planPlain]
  const proof = proofOf({ planPlain, planPaid: result.planPaid, meals: planBuys.length, beside })

  return {
    you: priceIn(youPaidOf(result.paid, beside)),
    plan: priceIn(planPaidOf(result.planPaid, beside)),
    plain: priceIn(proof),
    proof
  }
}

const decimalsIn = (printed) => printed.split('.')[1]?.length ?? 0

const decimalsProblemsOf = (play) => {
  const { you, plan, plain } = cardOf(play)
  const same = decimalsIn(you) === decimalsIn(plan) && decimalsIn(plan) === decimalsIn(plain)

  return same ? [] : [`${ you }, ${ plan } and ${ plain }`]
}

const headlineProblemsOf = (play) => {
  const { result } = play
  const { you, plan } = cardOf(play)
  const headline = headlineOf(result)
  const side = isBelow(you, plan) ? 'less' : 'more'
  const gapLine = `You paid ${ percentText(you, plan) } ${ side } than the plan`
  const [a, b] = sameUnitsOf(you, plan)
  const shownGap = percentText(you, plan)
  const apart = shownGap === '0%' ? 'under 0.1%' : shownGap
  const tieLine = a === b
    ? 'A tie: the same price'
    : `A tie: ${ apart } apart`

  const playedLine = isTie(you, plan) ? tieLine : gapLine
  const expected = result.counts ? playedLine : NOT_COUNTED

  return headline === expected ? [] : [`${ you } vs ${ plan }: "${ headline }", not "${ expected }"`]
}

// A friend's round on the same days: the headline's percent must follow from the player's and
// the friend's prices as the card prints them, beside each other.
const rivalProblemsOf = (play, index) => {
  const { days, result } = play
  const rival = { label: 'Your friend', paid: playRound(days, randomBot(index + 5)).paid }
  const planPlain = plainAverageOf(days, result.round.planBuys)
  const beside = [result.paid, result.planPaid, rival.paid, planPlain]
  const you = priceIn(youPaidOf(result.paid, beside))
  const friend = priceIn(rivalPaidOf(rival, beside))
  const side = isBelow(you, friend) ? 'less' : 'more'
  const shownGap = percentText(you, friend)
  const apart = shownGap === '0%' ? 'under 0.1%' : shownGap
  const [a, b] = sameUnitsOf(you, friend)
  const tieLine = a === b
    ? 'A tie with your friend: the same price'
    : `A tie with your friend: ${ apart } apart`

  const gapLine = `You paid ${ shownGap } ${ side } than your friend`
  const expected = isTie(you, friend) ? tieLine : gapLine
  const headline = rivalHeadlineOf(result.paid, rival)

  return headline === expected ? [] : [`${ you } vs ${ friend }: "${ headline }", not "${ expected }"`]
}

const bestProblemsOf = (play) => {
  const { you, plan } = cardOf(play)
  const note = ladderBestOf(play.result)
  const percent = percentText(you, plan)
  const gapNote = isBelow(you, plan)
    ? `Best: ${ percent } less per coin than the plan.`
    : `Closest: ${ percent } more per coin than the plan.`

  const expected = isTie(you, plan) ? 'Best: about the same as the plan.' : gapNote

  return [
    note !== expected && `${ you } vs ${ plan }: "${ note }", not "${ expected }"`,
    wordCount(note) > NOTE_WORDS && `"${ note }" is over ${ NOTE_WORDS } words`
  ].filter(Boolean)
}

const proofProblemsOf = (play) => {
  const { plan, plain, proof } = cardOf(play)
  const ending = isBelow(plan, plain) ? 'more than it paid.' : 'the same as it paid.'

  return proof.endsWith(ending) ? [] : [`${ plan } vs plain ${ plain }: "${ proof }"`]
}

describe('every printed percent works out from the printed prices', () => {
  it('plays enough rounds to reach the ties, both sides and the exact halves', () => {
    const outcomes = new Set(plays.map(({ result }) => result.outcome))

    expect(plays.length).toBeGreaterThan(6000)
    expect([...outcomes].sort()).toEqual(['lost', 'tie', 'won'])
  })

  it('the end card headline', () => {
    expect(plays.flatMap(headlineProblemsOf)).toEqual([])
  })

  it('the head-to-head headline against a friend', () => {
    expect(plays.flatMap(rivalProblemsOf)).toEqual([])
  })

  it('the end card headline on exact halves and right on the tie line', () => {
    expect(edgePlays.length).toBeGreaterThan(1000)
    expect(edgePlays.flatMap(headlineProblemsOf)).toEqual([])
  })

  it('the ladder row note, which is also 8 words at most', () => {
    expect([...plays, ...edgePlays].flatMap(bestProblemsOf)).toEqual([])
  })

  it('prints the three prices on the card with the same decimals', () => {
    expect([...plays, ...edgePlays].flatMap(decimalsProblemsOf)).toEqual([])
    expect(youPaidOf(0.01716, [0.01716, 0.0172])).toBe('You paid $0.01716 a coin.')
    expect(planPaidOf(0.0172, [0.01716, 0.0172])).toBe('The plan paid $0.01720.')
    expect(planPaidOf(1820, [1820, 998])).toBe('The plan paid $1,820.00.')
  })

  it('the plain average proof line', () => {
    expect(plays.flatMap(proofProblemsOf)).toEqual([])
  })

  it('the flat month proof', () => {
    const problems = FLAT_PRICES.flatMap((price) => {
      const days = ladderDaysOf('flat', price)
      const round = playRound(days, randomBot(1)).round
      const { proof } = ladderLessonOf('flat', days, round)
      const [top, bottom] = longZerosOf(proof).match(PRICE)
      const shown = proof.match(/([\d.]+)% apart/)[1]
      const expected = percentText(top, bottom)

      return `${ shown }%` === expected ? [] : [`"${ proof }", not ${ expected }`]
    })

    expect(problems).toEqual([])
  })

  // Every price prints 4 significant digits, tiny ones too ($0.0₉7712), so each is off by at
  // most half of its 4th digit: 0.05% of itself. The percent from two printed prices is then
  // off the exact gap by at most 0.1% of their ratio, plus 0.05 for printing one decimal. With 2
  // digits a tiny price was off by up to 5%, and its percent by points.
  it('keeps the printed percent as close to the exact gap on tiny prices as on any other', () => {
    const isCounted = ({ result }) => result.counts !== false
    const problemsOf = ({ price, result }) => {
      const ratio = result.paid / result.planPaid
      const exact = Math.abs(ratio - 1) * 100
      const shown = Number(gapPercentOf(result.by).replace('%', ''))
      const bound = 0.05 + 0.1 * Math.max(1, ratio) + 1e-9

      return Math.abs(shown - exact) <= bound ? [] : [`${ price }: ${ shown }% for ${ exact }%`]
    }

    const isTinyPlay = (play) => TINY_PRICES.includes(play.price)
    const counted = plays.filter(isCounted)

    expect(counted.filter(isTinyPlay).length).toBeGreaterThan(1000)
    expect(counted.flatMap(problemsOf)).toEqual([])
  })

  it('prints a tiny price with 4 significant digits, its zeros counted', () => {
    expect(youPaidOf(0.00000000077123, [0.00000000077123, 0.00000000076021]))
      .toBe('You paid $0.0₉7712 a coin.')

    expect(planPaidOf(0.00000000076021, [0.00000000077123, 0.00000000076021]))
      .toBe('The plan paid $0.0₉7602.')
  })

  it('rounds an exact half up, as a pen does', () => {
    const gap = gapOf(0.004097, 0.003856)

    expect(gapPercentOf(gap)).toBe('6.3%')
    expect(gapOf(1.005, 1)).toBe(0.005)
    expect(gapOf(1.005, 1) < PLAN.TIE_BELOW).toBe(false)
  })

  // The share cards print the same percents (gapPercentOf in plan/round.js).
  it('drops ".0" from a whole percent and prints a whole number from 100% up', () => {
    const cases = [
      [0.06, '6%'],
      [0.0625, '6.3%'],
      [0.0005, '0.1%'],
      [0.0004, '0%'],
      [0.9994, '99.9%'],
      [0.99951, '100%'],
      [1, '100%'],
      [4.6395, '464%'],
      [4.645, '465%'],
      [10.17, '1017%']
    ]

    cases.forEach(([share, text]) => expect(gapPercentOf(share)).toBe(text))
  })

  it('says 28.6% for the tester\'s GLUM round, $0.0192 against the plan\'s $0.01493', () => {
    expect(percentText('$0.0192', '$0.01493')).toBe('28.6%')
    expect(gapPercentOf(gapOf(0.0192, 0.01493))).toBe('28.6%')
  })
})
