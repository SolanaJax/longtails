import { describe, expect, it } from 'vitest'
import { DAY, HOUR } from '@/app/lib/format'
import { NEEDS } from '@/app/lib/pet/contract'
import {
  MONEY_NEEDS,
  NEED_PROMPTS,
  NEED_SIDES,
  addBond,
  applyCare,
  isSulking,
  needsOf,
  newCareRecord,
  quietLineOf,
  utcDayOf
} from '@/app/lib/pet/care'
import { PETS } from '@/app/lib/pet/fixtures'
import {
  addMeal,
  newMealRecord,
  setMealPlan,
  skipMeal
} from '@/app/lib/pet/meals'

// 2026-12-04 at 12:00 UTC, and the edges of that UTC day.
const NOON = Date.UTC(2026, 11, 4, 12)
const START_OF_DAY = Date.UTC(2026, 11, 4)
const END_OF_DAY = Date.UTC(2026, 11, 5) - 1
const NEXT_DAY = Date.UTC(2026, 11, 5)

const calmPet = {
  stage: 'adult',
  mood: 'calm',
  health: 100,
  conditions: [],
  vitals: [{ key: 'gtScore', verdict: 'good' }]
}

const pet = (overrides) => ({ ...calmPet, ...overrides })

const kindsOf = (petState, careRecord, now = NOON) => {
  return needsOf(petState, careRecord, now).map((need) => need.kind)
}

const checkedIn = (now = NOON) => applyCare(newCareRecord(now - 10 * DAY), 'greet', now)

describe('newCareRecord', () => {
  it('starts with no bond, no days together and no check-in', () => {
    expect(newCareRecord(NOON)).toEqual({
      bond: 0,
      daysTogether: 0,
      lastCheckInDay: null,
      firstSeenAt: NOON,
      answered: {}
    })
  })
})

describe('needsOf', () => {
  it('asks a calm pet only to be greeted on the first visit of the day', () => {
    expect(kindsOf(calmPet, newCareRecord(NOON))).toEqual(['greet'])
    expect(kindsOf(calmPet, checkedIn())).toEqual([])
  })

  it.each([
    ['sad', { mood: 'sad' }, 'comfort'],
    ['devastated', { mood: 'devastated' }, 'comfort'],
    ['ecstatic', { mood: 'ecstatic' }, 'celebrate'],
    ['health 59', { health: 59 }, 'checkup'],
    ['thin', { conditions: ['thin'] }, 'checkup'],
    ['packing', { conditions: ['packing'] }, 'checkup'],
    ['stuck', { conditions: ['stuck'] }, 'checkup'],
    ['news', { conditions: ['news'] }, 'read'],
    ['asleep', { conditions: ['asleep'] }, 'rest']
  ])('%s asks for %s', (_, overrides, kind) => {
    expect(kindsOf(pet(overrides), checkedIn())).toEqual([kind])
  })

  it.each([
    ['worried', { mood: 'worried' }],
    ['happy', { mood: 'happy' }],
    ['health 60', { health: 60 }],
    ['nervous', { conditions: ['nervous'] }],
    ['leash', { conditions: ['leash'] }],
    ['crowd', { conditions: ['crowd'] }]
  ])('%s asks for nothing extra', (_, overrides) => {
    expect(kindsOf(pet(overrides), checkedIn())).toEqual([])
  })

  it('never asks for a checkup from a health number before the token info is in', () => {
    const unchecked = { key: 'gtScore', verdict: 'unknown' }

    expect(kindsOf(pet({ health: 30, vitals: [unchecked] }), checkedIn())).toEqual([])
    expect(kindsOf(pet({ health: 30, vitals: undefined }), checkedIn())).toEqual([])
  })

  it('lists the most urgent need first', () => {
    const troubled = pet({ mood: 'sad', health: 30, conditions: ['news', 'asleep'] })

    expect(kindsOf(troubled, newCareRecord(NOON))).toEqual([
      'checkup',
      'comfort',
      'read',
      'rest',
      'greet'
    ])
  })

  it('asks a ghost only to be laid to rest', () => {
    const ghost = pet({ stage: 'ghost', health: 0, mood: 'calm', conditions: [] })

    expect(kindsOf(ghost, newCareRecord(NOON))).toEqual(['farewell'])
  })

  it('hides a need answered today and brings it back the next UTC day', () => {
    const sad = pet({ mood: 'sad' })
    const comforted = applyCare(checkedIn(START_OF_DAY), 'comfort', START_OF_DAY)

    expect(kindsOf(sad, comforted, END_OF_DAY)).toEqual([])
    expect(kindsOf(sad, comforted, NEXT_DAY)).toEqual(['comfort', 'greet'])
  })

  it('gives every need a prompt', () => {
    const everything = pet({
      mood: 'sad',
      health: 10,
      conditions: ['news', 'asleep']
    })

    const needs = [
      ...needsOf(everything, null, NOON),
      ...needsOf(pet({ mood: 'ecstatic' }), null, NOON),
      ...needsOf(pet({ stage: 'ghost' }), null, NOON)
    ]

    for (const need of needs) {
      expect(NEEDS).toContain(need.kind)
      expect(need.prompt.length).toBeGreaterThan(0)
    }
  })

  it('keeps the same friendly greeting after days away', () => {
    const away = checkedIn(NOON - 10 * DAY)
    const [greet] = needsOf(calmPet, away, NOON)

    expect(greet.prompt).toBe('gm. Got a sec?')
  })

  it('works with the fixture pets', () => {
    expect(kindsOf(PETS.slowRug, null)).toEqual(['checkup', 'greet'])
    expect(kindsOf(PETS.deadToken, null)).toEqual(['farewell'])
    expect(kindsOf(PETS.pumpingMeme, null)).toEqual(['read', 'celebrate', 'greet'])
  })
})

describe('money needs', () => {
  const fed = (level, overrides = {}) => pet({ appetite: { level, reason: 'x' }, ...overrides })

  // A $5 meal every day from the start of today, so one is due at NOON.
  const daily = setMealPlan(newMealRecord(), { amountUsd: 5, every: 'day', startAt: START_OF_DAY })
  const ate = (record, at) => addMeal(record, { at, amountUsd: 5, tokens: 100 })

  const moneyKinds = (petState, mealRecord = null, now = NOON) => {
    return needsOf(petState, checkedIn(now), now, mealRecord)
      .map((need) => need.kind)
      .filter((kind) => MONEY_NEEDS.includes(kind))
  }

  it.each([
    ['hungry', 'no plan', []],
    ['peckish', 'no plan', []],
    ['full', 'no plan', []],
    ['sick', 'no plan', []],
    ['none', 'no plan', []],
    ['hungry', 'meal due', ['meal']],
    ['peckish', 'meal due', ['meal']],
    ['full', 'meal due', ['meal']],
    ['sick', 'meal due', ['skip']],
    ['none', 'meal due', []]
  ])('a %s pet with %s asks for %j', (level, meal, kinds) => {
    const meals = meal === 'meal due' ? daily : null

    expect(moneyKinds(fed(level), meals)).toEqual(kinds)
  })

  it('asks for nothing about money when the pet has no appetite field', () => {
    expect(moneyKinds(calmPet, daily)).toEqual([])
  })

  it('never asks a ghost about money', () => {
    const ghost = fed('full', { stage: 'ghost' })

    expect(kindsOf(ghost, newCareRecord(NOON))).toEqual(['farewell'])
    expect(needsOf(fed('hungry', { stage: 'ghost' }), null, NOON, daily).map((need) => need.kind))
      .toEqual(['farewell'])
  })

  it('never asks for food without a plan, on any day', () => {
    const extra = ate(newMealRecord(), START_OF_DAY + HOUR)

    expect(moneyKinds(fed('hungry'), extra)).toEqual([])
    expect(moneyKinds(fed('hungry'), extra, NEXT_DAY)).toEqual([])
  })

  it('stops asking for the meal once it is fed or skipped, then asks at the next one', () => {
    const fedMeal = ate(daily, NOON)
    const skipped = skipMeal(daily, { at: NOON, sick: true })

    expect(moneyKinds(fed('peckish'), fedMeal)).toEqual([])
    expect(moneyKinds(fed('sick'), skipped)).toEqual([])
    expect(moneyKinds(fed('peckish'), fedMeal, NEXT_DAY)).toEqual(['meal'])
  })

  it('asks for the next meal even if a meal was answered earlier that UTC day', () => {
    const lateStart = Date.UTC(2026, 11, 3, 22)
    const plan = setMealPlan(newMealRecord(), { amountUsd: 5, every: 'day', startAt: lateStart })
    const fedLate = ate(plan, Date.UTC(2026, 11, 4, 21))
    const record = applyCare(checkedIn(NOON), 'meal', Date.UTC(2026, 11, 4, 21))
    const now = Date.UTC(2026, 11, 4, 22, 30)

    const kinds = needsOf(fed('peckish'), record, now, fedLate).map((need) => need.kind)

    expect(kinds).toContain('meal')
  })

  it('shows the meal after a sad day, never a food ask from the dip itself', () => {
    const kinds = kindsOf(fed('peckish', { mood: 'sad' }), newCareRecord(NOON))

    expect(kinds).toEqual(['comfort', 'greet'])
    expect(needsOf(fed('peckish'), null, NOON, daily).map((need) => need.kind))
      .toEqual(['meal', 'greet'])
  })

  it('puts the money needs after the checkup and before comfort', () => {
    const sickAndDown = fed('sick', { mood: 'sad', health: 30 })
    const kinds = needsOf(sickAndDown, newCareRecord(NOON), NOON, daily).map((need) => need.kind)

    expect(kinds).toEqual(['checkup', 'skip', 'comfort', 'greet'])
  })

  it('asks a sick pet for a check-up, plan or not', () => {
    expect(kindsOf(fed('sick'), checkedIn())).toEqual(['checkup'])
  })

  it('gives a jump a party, never a gift to trim', () => {
    const pumping = fed('peckish', { mood: 'ecstatic' })

    expect(kindsOf(pumping, checkedIn())).toEqual(['celebrate'])
  })

  it('works with the fixture pets', () => {
    expect(kindsOf(PETS.sadToken, null)).toEqual(['comfort', 'greet'])
    expect(kindsOf(PETS.moonToken, null)).toEqual(['celebrate', 'greet'])
    expect(kindsOf(PETS.stuckBag, null)).toEqual(['checkup', 'greet'])
    expect(kindsOf(PETS.slowRug, null)).toEqual(['checkup', 'greet'])
  })

  it('never says a reason twice', () => {
    expect(Object.keys(NEED_SIDES).sort()).toEqual(['meal', 'skip'])
  })

  it('never says stroke', () => {
    for (const prompt of Object.values(NEED_PROMPTS)) {
      expect(prompt.toLowerCase()).not.toContain('stroke')
    }
  })
})

describe('applyCare', () => {
  // Bond follows thinking (the game rules), never a tap or a meal.
  it.each(NEEDS)('answering %s adds no bond', (kind) => {
    expect(applyCare(newCareRecord(NOON), kind, NOON).bond).toBe(0)
  })

  it('records the answer and the check-in', () => {
    const record = applyCare(newCareRecord(NOON), 'comfort', NOON)

    expect(record.answered).toEqual({ comfort: NOON })
    expect(record.lastCheckInDay).toBe('2026-12-04')
    expect(record.daysTogether).toBe(1)
  })

  it('counts each need once per UTC day', () => {
    const once = applyCare(newCareRecord(START_OF_DAY), 'comfort', START_OF_DAY)
    const twice = applyCare(once, 'comfort', END_OF_DAY)
    const nextDay = applyCare(twice, 'comfort', NEXT_DAY)

    expect(twice).toEqual(once)
    expect(nextDay.answered.comfort).toBe(NEXT_DAY)
    expect(nextDay.daysTogether).toBe(2)
  })

  it('lets different needs count on the same day', () => {
    const greeted = applyCare(newCareRecord(NOON), 'greet', NOON)
    const comforted = applyCare(greeted, 'comfort', NOON + HOUR)

    expect(comforted.answered).toEqual({ greet: NOON, comfort: NOON + HOUR })
    expect(comforted.daysTogether).toBe(1)
  })

  it('keeps the bond it had', () => {
    const close = { ...newCareRecord(NOON), bond: 99 }

    expect(applyCare(close, 'farewell', NOON).bond).toBe(99)
  })

  it('ignores a need it does not know', () => {
    const record = newCareRecord(NOON)

    expect(applyCare(record, 'dance', NOON)).toBe(record)
    expect(applyCare(record, 'toString', NOON)).toBe(record)
  })

  it('never changes the record it was given', () => {
    const record = Object.freeze({ ...newCareRecord(NOON), answered: Object.freeze({}) })

    expect(() => applyCare(record, 'greet', NOON)).not.toThrow()
    expect(record.bond).toBe(0)
  })

  it('starts a fresh record when given none', () => {
    const fresh = { bond: 0, daysTogether: 1, firstSeenAt: NOON }

    expect(applyCare(null, 'greet', NOON)).toMatchObject(fresh)
  })
})

describe('days together', () => {
  const visit = (record, now) => applyCare(record, 'greet', now)

  it('grows on back-to-back UTC days, even a minute apart', () => {
    const first = visit(newCareRecord(END_OF_DAY), END_OF_DAY - 1)
    const second = visit(first, NEXT_DAY)

    expect(first.daysTogether).toBe(1)
    expect(second.daysTogether).toBe(2)
  })

  it('stays the same for a second check-in on the same day', () => {
    const first = visit(newCareRecord(START_OF_DAY), START_OF_DAY)
    const again = applyCare(first, 'comfort', END_OF_DAY)

    expect(again.daysTogether).toBe(1)
  })

  it('only pauses after a missed day, it never starts again', () => {
    const first = visit(newCareRecord(NOON), NOON)
    const second = visit(first, NOON + DAY)
    const afterGap = visit(second, NOON + 3 * DAY)

    expect(second.daysTogether).toBe(2)
    expect(afterGap.daysTogether).toBe(3)
  })
})

describe('addBond', () => {
  it('adds the points and counts a day together, once a day', () => {
    const first = addBond(newCareRecord(NOON), 1, NOON)
    const again = addBond(first, 1, NOON + HOUR)
    const tomorrow = addBond(again, 1, NOON + DAY)

    expect(again).toMatchObject({ bond: 2, daysTogether: 1, lastCheckInDay: '2026-12-04' })
    expect(tomorrow).toMatchObject({ bond: 3, daysTogether: 2 })
  })

  it('answers no need, so the pet still asks for its gm', () => {
    expect(kindsOf(calmPet, addBond(newCareRecord(NOON), 1, NOON))).toEqual(['greet'])
  })
})

describe('isSulking', () => {
  it.each([0, 1, 3, 10, 100])('is false %s days after the last check-in', (days) => {
    expect(isSulking(checkedIn(NOON), NOON + days * DAY)).toBe(false)
    expect(isSulking(newCareRecord(NOON), NOON + days * DAY)).toBe(false)
  })

  it('is false without a usable record', () => {
    expect(isSulking(null, NOON)).toBe(false)
    expect(isSulking({ lastCheckInDay: null, firstSeenAt: null }, NOON)).toBe(false)
  })
})

describe('utcDayOf', () => {
  it('uses the UTC calendar day', () => {
    expect(utcDayOf(END_OF_DAY)).toBe('2026-12-04')
    expect(utcDayOf(NEXT_DAY)).toBe('2026-12-05')
    expect(utcDayOf(null)).toBeNull()
  })
})

describe('quietLineOf', () => {
  it('says what is wrong with a sick pet and points at its check-up', () => {
    const quiet = {
      key: 'volume',
      verdict: 'bad',
      explanation: 'Only $340 traded in the last 24 hours, so it is very quiet.'
    }

    const score = { key: 'gtScore', verdict: 'bad', value: 12 }

    expect(quietLineOf(pet({ health: 0, vitals: [quiet, score] }))).toBe(
      'Health 0 of 100. Only $340 traded in the last 24 hours, so it is very quiet. Open its ' +
        'check-up for the rest.'
    )

    expect(quietLineOf(pet({ conditions: ['thin'], vitals: [] })))
      .toBe('Its pools shrank a lot in the last day. Open its check-up for the rest.')
  })

  it('rests a ghost, and lets a well pet wait for a gm', () => {
    expect(quietLineOf(pet({ stage: 'ghost' }))).toBe('Resting. Nothing it needs from you.')
    expect(quietLineOf(calmPet)).toBe('Nothing it needs right now. Say gm any time.')
  })
})
