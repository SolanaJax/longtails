import { describe, expect, it } from 'vitest'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { DAY, HOUR } from '@/app/lib/format'
import { plannedIn, pretendFedIn } from '@/app/lib/care/meals'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import { clockOf, nextDayIn, realDayIn, sampleDayOf } from '@/app/lib/game/sample'
import { mealsViewOf } from '@/app/lib/game/view'
import { needsOf, utcDayOf } from '@/app/lib/pet/care'
import { PRETEND_FEE_RATE } from '@/app/lib/pet/meals'

// 2026-12-07 at 12:00 UTC, real time.
const NOON = Date.UTC(2026, 11, 7, 12)

const moon = DEMO_CARDS.moonToken.state

const nextDay = (game) => nextDayIn({ game, care: {} }).game

describe('the sample clock', () => {
  it('runs a day ahead for every "Next day"', () => {
    const game = nextDay(nextDay(newGameBook()))

    expect(sampleDayOf(game)).toBe(3)
    expect(clockOf(game, NOON) - NOON).toBe(2 * DAY)
  })
})

describe('the sample on a new real day', () => {
  const first = realDayIn(newGameBook(), NOON)
  const dayOf = (game, now) => utcDayOf(clockOf(game, now))

  it('only notes the day the first time, and keeps the same book the rest of that day', () => {
    expect(first).toMatchObject({ sampleSeenDay: '2026-12-07', sampleDays: 0 })
    expect(realDayIn(first, NOON + 11 * HOUR)).toBe(first)
  })

  it('moves on one sample day, the same as one press of "Next day"', () => {
    const later = NOON + DAY
    const opened = realDayIn(first, later)
    const pressed = { ...nextDay(first), sampleSeenDay: '2026-12-08', sampleBackDays: 1 }

    expect(sampleDayOf(opened)).toBe(2)
    expect(opened).toEqual(pressed)
    expect(dayOf(opened, later)).toBe('2026-12-08')
  })

  it('moves on only one day after a week away, its clock the day after the one it showed', () => {
    const pressedTwice = nextDay(nextDay(first))
    const week = NOON + 7 * DAY + 3 * HOUR
    const opened = realDayIn(pressedTwice, week)

    expect(dayOf(pressedTwice, NOON)).toBe('2026-12-09')
    expect(sampleDayOf(opened)).toBe(4)
    expect(dayOf(opened, week)).toBe('2026-12-10')
    expect(clockOf(opened, week)).toBeGreaterThan(clockOf(pressedTwice, NOON + 11 * HOUR))
  })

  it('keeps "Next day" working after it', () => {
    const opened = realDayIn(first, NOON + DAY)

    expect(sampleDayOf(nextDay(opened))).toBe(3)
    expect(clockOf(nextDay(opened), NOON + DAY) - clockOf(opened, NOON + DAY)).toBe(DAY)
  })

  it('recovers real visit time from a legacy save before changing the offset', () => {
    for (const sampleBackDays of [0, 3, 12]) {
      const old = { ...first, sampleDays: 3, sampleBackDays }
      const saved = { ...old, lastVisit: { at: clockOf(old, NOON), moods: {} } }
      const opened = realDayIn(saved, NOON + 8 * DAY)

      expect(nextDay(saved).lastVisit.realAt).toBe(NOON)
      expect(opened.lastVisit.realAt).toBe(NOON)
      expect(realDayIn(opened, NOON + 9 * DAY).lastVisit.realAt).toBe(NOON)
    }
  })

  it('saves and reads back', () => {
    const opened = realDayIn(first, NOON + 3 * DAY)

    expect(parseGameBook(JSON.stringify(opened))).toEqual(opened)
  })
})

// The tester's meal plan in the sample never counted its meals: they were stamped on the
// real clock while the plan ran on the sample's.
describe('a meal plan in the sample', () => {
  const day4 = { ...newGameBook(), sampleDays: 3 }
  const now = clockOf(day4, NOON)
  const pet = demoCardsOn(4).moonToken.state
  const plan = { amountUsd: 1, every: 'day', startAt: now, pretend: true }
  const planned = plannedIn({}, moon.address, plan)

  it('counts a meal fed on the sample clock, so no meal is due after it', () => {
    const fed = pretendFedIn(planned, moon.address, { at: now + HOUR, priceUsd: pet.priceUsd })
    const meals = mealsViewOf(fed, [pet], now + 2 * HOUR)

    expect(meals.due).toEqual([])
    expect(meals.plans[moon.address].meals).toBe(1)
    expect(needsOf(pet, null, now + 2 * HOUR, fed[moon.address]).map((need) => need.kind))
      .not.toContain('meal')
  })

  it('asks again on the next sample day', () => {
    const fed = pretendFedIn(planned, moon.address, { at: now + HOUR, priceUsd: pet.priceUsd })
    const meals = mealsViewOf(fed, [pet], now + DAY + HOUR)

    expect(meals.due).toEqual([moon.address])
  })

  it('buys at the price the sample pet shows after the fee, the price now as it shows', () => {
    const fed = pretendFedIn(planned, moon.address, { at: now + HOUR, priceUsd: pet.priceUsd })
    const view = mealsViewOf(fed, [pet], now + 2 * HOUR).plans[moon.address]

    expect(view.buys[0].price).toBeCloseTo(pet.priceUsd / (1 - PRETEND_FEE_RATE), 12)
    expect(view.priceNow).toBe(pet.priceUsd)
    expect(view.lines.join(' ')).not.toMatch(/under your average/)
  })
})
