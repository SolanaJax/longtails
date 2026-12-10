import { describe, expect, it } from 'vitest'
import { guessValueText, sliderRangeOf } from '@/app/components/school/schoolWords'
import { demoCardsOn } from '@/app/lib/demo'
import {
  LESSONS,
  LESSON_KEYS,
  guessResultOf,
  isRightAnswer,
  lessonOf,
  practiceLessonOf,
  quizOf
} from '@/app/lib/school/lessons'
import { FORMAT, shownNumberOf } from '@/app/lib/school/makers'
import { EXAMPLE_PETS, numberOf, rngOf } from '@/app/lib/school/numbers'
import { REAL_WALLET_DAY, REAL_WALLET_PETS } from '@/app/lib/school/realWallet.fixture'

// A tester's slider took $210,000,000 as right for "$110M becomes $220M", $67.60 for
// "$68.80", 25% for "about 28%" and $14,800 for "about $15,200": the band that counted as right
// was wide, because the answers were not on the slider's stops. A sum the player can work out
// is a choice now, its right option the number its why prints. A slider is left only for an
// estimate, where the answer's own stop is right and a near miss is "close".

const SAMPLE_DAYS = [1, 3, 5, 7, 9, 11, 13]

const utcDayOf = (day) => `2026-12-${ String(day).padStart(2, '0') }`

const petsOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

const HABITATS = [
  ...SAMPLE_DAYS.map((day) => ({ pets: petsOn(day), day: utcDayOf(day) })),
  { pets: REAL_WALLET_PETS, day: REAL_WALLET_DAY },
  { pets: [], day: utcDayOf(1) }
]

const ROUNDS = [0, 1, 2]

const roundsIn = ({ pets, day }) => LESSON_KEYS.flatMap((key) => ROUNDS.flatMap((round) => [
  lessonOf(key, pets, day, round),
  practiceLessonOf(key, pets, day, round)
]))

const quizzesIn = ({ pets, day }) => ROUNDS.map((round) => quizOf(LESSON_KEYS, pets, day, round))

const QUESTIONS = HABITATS.flatMap((habitat) => {
  return [...roundsIn(habitat), ...quizzesIn(habitat)].flatMap((round) => round.questions)
}).flatMap((question) => [question, question.retry]).filter(Boolean)

const isGuess = (question) => question.type === 'guess'

const isWorked = (question) => question.worked === true

const rightOf = (question) => question.options.find((option) => option.key === question.answer)

// The slider's own stops, as the screen draws them (sliderRangeOf), each with its text.
const stopsOf = (question) => {
  const grid = sliderRangeOf(question)
  const onGrid = { ...question.range, step: Math.max(question.range.step ?? 0, grid.step) }
  const count = Math.round((grid.max - grid.min) / grid.step)

  return Array.from({ length: count + 1 }, (_, index) => {
    const value = Number((grid.min + index * grid.step).toPrecision(12))

    return { value, text: guessValueText(value, onGrid) }
  })
}

const ESTIMATES = ['fees.tenTrips', 'time.threeUps']

describe('a sum the player can work out', () => {
  it('is never a slider: only an estimate is', () => {
    const ids = new Set(QUESTIONS.filter(isGuess).map((question) => question.id))

    expect(QUESTIONS.filter(isGuess).length).toBeGreaterThan(20)
    expect([...ids].filter((id) => !ESTIMATES.includes(id))).toEqual([])
  })

  // The tester's four: Size, Trims, Holders and Pools.
  it('is a choice whose right option is the number its why prints, the tester\'s four too', () => {
    const worked = QUESTIONS.filter(isWorked)
    const ids = new Set(worked.map((question) => question.id))

    const problems = worked.flatMap((question) => {
      const right = rightOf(question).text
      const isSameAsRight = (option) => option.key !== question.answer && option.text === right
      const isPrinted = question.why.includes(right)
      const isTwice = question.options.some(isSameAsRight)

      return [
        isPrinted ? null : `${ question.id }: ${ right } not in "${ question.why }"`,
        isTwice ? `${ question.id }: two options read ${ right }` : null
      ].filter(Boolean)
    })

    const testers = ['size.capTimes', 'trims.whatsLeft', 'holders.guessTop', 'pools.sheetSale']

    expect(worked.length).toBeGreaterThan(500)
    expect(testers.filter((id) => !ids.has(id))).toEqual([])
    expect([...new Set(problems)]).toEqual([])
  })
})

describe('an estimate on a slider', () => {
  // Every stop the screen draws: right only on the number the why prints, close inside the
  // band, wrong outside it.
  it('is right only on the number its why prints, and close enough near it', () => {
    const problems = QUESTIONS.filter(isGuess).flatMap((question) => {
      const stops = stopsOf(question).map((stop) => ({
        ...stop,
        result: guessResultOf(question, stop.value)
      }))

      const rights = stops.filter((stop) => stop.result === 'right')
      const isPrinted = (stop) => question.why.includes(stop.text)
      const isLoose = (stop) => stop.result === 'right' && !isPrinted(stop)
      const isUnflagged = (stop) => stop.result !== 'wrong' && !isPrinted(stop) &&
        stop.result !== 'close'

      return [
        rights.length === 1 ? null : `${ question.id }: ${ rights.length } right stops`,
        ...stops.filter(isLoose).map((stop) => `${ question.id }: ${ stop.text } right`),
        ...stops.filter(isUnflagged).map((stop) => `${ question.id }: ${ stop.text } not close`)
      ].filter(Boolean)
    })

    expect([...new Set(problems)]).toEqual([])
  })

  it('says right, close or wrong, and counts close as answered', () => {
    const question = {
      type: 'guess',
      answer: 28,
      within: 3,
      range: { min: 0, max: 100, step: 1, unit: '%' }
    }

    expect(guessResultOf(question, 28)).toBe('right')
    expect(guessResultOf(question, 25)).toBe('close')
    expect(guessResultOf(question, 24)).toBe('wrong')
    expect(guessResultOf(question, null)).toBe('wrong')
    expect(isRightAnswer(question, 25)).toBe(true)
    expect(isRightAnswer(question, 24)).toBe(false)
  })
})

// The tester's PCAT: "$0.000049 to $0.000044" made 11% more coins, where its shown -9.4% makes
// about 10.4%, and the 10% option was wrong. The prices now carry the digits that make the two
// agree, and no wrong option sits within 1.5 points of either.
describe('a share of coins worked from two printed prices', () => {
  const SEEDS = Array.from({ length: 12 }, (_, index) => index)
  const IDS = ['dips.moreCoins', 'chasing.fewerCoins']

  const builtOf = (id) => {
    const [key, name] = id.split('.')
    const make = LESSONS.find((lesson) => lesson.key === key).makers[name]
    const days = [...Array.from({ length: 14 }, (_, index) => index + 1)]

    return days.flatMap((day) => SEEDS.map((seed) => {
      const pets = petsOn(day)
      const rng = rngOf(`${ id }|${ day }|${ seed }`)

      return { pets, question: make(pets, utcDayOf(day), { rng }) }
    })).filter(({ question }) => question !== null)
  }

  const shownMoveOf = (pet) => shownNumberOf(FORMAT.change(numberOf(pet, 'change24h')))

  // More coins after a fall, fewer after a rise: the share the shown move gives.
  const trueShareOf = (move) => Math.abs(1 / (1 + move / 100) - 1) * 100

  it.each(IDS)('%s agrees with the shown move, with no wrong option near either', (id) => {
    const built = builtOf(id)

    const problems = built.flatMap(({ pets, question }) => {
      const pet = [...pets, ...EXAMPLE_PETS].find((one) => one.address === question.fact.mint)
      const truth = trueShareOf(shownMoveOf(pet))
      const printed = shownNumberOf(rightOf(question).text)
      const isWrong = (option) => option.key !== question.answer
      const isNear = (option) => {
        const value = shownNumberOf(option.text)

        return Math.abs(value - printed) < 1.5 || Math.abs(value - truth) < 1.5
      }

      const near = question.options.filter(isWrong).filter(isNear)
      const agrees = Math.round(truth) === Math.round(printed)

      return [
        agrees ? null : `${ pet.symbol }: ${ printed } vs ${ truth }`,
        ...near.map((option) => `${ pet.symbol }: ${ option.text } near ${ printed }`)
      ].filter(Boolean)
    })

    expect(built.length).toBeGreaterThan(50)
    expect([...new Set(problems)]).toEqual([])
  })
})

// After a stopped round "Try again" said "New numbers this time" and often showed the same
// ones: 117 of 2,402 questions with numbers. A round after another asks them about other pets,
// and a maker that can't be is asked only when nothing else is left: a lesson whose only idea
// question about a coin fits one pet (Energy's usual day), or a sum only one pet can take. The
// fixed idea questions ("A coin is up 60% today...") name no coin and are left out here.
describe('a round after another', () => {
  const textOf = (question) => {
    const options = (question.options ?? []).map((option) => option.text ?? option.mint)
    const notes = (question.options ?? []).map((option) => option.note ?? '')

    return [question.prompt, question.clue, ...options, ...notes].join(' | ')
  }

  const hasCoinNumbers = (question) => {
    return question.fact?.rule !== 'constant' && /\d/.test(textOf(question))
  }

  it('shows other numbers in almost every question about a coin that has them', () => {
    const builds = [lessonOf, practiceLessonOf]

    const pairs = HABITATS.flatMap(({ pets, day }) => LESSON_KEYS.flatMap((key) => {
      return builds.flatMap((build) => [0, 1, 2].map((round) => [
        build(key, pets, day, round).questions,
        build(key, pets, day, round + 1).questions
      ]))
    }))

    const asked = pairs.flatMap(([before, after]) => {
      const seen = new Set(before.map(textOf))

      return after.filter(hasCoinNumbers).map((question) => seen.has(textOf(question)))
    })

    const repeats = asked.filter(Boolean).length

    expect(asked.length).toBeGreaterThan(1000)

    // About 1% now, from about 5% before.
    expect(repeats / asked.length).toBeLessThan(0.015)
  }, 120_000)
})

// Pools, Holders, Keys, Ghosts and Energy's trade questions listed the numbers and stopped. One
// short line now names the right one and the rule.
describe('a comparison\'s why', () => {
  const IDS = [
    'energy.moreMoney',
    'energy.biggerTrades',
    'pools.most',
    'pools.movedMost',
    'holders.moreTop',
    'holders.mostOutside',
    'keys.whichFreeze',
    'keys.whichMint',
    'ghosts.nobody'
  ]

  const nameOfMint = (pets, mint) => {
    return [...pets, ...EXAMPLE_PETS].find((pet) => pet.address === mint)?.symbol ?? null
  }

  it('ends on one line of 18 words at most that names the right one', () => {
    const asked = HABITATS.flatMap(({ pets, day }) => {
      return roundsIn({ pets, day }).flatMap((round) => round.questions).map((question) => {
        return { pets, question }
      })
    }).filter(({ question }) => IDS.includes(question.id))

    const problems = asked.flatMap(({ pets, question }) => {
      const sentences = question.why.split(/(?<=\.) /)
      const verdict = sentences.at(-1)
      const words = verdict.split(/\s+/).length
      const name = nameOfMint(pets, question.answer)

      return [
        sentences.length >= 2 ? null : `${ question.id }: one sentence "${ question.why }"`,
        words <= 18 ? null : `${ question.id }: ${ words } words "${ verdict }"`,
        verdict.startsWith(name) ? null : `${ question.id }: "${ verdict }" does not name ${ name }`
      ].filter(Boolean)
    })

    expect(new Set(asked.map(({ question }) => question.id)).size).toBe(IDS.length)
    expect([...new Set(problems)]).toEqual([])
  }, 120_000)
})
