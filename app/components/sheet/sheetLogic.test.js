import { describe, expect, it } from 'vitest'
import { askOf, dockOf, wantedActionOf } from '@/app/components/sheet/actions'
import {
  aboutTokensOf,
  planLineOf,
  planUsdOf,
  recentMealsOf,
  statsLineOf
} from '@/app/components/sheet/mealWords'
import { DAY } from '@/app/lib/format'
import { addMeal, setMealPlan, skipMeal } from '@/app/lib/pet/meals'

const petState = (appetite, overrides = {}) => ({
  address: 'MINT',
  symbol: 'BONK',
  stage: 'adult',
  holding: { amount: 10, valueUsd: 5 },
  appetite,
  ...overrides
})

const facts = (overrides = {}) => ({
  state: petState({ level: 'hungry', reason: 'Down 14% today and its pools look steady.' }),
  card: {},
  need: null,
  trade: { isOwner: true, demo: false },
  bowlUsd: 40,
  demo: false,
  ...overrides
})

const lookOf = (key, overrides) => dockOf(facts(overrides)).find((item) => item.key === key)

describe('dockOf', () => {
  it('lists gm, Feed, Trim, Check-up and More, all open for a hungry pet you own', () => {
    const dock = dockOf(facts())

    expect(dock.map((item) => item.label)).toEqual(['gm', 'Feed', 'Trim', 'Check-up', 'More'])
    expect(dock.every((item) => item.available)).toBe(true)
  })

  it('keeps Feed open whatever the price did: the caution shows in the feed panel', () => {
    const sick = petState({ level: 'sick', reason: '3 wallets sold $32.1K in the last hour.' })
    const full = petState({ level: 'full', reason: 'Up 40% today.' })

    expect(lookOf('feed', { state: sick }).available).toBe(true)
    expect(lookOf('feed', { state: full }).available).toBe(true)
  })

  it('never feeds SOL and says so plainly', () => {
    const sol = petState({ level: 'none', reason: 'SOL is never bought here.' })
    const feed = lookOf('feed', { state: sol })

    expect(feed.why).toBe('SOL is never bought here.')
    expect(feed.anyway).toBe(false)
  })

  it('points at the bowl when it is empty or short', () => {
    expect(lookOf('feed', { bowlUsd: 0 }).why).toMatch(/^The bowl is empty/)
    expect(lookOf('feed', { bowlUsd: 0.4 }).why).toBe('Only $0.40 in the bowl. Feeds start at $1.')
    expect(lookOf('feed', { bowlUsd: null }).available).toBe(true)
  })

  it('needs the owner to feed or trim, except sample pets which feed for pretend', () => {
    const visitor = { isOwner: false, demo: false }

    expect(lookOf('feed', { trade: visitor }).why).toBe('Connect this wallet to feed it.')
    expect(lookOf('trim', { trade: visitor }).why).toBe('Connect this wallet to trim it.')
    expect(lookOf('feed', { trade: null }).why).toBe('Connect a wallet to feed it.')
    expect(lookOf('feed', { demo: true, trade: null }).available).toBe(true)
    expect(lookOf('trim', { demo: true }).why).toMatch(/^You can't sell sample pets\./)
  })

  it('highlights the button the current need points at', () => {
    expect(wantedActionOf({ kind: 'gift' })).toBe(null)
    expect(wantedActionOf({ kind: 'skip' })).toBe('feed')
    expect(wantedActionOf(null)).toBe(null)
    expect(lookOf('gm', { need: { kind: 'greet' } }).wanted).toBe(true)
  })
})

const START = Date.UTC(2026, 11, 1)
const PLAN = { amountUsd: 5, every: 'week', startAt: START }

describe('meal words', () => {
  it('says the plan, when the next meal is and the streak', () => {
    const planned = setMealPlan(null, PLAN)
    const fed = addMeal(planned, { at: START + 1, amountUsd: 5, tokens: 5000 })

    expect(planLineOf(planned, START + 1)).toBe('$5 every week. Meal due now. No streak yet.')
    expect(planLineOf(fed, START + 8 * DAY)).toBe('$5 every week. Meal due now. Streak 1.')
    expect(planLineOf(fed, START + 2)).toBe('$5 every week. Next meal in 6 days. Streak 1.')
    expect(planLineOf(null, START)).toBe(null)
  })

  it('adds up the meals, priced now', () => {
    const fed = addMeal(null, { at: START, amountUsd: 5, tokens: 5000 })

    expect(statsLineOf(fed, 0.0012))
      .toBe('Fed $5 over 1 meal. Average price about $0.001. Worth $6.00 now (+20%).')

    expect(statsLineOf(null, 1)).toBe(null)
  })

  it('lists recent meals newest first, with sick skips keeping the streak', () => {
    const planned = setMealPlan(null, PLAN)
    const skipped = skipMeal(planned, { at: START + 1, sick: true })
    const fed = addMeal(skipped, { at: START + 7 * DAY + 1, amountUsd: 5, tokens: 5000 })
    const rows = recentMealsOf(fed, 'BONK')

    expect(rows.map((row) => row.text)).toEqual([
      'Fed $5, about 5,000 BONK at $0.001',
      'Skipped, it was sick. Streak kept.'
    ])

    expect(rows[1].day).toBe('Dec 1')
  })

  it('rounds how many tokens a feed buys', () => {
    expect(aboutTokensOf(5, 0.0000213)).toBe('234,742')
    expect(aboutTokensOf(20, 0.0000213)).toBe('938,967')
    expect(aboutTokensOf(1, 0.0000002)).toBe('5M')
    expect(aboutTokensOf(5, 180)).toBe('0.0278')
    expect(aboutTokensOf(5, null)).toBe(null)
  })

  it('takes plan amounts that work as a feed and as a meal plan', () => {
    expect(planUsdOf('5')).toBe(5)
    expect(planUsdOf('2.50')).toBe(2.5)
    expect(planUsdOf('0.75')).toBe(null)
    expect(planUsdOf('501')).toBe(null)
    expect(planUsdOf('lots')).toBe(null)
  })
})

const ASK_FACTS = {
  foodName: 'bone',
  planUsd: 5,
  canLayToRest: true,
  actions: { greet: 'gm', skip: 'Skip this one' }
}

describe('askOf', () => {
  it('names the plan amount and what a farewell can do', () => {
    expect(askOf({ kind: 'meal' }, ASK_FACTS)).toEqual({ act: 'feed', label: 'Feed $5' })
    expect(askOf({ kind: 'skip' }, ASK_FACTS)).toEqual({ act: 'skip', label: 'Skip this one' })
    expect(askOf({ kind: 'greet' }, ASK_FACTS)).toEqual({ act: 'answer', label: 'gm' })
    expect(askOf({ kind: 'farewell' }, { ...ASK_FACTS, canLayToRest: false }).label)
      .toBe('Say goodbye')
  })

  // The real money Feed key says "Feed $5 for real" then, so the two never read the same.
  it('says a pretend plan meal is pretend', () => {
    const facts = { ...ASK_FACTS, pretendPlan: true }

    expect(askOf({ kind: 'meal' }, facts)).toEqual({ act: 'feed', label: 'Pretend to feed $5' })
  })
})
