import { describe, expect, it } from 'vitest'
import {
  BASKET_CAP,
  amountFor,
  basketMealOf,
  basketPetsOf,
  basketViewOf,
  basketWaitOf,
  canBasket,
  canSplit,
  defaultPickOf,
  fedBasketOf,
  isBasketDue,
  nextMealAtOf,
  parseBasket,
  shareOf,
  startedBasketOf,
  toggledPick
} from '@/app/lib/basket/basket'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { DAY } from '@/app/lib/format'

const petOf = (address, extra = {}) => ({
  address,
  symbol: address.toUpperCase(),
  stage: 'adult',
  appetite: { level: 'hungry', reason: null },
  holding: { valueUsd: 10 },
  conditions: [],
  ...extra
})

const NOON = Date.parse('2026-12-10T12:00:00Z')

describe('canBasket', () => {
  it('takes pets that eat, nothing else', () => {
    expect(canBasket(petOf('pond'))).toBe(true)
    expect(canBasket(petOf('ghost', { stage: 'ghost' }))).toBe(false)
    const sol = petOf('sol', { appetite: { level: 'none', reason: 'SOL pays fees.' } })

    expect(canBasket(sol)).toBe(false)
    expect(canBasket(petOf('stable', { isStablecoin: true }))).toBe(false)
    expect(canBasket({ ...petOf('usdc'), address: USDC })).toBe(false)
    expect(canBasket(null)).toBe(false)
  })

  it('keeps a sick pet: the meal skips it, the basket keeps it', () => {
    expect(canBasket(petOf('sick', { appetite: { level: 'sick', reason: 'Too sick.' } })))
      .toBe(true)
  })
})

describe('the pick', () => {
  const pets = [...Array(7).keys()].map((index) => {
    return petOf(`p${ index }`, { holding: { valueUsd: index * 10 } })
  })

  it('starts with the 5 most valuable pets that can eat today', () => {
    const ghost = petOf('rich', { stage: 'ghost', holding: { valueUsd: 999 } })
    const sick = petOf('sick', { appetite: { level: 'sick' }, holding: { valueUsd: 998 } })

    expect(defaultPickOf([...pets, ghost, sick])).toEqual(['p6', 'p5', 'p4', 'p3', 'p2'])
    expect(basketPetsOf([ghost, pets[1]]).map((pet) => pet.address)).toEqual(['p1'])
  })

  it('adds and drops on a tap, never past the cap', () => {
    const full = [...Array(BASKET_CAP).keys()].map((index) => `m${ index }`)

    expect(toggledPick(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggledPick(['a', 'b'], 'a')).toEqual(['b'])
    expect(toggledPick(full, 'one more')).toBe(full)
  })
})

describe('shareOf', () => {
  it('splits evenly in whole cents, never more than the amount', () => {
    expect(shareOf(10, 5)).toBe(2)
    expect(shareOf(10, 3)).toBe(3.33)
    expect(shareOf(5, 8)).toBe(0.62)
    expect(shareOf(10, 0)).toBe(0)
    expect(shareOf(10, 3) * 3).toBeLessThanOrEqual(10)
  })
})

describe('the amount', () => {
  it('never splits a meal into shares under $1', () => {
    expect(canSplit(5, 5)).toBe(true)
    expect(canSplit(5, 6)).toBe(false)
    expect(canSplit(10, 0)).toBe(false)
    expect(amountFor(5, 5)).toBe(5)
    expect(amountFor(5, 8)).toBe(10)
    expect(amountFor(20, 8)).toBe(20)
    expect(amountFor(5, 0)).toBe(5)
  })
})

describe('when a meal is due', () => {
  const started = startedBasketOf({ mints: ['a'], amountUsd: 10, every: 'day', at: NOON })

  it('is due right away before the first meal', () => {
    expect(nextMealAtOf(started)).toBe(Date.parse('2026-12-10T00:00:00Z'))
    expect(isBasketDue(started, NOON)).toBe(true)
    expect(isBasketDue(started, NOON - 60 * 1000)).toBe(true)
  })

  it('comes back the next UTC day, or a week later', () => {
    const fed = fedBasketOf(started, NOON)
    const weekly = fedBasketOf({ ...started, every: 'week' }, NOON)
    const midnight = Date.parse('2026-12-11T00:00:00Z')

    expect(isBasketDue(fed, NOON + 1000)).toBe(false)
    expect(isBasketDue(fed, midnight - 1)).toBe(false)
    expect(isBasketDue(fed, midnight)).toBe(true)
    expect(isBasketDue(weekly, midnight + DAY * 5)).toBe(false)
    expect(isBasketDue(weekly, midnight + DAY * 6)).toBe(true)
  })

  it('says when the next meal comes while it waits', () => {
    const fed = fedBasketOf(started, NOON)
    const weekly = fedBasketOf({ ...started, every: 'week' }, NOON)

    const today = basketWaitOf(fed, NOON + 1000)
    const later = basketWaitOf(weekly, NOON + DAY * 3)

    expect(basketWaitOf(started, NOON)).toBe(null)
    expect(today).toEqual({ label: 'Fed today', line: 'Next meal tomorrow.' })
    expect(later).toEqual({ label: 'Next meal in 4 days', line: null })
  })

  it('is never due with no basket or no clock', () => {
    expect(isBasketDue(null, NOON)).toBe(false)
    expect(isBasketDue(started, null)).toBe(false)
  })
})

describe('basketMealOf', () => {
  const pets = [
    petOf('a'),
    petOf('b', { appetite: { level: 'sick', reason: 'Down 30% today.' } }),
    petOf('c', { stage: 'ghost' }),
    petOf('d')
  ]

  const basket = startedBasketOf({
    mints: ['a', 'b', 'c', 'd', 'gone'],
    amountUsd: 10,
    every: 'day',
    at: NOON
  })

  it('gives each pet the same share and says why one is skipped', () => {
    const meal = basketMealOf({ basket, states: pets })

    expect(meal.map((row) => row.usd)).toEqual([2, 2, 2, 2, 2])
    expect(meal.map((row) => row.skip)).toEqual([
      null,
      'Too sick to eat. Down 30% today.',
      'It is a ghost now.',
      null,
      'Not in the habitat now.'
    ])
  })

  it('skips the rest once the bowl is too short', () => {
    const meal = basketMealOf({ basket, states: pets, bowlUsd: 3 })

    expect(meal[0].skip).toBe(null)
    expect(meal[3].skip).toBe('Only $1.00 left in the bowl.')
  })
})

describe('basketViewOf', () => {
  it('counts the pets on screen and says when the meal is due', () => {
    const basket = startedBasketOf({ mints: ['a', 'x'], amountUsd: 10, every: 'day', at: NOON })

    const view = basketViewOf({ basket, states: [petOf('a')], now: NOON })

    expect(view).toEqual({ due: true, usd: 10, count: 1 })
    expect(basketViewOf({ basket, states: [], now: NOON }).due).toBe(false)
    expect(basketViewOf({ basket: null, states: [], now: NOON })).toBe(null)
  })
})

describe('parseBasket', () => {
  it('reads a saved basket back and drops what does not read', () => {
    const basket = startedBasketOf({ mints: ['a'], amountUsd: 5, every: 'week', at: NOON })

    expect(parseBasket(JSON.stringify(basket))).toEqual(basket)
    expect(parseBasket('null')).toBe(null)
    expect(parseBasket('{"mints":[],"amountUsd":5}')).toBe(null)
    expect(parseBasket('not json')).toBe(null)
    expect(parseBasket('{"mints":["a"],"amountUsd":5,"every":"hour"}').every).toBe('day')
  })
})
