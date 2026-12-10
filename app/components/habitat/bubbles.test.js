import { describe, expect, it } from 'vitest'
import {
  MAX_BUBBLES,
  MAX_CHECKUPS,
  WALK_ME,
  bubbleOf,
  pickBubbles
} from '@/app/components/habitat/bubbles'

const CHECK_ME = 'I feel off. Check me?'

const petOf = (address, fields = {}, { mealDue = false, news = null } = {}) => ({
  state: {
    address,
    mood: 'calm',
    conditions: [],
    stage: 'adult',
    holding: { valueUsd: 10 },
    ...fields
  },
  mealDue,
  news
})

const wordsOf = (spots, mint) => spots.get(mint).bubble?.words ?? null

const SAD = { mood: 'sad' }
const WRECKED = { mood: 'devastated' }
const HUNGRY = { appetite: { level: 'hungry' } }
const FULL = { appetite: { level: 'full' } }
const THIN = { conditions: ['thin'] }
const WORRIED = { mood: 'worried' }
const NEWS = { conditions: ['news'] }

describe('bubbleOf', () => {
  it('puts trouble before a meal that is due', () => {
    expect(bubbleOf(petOf('a', SAD, { mealDue: true })).words).toBe('Rough day')
    expect(bubbleOf(petOf('a', {}, { mealDue: true })).words).toBe('Meal time')
  })

  it('lets free play news speak over calm things, but marks money and trouble', () => {
    expect(bubbleOf(petOf('a', NEWS, { news: 'guess' })).words).toBe('Guess is in!')
    expect(bubbleOf(petOf('a', {}, { news: 'level' })).words).toBe('Level up!')
    expect(bubbleOf(petOf('a', SAD, { news: 'guess' }))).toMatchObject({
      words: 'Rough day',
      mark: true
    })
  })

  it('never asks for food or a sale because of a price move', () => {
    expect(bubbleOf(petOf('a', HUNGRY))).toBe(null)
    expect(bubbleOf(petOf('a', FULL))).toBe(null)
    expect(bubbleOf(petOf('a', { ...HUNGRY, ...WORRIED })).words).toBe('Bit worried')
    expect(bubbleOf(petOf('a', HUNGRY, { mealDue: true })).words).toBe('Meal time')
  })

  it('says its pools are draining only while the Next button is about it', () => {
    expect(bubbleOf(petOf('a', THIN)).words).toBe('My pools are draining')
    expect(bubbleOf({ ...petOf('a', THIN), poolsTold: false })).toBe(null)
    expect(bubbleOf({ ...petOf('a', { ...THIN, ...SAD }), poolsTold: false }).words)
      .toBe('Rough day')
  })

  it('says nothing for a calm pet', () => {
    expect(bubbleOf(petOf('a'))).toBe(null)
  })
})

describe('pickBubbles', () => {
  it('lets at most three speak, most important first, with no dot for a bad day', () => {
    const pets = [
      petOf('news', NEWS),
      petOf('thin', THIN),
      petOf('sad', SAD),
      petOf('wrecked', WRECKED),
      petOf('worried', WORRIED)
    ]

    const spots = pickBubbles(pets)
    const speaking = pets.filter((pet) => spots.get(pet.state.address).bubble)

    expect(speaking).toHaveLength(MAX_BUBBLES)
    expect(wordsOf(spots, 'wrecked')).toBe('Wrecked')
    expect(wordsOf(spots, 'sad')).toBe('Rough day')
    expect(wordsOf(spots, 'thin')).toBe('My pools are draining')
    expect(spots.get('news')).toEqual({ bubble: null, dot: false })
    expect(spots.get('worried')).toEqual({ bubble: null, dot: false })
  })

  it('says one thing once, on the bigger bag, with dots on the other unwell pets', () => {
    const pets = [
      petOf('small', { ...THIN, holding: { valueUsd: 5 } }),
      petOf('big', { ...THIN, holding: { valueUsd: 500 } }),
      petOf('mid', { ...THIN, holding: { valueUsd: 50 } })
    ]

    const spots = pickBubbles(pets)

    expect(wordsOf(spots, 'big')).toBe('My pools are draining')
    expect(spots.get('small').dot).toBe(true)
    expect(spots.get('mid').dot).toBe(true)
  })

  it('never dots a pet that only has a bad day', () => {
    const pets = ['a', 'b', 'c'].map((mint) => petOf(mint, SAD))
    const spots = pickBubbles(pets)
    const dotted = pets.filter((pet) => spots.get(pet.state.address).dot)

    expect(dotted).toHaveLength(0)
  })

  it('keeps calm pets quiet and dot free', () => {
    expect(pickBubbles([petOf('calm')]).get('calm')).toEqual({ bubble: null, dot: false })
  })

  it('gives a new player only the pointer', () => {
    const pets = [petOf('first'), petOf('thin', THIN), petOf('worried', WORRIED)]
    const spots = pickBubbles(pets, { pointerMint: 'first' })

    expect(spots.get('first').bubble).toBe(WALK_ME)
    expect(spots.get('thin')).toEqual({ bubble: null, dot: true })
    expect(spots.get('worried')).toEqual({ bubble: null, dot: false })
  })

  it('lets one pet ask for a quiz, with trouble still said', () => {
    const quizzer = (address, fields = {}) => petOf(address, fields, { news: 'quiz' })
    const pets = [quizzer('a'), quizzer('b'), quizzer('c'), quizzer('sad', SAD)]
    const spots = pickBubbles(pets)

    expect(wordsOf(spots, 'sad')).toBe('Rough day')
    expect(wordsOf(spots, 'a')).toBe('Quiz me?')
    expect(spots.get('b')).toEqual({ bubble: null, dot: false })
    expect(spots.get('c')).toEqual({ bubble: null, dot: false })
  })

  it('keeps one seat for free play when trouble would fill all three', () => {
    const pets = [
      petOf('sad', SAD),
      petOf('wrecked', WRECKED),
      petOf('thin', THIN),
      petOf('asks', {}, { news: 'quiz' })
    ]

    const spots = pickBubbles(pets)

    expect(wordsOf(spots, 'asks')).toBe('Quiz me?')
    expect(wordsOf(spots, 'thin')).toBe('My pools are draining')
    expect(wordsOf(spots, 'wrecked')).toBe('Wrecked')
    expect(spots.get('sad')).toEqual({ bubble: null, dot: false })
  })

  it('lets a meal that is due and a quiz ask not fight: the Next pet asks', () => {
    const pets = [
      petOf('sad', SAD),
      petOf('wrecked', WRECKED),
      petOf('thin', THIN),
      petOf('meal', {}, { mealDue: true }),
      petOf('asks', {}, { news: 'quiz' })
    ]

    const quizFirst = pickBubbles(pets)
    const mealFirst = pickBubbles(pets, { nextMint: 'meal' })
    const troubleSaid = (spots) => ['sad', 'wrecked', 'thin'].filter((mint) => wordsOf(spots, mint))

    expect(wordsOf(quizFirst, 'asks')).toBe('Quiz me?')
    expect(wordsOf(quizFirst, 'meal')).toBeNull()
    expect(wordsOf(mealFirst, 'meal')).toBe('Meal time')
    expect(wordsOf(mealFirst, 'asks')).toBeNull()
    expect(troubleSaid(mealFirst)).toHaveLength(2)
  })

  it('keeps a money bubble unmarked when the pet only wants a quiz', () => {
    expect(bubbleOf(petOf('a', SAD, { news: 'quiz' }))).toEqual(
      expect.not.objectContaining({ mark: true })
    )
  })

  it('puts red dots on three unwell pets at most, big bags first', () => {
    const thin = (address, valueUsd) => petOf(address, { ...THIN, holding: { valueUsd } })
    const pets = [10, 20, 30, 40, 50, 60, 70].map((value) => thin(`p${ value }`, value))
    const spots = pickBubbles(pets)
    const dotted = pets.map((pet) => pet.state.address).filter((mint) => spots.get(mint).dot)

    expect(wordsOf(spots, 'p70')).toBe('My pools are draining')
    expect(dotted).toEqual(['p40', 'p50', 'p60'])
  })
})

describe('a pet whose check-up question waits', () => {
  const waiting = (fields) => ({ ...petOf('a', fields), checkupWords: CHECK_ME })

  it('says only that something is off, never what', () => {
    expect(bubbleOf(waiting(THIN)).words).toBe(CHECK_ME)
    expect(bubbleOf(waiting(SAD)).words).toBe(CHECK_ME)
    expect(bubbleOf(petOf('a', THIN)).words).toBe('My pools are draining')
  })

  it('keeps a meal that is due and free play news', () => {
    expect(bubbleOf({ ...petOf('a', {}, { mealDue: true }), checkupWords: CHECK_ME }).words)
      .toBe('Meal time')

    expect(bubbleOf(waiting({ ...THIN, ...NEWS })).words).toBe(CHECK_ME)
    expect(bubbleOf({ ...petOf('a', THIN, { news: 'guess' }), checkupWords: CHECK_ME }))
      .toMatchObject({ words: CHECK_ME, mark: true })
  })

  it('still asks with no trouble of its own to name', () => {
    const sick = { appetite: { level: 'sick', reason: 'Too sick to eat.' } }

    expect(bubbleOf(petOf('a', sick))).toBeNull()
    expect(bubbleOf(waiting(sick))).toMatchObject({ words: CHECK_ME, trouble: true })
  })
})

// One habitat with `count` open check-ups (small bags, so they do not win on size), a quiz ask,
// two unwell pets that wait their turn and a wrecked one.
const CHECK_LINES = ['Line one. Check me?', 'Line two. Check me?', 'Line three. Check me?']

const habitatOf = (count) => [
  ...CHECK_LINES.slice(0, count).map((words, index) => ({
    ...petOf(`check${ index }`, { ...THIN, holding: { valueUsd: 1 } }),
    checkupWords: words
  })),
  petOf('asks', {}, { news: 'quiz' }),
  petOf('waits', { ...THIN, holding: { valueUsd: 100 } }),
  petOf('waits2', { ...THIN, holding: { valueUsd: 50 } }),
  petOf('wrecked', WRECKED)
]

const speakersOf = (spots) => [...spots].filter(([, spot]) => spot.bubble).map(([mint]) => mint)

const dottedOf = (spots) => [...spots].filter(([, spot]) => spot.dot).map(([mint]) => mint)

describe('pickBubbles with check-ups and an ask', () => {
  it('with no check-up: the ask, then the most important, a dot on the unwell one left', () => {
    const spots = pickBubbles(habitatOf(0))

    expect(speakersOf(spots)).toEqual(['asks', 'waits', 'wrecked'])
    expect(dottedOf(spots)).toEqual(['waits2'])
  })

  it('with one check-up: it speaks first, then the ask, then one more', () => {
    const spots = pickBubbles(habitatOf(1))

    expect(speakersOf(spots)).toEqual(['check0', 'asks', 'waits'])
    expect(wordsOf(spots, 'check0')).toBe(CHECK_LINES[0])
    expect(dottedOf(spots)).toEqual(['waits2'])
  })

  it('with three check-ups: each speaks in its own words, the ask too, dots on the unwell', () => {
    const spots = pickBubbles(habitatOf(MAX_CHECKUPS))

    expect(speakersOf(spots)).toEqual(['check0', 'check1', 'check2', 'asks'])
    expect(CHECK_LINES.map((line, index) => wordsOf(spots, `check${ index }`))).toEqual(CHECK_LINES)
    expect(dottedOf(spots)).toEqual(['waits', 'waits2'])
    expect(spots.get('wrecked')).toEqual({ bubble: null, dot: false })
  })

  it('lets each check-up speak even when two say the same words', () => {
    const pets = ['a', 'b', 'c'].map((mint) => ({ ...petOf(mint, THIN), checkupWords: CHECK_ME }))
    const spots = pickBubbles(pets)

    expect(speakersOf(spots)).toEqual(['a', 'b', 'c'])
  })

  it('dots a fourth check-up that waits its turn', () => {
    const pets = ['a', 'b', 'c', 'd'].map((mint, index) => ({
      ...petOf(mint, { ...THIN, holding: { valueUsd: 10 - index } }),
      checkupWords: CHECK_ME
    }))

    const spots = pickBubbles(pets)

    expect(speakersOf(spots)).toEqual(['a', 'b', 'c'])
    expect(dottedOf(spots)).toEqual(['d'])
  })
})
