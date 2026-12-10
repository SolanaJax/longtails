import { describe, expect, it } from 'vitest'
import { DAY, HOUR } from '@/app/lib/format'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import {
  practiceViewOf,
  startPracticeIn,
  stopPracticeIn,
  syncPracticeIn
} from '@/app/lib/practice/plan'
import { rngOf } from '@/app/lib/seeded'

// 2026-12-07 at 12:00 UTC.
const NOON = Date.UTC(2026, 11, 7, 12)

const pets = new Map([['A', { address: 'A', mood: 'calm', stage: 'adult' }]])

const PLANS_DONE = {
  lessons: { plans: { days: 1, lastDay: '2026-12-06', perfect: false } },
  quizDay: null
}

const worldOf = ({ game = {}, now = NOON } = {}) => ({
  game: { ...newGameBook(), school: PLANS_DONE, ...game },
  care: {},
  pets,
  now
})

const next = (world, result, now = world.now) => ({ ...world, game: result.game, now })

// A close at 18:00 UTC on the day `days` after 2026-12-07.
const closeOn = (days, close) => ({ t: NOON + days * DAY + 6 * HOUR, close })

const started = (price = 0.2) => next(worldOf(), startPracticeIn(worldOf(), 'A', price))

const EM_DASH = String.fromCharCode(0x2014)

const BAD_WORDS = new RegExp(`winning|would have|profit|should|undefined|NaN|null|${ EM_DASH }`, 'i')

describe('starting a practice plan', () => {
  it('buys 1 pretend dollar of the pet today', () => {
    const result = startPracticeIn(worldOf(), 'A', 0.25)

    expect(result.game.practice).toEqual({
      mint: 'A',
      startedDay: '2026-12-07',
      buys: [{ day: '2026-12-07', price: 0.25, coins: 4 }],
      skipped: []
    })

    expect(result.change).toMatchObject({ ok: true, milestone: null })
  })

  it('opens with the Plans lesson, one plan at a time, on a pet with a price', () => {
    const locked = worldOf({ game: { school: { lessons: {}, quizDay: null } } })

    expect(startPracticeIn(locked, 'A', 1).change).toEqual({ ok: false, reason: 'locked' })
    expect(startPracticeIn(started(), 'A', 1).change).toEqual({ ok: false, reason: 'running' })
    expect(startPracticeIn(worldOf(), 'Z', 1).change).toEqual({ ok: false, reason: 'unknown' })
    expect(startPracticeIn(worldOf(), 'A', 0).change).toEqual({ ok: false, reason: 'noPrice' })
    expect(startPracticeIn(worldOf(), 'A', null).change).toEqual({ ok: false, reason: 'noPrice' })
  })

  it('is saved and read back with the game book', () => {
    const { game } = started()

    expect(parseGameBook(JSON.stringify(game)).practice).toEqual(game.practice)
  })
})

describe('syncing a practice plan', () => {
  it('buys each missed day at its close and today at the price now', () => {
    const world = { ...started(0.2), now: NOON + 3 * DAY }
    const closes = [closeOn(1, 0.1), closeOn(1, 0.11), closeOn(2, 0.25), closeOn(3, 9)]
    const result = syncPracticeIn(world, closes, 0.5)

    expect(result.game.practice.buys.map(({ day, price }) => [day, price])).toEqual([
      ['2026-12-07', 0.2],
      ['2026-12-08', 0.11],
      ['2026-12-09', 0.25],
      ['2026-12-10', 0.5]
    ])

    expect(result.change.bought).toHaveLength(3)
  })

  it('skips the days with no price and says so', () => {
    const world = { ...started(0.2), now: NOON + 3 * DAY }
    const result = syncPracticeIn(world, [closeOn(2, 0.25)], 0.5)
    const view = practiceViewOf(result.game.practice, 0.5)

    expect(result.change.skipped).toEqual(['2026-12-08'])
    expect(view.days).toBe(4)
    expect(view.spent).toBe(3)
    expect(view.lines).toContain('No price for 1 day, so that day was skipped.')
  })

  it('buys once a day: a second sync the same day changes nothing', () => {
    const world = { ...started(0.2), now: NOON + DAY }
    const first = syncPracticeIn(world, [], 0.3)
    const second = syncPracticeIn(next(world, first), [], 0.1)

    expect(first.game.practice.buys).toHaveLength(2)
    expect(second.game).toBe(first.game)
    expect(second.change).toEqual({ ok: true, bought: [], skipped: [], milestone: null })
  })

  it('waits for a price today instead of skipping it', () => {
    const world = { ...started(0.2), now: NOON + DAY }
    const waiting = syncPracticeIn(world, [], null)
    const later = syncPracticeIn(next(world, waiting, NOON + 2 * DAY), [closeOn(1, 0.4)], 0.5)

    expect(waiting.game).toBe(world.game)
    expect(later.game.practice.buys.map((buy) => buy.price)).toEqual([0.2, 0.4, 0.5])
  })

  it('says when a milestone is reached, once', () => {
    const world = { ...started(0.2), now: NOON + 6 * DAY }
    const week = syncPracticeIn(world, [], 0.2)
    const month = syncPracticeIn(next(world, week, NOON + 40 * DAY), [], 0.2)

    expect(week.change.milestone).toBe(7)
    expect(month.change.milestone).toBe(30)
    expect(syncPracticeIn(next(world, week, NOON + 7 * DAY), [], 0.2).change.milestone).toBeNull()
  })

  it('needs a plan, and stopping clears it', () => {
    expect(syncPracticeIn(worldOf(), [], 1).change).toEqual({ ok: false, reason: 'none' })
    expect(stopPracticeIn(worldOf()).change).toEqual({ ok: false, reason: 'none' })
    expect(stopPracticeIn(started()).game.practice).toBeNull()
  })
})

const practiceOf = (prices) => ({
  mint: 'A',
  startedDay: '2026-12-01',
  buys: prices.map((price, index) => ({
    day: `2026-12-${ String(index + 1).padStart(2, '0') }`,
    price,
    coins: 1 / price
  })),
  skipped: []
})

describe('the practice view', () => {
  it('says what the dollars bought and the two averages', () => {
    const view = practiceViewOf(practiceOf([0.2, 0.1, 0.25, 0.125]), 0.2)

    expect(view).toMatchObject({ days: 4, spent: 4, coins: 27, priceNow: 0.2, worthNow: 5.4 })
    expect(view.average).toBeCloseTo(4 / 27)
    expect(view.plainAverage).toBeCloseTo(0.16875)

    expect(view.lines).toEqual([
      '4 pretend dollars bought 27 coins. Average price: $0.1481.',
      'Plain average of the 4 prices: $0.1688. Cheap days bought more coins.'
    ])
  })

  it('says a plan does not stop a fall when the price is under the average', () => {
    const view = practiceViewOf(practiceOf([0.2, 0.1]), 0.05)

    expect(view.lines.at(-1))
      .toBe('The price is under your average. A plan gives a fair average. It does not stop a fall.')
  })

  it('leaves out the plain average when there is only one price', () => {
    expect(practiceViewOf(practiceOf([0.2]), null).lines)
      .toEqual(['1 pretend dollar bought 5 coins. Average price: $0.20.'])

    expect(practiceViewOf(practiceOf([0.2, 0.2, 0.2]), 0.2).lines).toHaveLength(1)
  })

  it('looks back at 7 and 30 days over those days only', () => {
    const week = Array.from({ length: 9 }, (_, index) => 0.1 + index / 100)
    const month = Array.from({ length: 31 }, (_, index) => 0.1 + index / 100)

    expect(practiceViewOf(practiceOf(week.slice(0, 6)), 0.1).milestone).toBeNull()

    expect(practiceViewOf(practiceOf(week), 0.1).milestone).toEqual({
      days: 7,
      line: 'A week in: 7 pretend dollars bought 55.18 coins. Prices ran from $0.10 to $0.16.'
    })

    expect(practiceViewOf(practiceOf(month), 0.1).milestone.line)
      .toBe('A month in: 30 pretend dollars bought 142 coins. Prices ran from $0.10 to $0.39.')
  })

  it('never has an average above the plain average, and says only true words', () => {
    const rng = rngOf('practice')
    const problems = []

    for (let round = 0; round < 2000; round += 1) {
      const count = 1 + Math.floor(rng.next() * 40)
      const scale = 10 ** Math.floor(rng.next() * 12 - 8)
      const same = rng.next() < 0.1
      const first = scale * (0.01 + rng.next())

      const prices = Array.from({ length: count }, () => {
        return same ? first : scale * (0.01 + rng.next())
      })

      const view = practiceViewOf(practiceOf(prices), scale * rng.next())
      const words = [...view.lines, view.milestone?.line ?? ''].join(' ')

      if (view.average > view.plainAverage) problems.push(`above: ${ prices }`)
      if (BAD_WORDS.test(words)) problems.push(words)
    }

    expect(problems).toEqual([])
  })

  it('is null with no plan', () => {
    expect(practiceViewOf(null, 1)).toBeNull()
  })
})
