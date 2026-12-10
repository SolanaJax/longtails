import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { LESSON_KEYS, lessonOf, practiceLessonOf, quizOf } from '@/app/lib/school/lessons'
import { REAL_WALLET_DAY, REAL_WALLET_PETS } from '@/app/lib/school/realWallet.fixture'

// A player can learn to pick the longest option, or the only one with a reason after a colon,
// without reading the question. These read every choice the school builds: lessons, practice
// and quizzes, on the 12 sample days and the real wallet, over many rounds.

const ROUNDS = 8
const QUIZ_ROUNDS = 12

// At most this share of makers may have the right option as the longest in most of their
// questions, and at most this share of built questions. Some right answers are longest by
// nature, so not zero.
const LONGEST_MAKERS_AT_MOST = 0.4

const sampleDayOf = (index) => ({
  pets: Object.values(demoCardsOn(index + 1)).map((card) => card.state),
  day: `2026-12-${ String(index + 1).padStart(2, '0') }`
})

const HABITATS = [
  ...Array.from({ length: 12 }, (_, index) => sampleDayOf(index)),
  { pets: REAL_WALLET_PETS, day: REAL_WALLET_DAY }
]

const roundsOf = (count) => Array.from({ length: count }, (_, round) => round)

const lessonQuestionsOf = ({ pets, day }) => {
  return LESSON_KEYS.flatMap((key) => roundsOf(ROUNDS).flatMap((round) => [
    ...lessonOf(key, pets, day, round).questions,
    ...practiceLessonOf(key, pets, day, round).questions
  ]))
}

const quizQuestionsOf = ({ pets, day }) => {
  return roundsOf(QUIZ_ROUNDS).flatMap((round) => quizOf(LESSON_KEYS, pets, day, round).questions)
}

const hasText = (option) => typeof option.text === 'string'

const isTextChoice = (question) => {
  return Array.isArray(question.options) && question.options.every(hasText)
}

const textOf = (option) => option.text

const choiceOf = (question) => {
  const isRight = (option) => option.key === question.answer
  const isWrong = (option) => option.key !== question.answer
  const right = question.options.find(isRight)
  if (!right) return null

  const wrong = question.options.filter(isWrong).map(textOf)

  return { id: question.id, right: right.text, wrong }
}

const keyOf = (choice) => [choice.id, choice.right, ...choice.wrong].join('#')

// One of each built choice: the same question built twice counts once.
const choicesOf = (habitats) => {
  const questions = habitats.flatMap((habitat) => [
    ...lessonQuestionsOf(habitat),
    ...quizQuestionsOf(habitat)
  ])

  const choices = questions.filter(isTextChoice).map(choiceOf).filter(Boolean)
  const unique = new Map(choices.map((choice) => [keyOf(choice), choice]))

  return [...unique.values()]
}

const CHOICES = choicesOf(HABITATS)

const isLongest = ({ right, wrong }) => {
  const isShorter = (text) => text.length < right.length

  return wrong.every(isShorter)
}

const hasReason = (text) => text.includes(': ')

const hasLoneReason = ({ right, wrong }) => {
  const lacksReason = (text) => !hasReason(text)

  return hasReason(right) && wrong.some(lacksReason)
}

const byMaker = (choices) => {
  const makers = new Map()

  choices.forEach((choice) => {
    makers.set(choice.id, [...(makers.get(choice.id) ?? []), choice])
  })

  return [...makers.values()]
}

const mostlyLongest = (choices) => choices.filter(isLongest).length > choices.length / 2

const longestShareOf = (makers) => makers.filter(mostlyLongest).length / makers.length

// Options in words only, no numbers: the idea questions. Their texts are fixed, so a maker's
// right option is the longest every time or never.
const isInWords = ({ right, wrong }) => !/[0-9]/.test([right, ...wrong].join(' '))

// Options that are a number each: "$42K", "3.8%", "4", "$96.20".
const NUMBER_TEXT = /^[<+-]?\$?\d[\d,]*(\.\d+)?[KMBT]?%?$/

const isInNumbers = ({ right, wrong }) => [right, ...wrong].every((text) => NUMBER_TEXT.test(text))

// A number maker is judged once it has built this many choices.
const NUMBER_MAKER_CHOICES_FROM = 10

describe('choice options', () => {
  it('builds many choices to read', () => {
    expect(CHOICES.length).toBeGreaterThan(1000)
    expect(byMaker(CHOICES).length).toBeGreaterThan(50)
    expect(byMaker(CHOICES.filter(isInWords)).length).toBeGreaterThan(25)
  })

  it('makes the right option the longest in no more than about 40% of makers', () => {
    expect(longestShareOf(byMaker(CHOICES))).toBeLessThanOrEqual(LONGEST_MAKERS_AT_MOST)
  })

  it('makes the right option the longest in no more than about 40% of word-only makers', () => {
    expect(longestShareOf(byMaker(CHOICES.filter(isInWords))))
      .toBeLessThanOrEqual(LONGEST_MAKERS_AT_MOST)
  })

  it('makes the right option the longest in no more than about 40% of built questions', () => {
    const share = CHOICES.filter(isLongest).length / CHOICES.length

    expect(share).toBeLessThanOrEqual(LONGEST_MAKERS_AT_MOST)
  })

  it('gives the wrong options a reason after a colon when the right one has one', () => {
    expect(CHOICES.filter(hasLoneReason)).toEqual([])
  })

  // A choice of three numbers prints them alike, so the right one is not the one with more
  // digits: "$419.9K" next to "$4.199M" and "$41.99K", not "$4.2M" and "$42K".
  it('never makes the right number the longest in most choices of a number maker', () => {
    const makers = byMaker(CHOICES.filter(isInNumbers))
    const isOften = (choices) => choices.length >= NUMBER_MAKER_CHOICES_FROM
    const longest = makers.filter(isOften).filter(mostlyLongest).map(([choice]) => choice.id)

    expect(makers.filter(isOften).length).toBeGreaterThan(10)
    expect(longest).toEqual([])
  })
})
