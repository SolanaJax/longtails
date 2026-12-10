import { describe, expect, it } from 'vitest'
import {
  answerNeed,
  careOf,
  isCalling,
  isCareRecord,
  isUnlistedCard,
  keyOf,
  livePetsOf,
  liveStateOf,
  parseBook,
  withNewPets
} from '@/app/lib/care/book'
import { readBook, writeBook } from '@/app/lib/care/store'
import { DAY, HOUR } from '@/app/lib/format'
import { newCareRecord } from '@/app/lib/pet/care'

const NOW = Date.UTC(2026, 11, 4, 12)

const petState = (overrides = {}) => ({
  address: 'a',
  stage: 'adult',
  mood: 'calm',
  conditions: [],
  health: 100,
  vitals: [],
  holding: { address: 'a', amount: 1, valueUsd: 5, acquiredAt: null },
  ...overrides
})

describe('parseBook', () => {
  it('drops broken records one by one', () => {
    const good = newCareRecord(NOW)
    const text = JSON.stringify({ a: good, b: { bond: -1 }, c: 'nope' })

    expect(parseBook(text)).toEqual({ a: good })
  })

  it('reads a record saved with a check-in streak as days together, with no cap on the bond', () => {
    const { daysTogether, ...rest } = newCareRecord(NOW)
    const old = { ...rest, bond: 140, streak: 4 }

    expect(daysTogether).toBe(0)
    expect(parseBook(JSON.stringify({ a: old }))).toEqual({
      a: { ...rest, bond: 140, daysTogether: 4 }
    })
  })

  it('survives broken or missing storage', () => {
    expect(parseBook('{not json')).toEqual({})
    expect(parseBook(null)).toEqual({})
    expect(parseBook('[1,2]')).toEqual({})
  })

  it('checks every field of a record', () => {
    expect(isCareRecord(newCareRecord(NOW))).toBe(true)
    expect(isCareRecord({ ...newCareRecord(NOW), lastCheckInDay: 'monday' })).toBe(false)
    expect(isCareRecord(null)).toBe(false)
  })
})

describe('withNewPets', () => {
  it('adds records only for new mints', () => {
    const book = { a: newCareRecord(NOW - DAY) }
    const next = withNewPets(book, ['a', 'b'], NOW)

    expect(next.a).toBe(book.a)
    expect(next.b.firstSeenAt).toBe(NOW)
  })

  it('returns the same book when nothing is new', () => {
    const book = { a: newCareRecord(NOW) }

    expect(withNewPets(book, ['a'], NOW)).toBe(book)
  })
})

describe('answerNeed', () => {
  it('records the answer without touching other pets', () => {
    const book = { a: newCareRecord(NOW), b: newCareRecord(NOW) }
    const next = answerNeed(book, 'a', 'greet', NOW + 1000)

    expect(next.b).toBe(book.b)
    expect(next.a).not.toEqual(book.a)
  })
})

describe('liveStateOf', () => {
  it('ages a held pet from the first time this device saw it', () => {
    const record = newCareRecord(NOW - 200 * DAY)

    expect(liveStateOf(petState(), record, NOW).stage).toBe('elder')
  })

  it('keeps the stage when the purchase date is known, for ghosts and lone tokens', () => {
    const record = newCareRecord(NOW - 40 * DAY)
    const bought = petState({ holding: { ...petState().holding, acquiredAt: NOW } })
    const ghost = petState({ stage: 'ghost' })
    const alone = petState({ stage: 'adult', holding: null })

    expect(liveStateOf(bought, record, NOW)).toBe(bought)
    expect(liveStateOf(ghost, record, NOW)).toBe(ghost)
    expect(liveStateOf(alone, record, NOW)).toBe(alone)
    expect(liveStateOf(petState(), null, NOW)).toEqual(petState())
  })

  it('never makes a pet younger than the server says', () => {
    const adult = petState({ stage: 'adult' })
    const seenToday = newCareRecord(NOW)
    const seenLongAgo = newCareRecord(NOW - 200 * DAY)

    expect(liveStateOf(adult, seenToday, NOW)).toBe(adult)
    expect(liveStateOf(adult, seenLongAgo, NOW).stage).toBe('elder')
    expect(liveStateOf(petState(), seenToday, NOW).stage).toBe('adult')
  })
})

describe('isCalling', () => {
  const petWith = (...kinds) => ({ care: { needs: kinds.map((kind) => ({ kind })) } })

  it('is true for a pet in trouble that nobody has answered today', () => {
    expect(isCalling(petWith('greet', 'checkup'))).toBe(true)
    expect(isCalling(petWith('comfort'))).toBe(true)
  })

  it('is false for a friendly hello or no needs at all', () => {
    expect(isCalling(petWith('greet', 'rest', 'celebrate'))).toBe(false)
    expect(isCalling(petWith())).toBe(false)
  })
})

describe('careOf and livePetsOf', () => {
  it('has no needs before the browser knows the time', () => {
    expect(careOf(petState(), newCareRecord(NOW), null)).toEqual({
      needs: [],
      sulking: false,
      record: null
    })
  })

  it('pairs every card with its live state and care, in order', () => {
    const cards = [{ state: petState({ address: 'a' }) }, { state: petState({ address: 'b' }) }]
    const book = { a: newCareRecord(NOW) }
    const pets = livePetsOf({ cards, book, now: NOW })

    expect(pets.map((pet) => pet.state.address)).toEqual(['a', 'b'])
    expect(pets[0].care.record).toBe(book.a)
    expect(pets[1].care.record).toBe(null)
  })

  it('asks for a planned meal only while the bowl has a dollar in it', () => {
    const peckish = petState({ appetite: { level: 'peckish', reason: 'Down 14% today.' } })
    const record = { ...newCareRecord(NOW), lastCheckInDay: '2026-12-04' }
    const plan = { amountUsd: 5, every: 'day', startAt: NOW - HOUR }
    const meals = { plan, log: [], earlier: { meals: 0, fedUsd: 0, tokens: 0 } }
    const kindsWith = (bowlUsd, mealRecord = meals) => {
      return careOf(peckish, record, NOW, mealRecord, bowlUsd).needs.map((need) => need.kind)
    }

    expect(kindsWith(20)).toContain('meal')
    expect(kindsWith(null)).toContain('meal')
    expect(kindsWith(0.5)).not.toContain('meal')
    expect(kindsWith(20, null)).not.toContain('meal')
    expect(kindsWith(0, { ...meals, plan: { ...plan, pretend: true } })).toContain('meal')
  })

  it('hands each pet its meal record', () => {
    const cards = [{ state: petState({ address: 'a' }) }]
    const meals = { a: { plan: null, log: [], earlier: { meals: 0, fedUsd: 0, tokens: 0 } } }
    const [pet] = livePetsOf({ cards, book: {}, meals, now: NOW })

    expect(pet.meals).toBe(meals.a)
  })
})

describe('isCalling a sick pet at meal time', () => {
  it('counts a meal to skip as calling', () => {
    expect(isCalling({ care: { needs: [{ kind: 'skip' }] } })).toBe(true)
  })
})

describe('store', () => {
  it('falls back to memory when there is no localStorage', () => {
    const book = { a: newCareRecord(NOW) }
    writeBook('test-scope', book)

    expect(readBook('test-scope')).toEqual(book)
    expect(readBook('test-scope')).toBe(readBook('test-scope'))
    expect(keyOf('test-scope')).toBe('longtails:care:test-scope')
  })
})

describe('isUnlistedCard', () => {
  it('finds the flag on the card, its state or its snapshot', () => {
    expect(isUnlistedCard({ listed: false, state: {} })).toBe(true)
    expect(isUnlistedCard({ state: { listed: false } })).toBe(true)
    expect(isUnlistedCard({ state: {}, snapshot: { listed: false } })).toBe(true)
  })

  it('is false when listed or not known yet', () => {
    expect(isUnlistedCard({ listed: true, state: {} })).toBe(false)
    expect(isUnlistedCard({ listed: null, state: {} })).toBe(false)
    expect(isUnlistedCard(null)).toBe(false)
  })
})
