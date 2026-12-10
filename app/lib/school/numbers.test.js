import { describe, expect, it } from 'vitest'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { DEMO_CARDS } from '@/app/lib/demo'
import {
  EXAMPLE_PETS,
  apartPets,
  formatCoins,
  isApart,
  numberOf,
  poolOf,
  rngOf
} from '@/app/lib/school/numbers'

const moon = DEMO_CARDS.moonToken.state

const withRow = (pet, key, changes) => ({
  ...pet,
  vitals: pet.vitals.map((vital) => (vital.key === key ? { ...vital, ...changes } : vital))
})

describe('numberOf', () => {
  it('reads the check-up rows, the price, the holding, energy and health', () => {
    expect(numberOf(moon, 'change24h')).toBe(38)
    expect(numberOf(moon, 'move24h')).toBe(38)
    expect(numberOf(moon, 'mintAuthority')).toBe(false)
    expect(numberOf(moon, 'price')).toBe(moon.priceUsd)
    expect(numberOf(moon, 'value')).toBe(moon.holding.valueUsd)
    expect(numberOf(moon, 'energy')).toBe(moon.energy)
    expect(numberOf(moon, 'health')).toBe(moon.health)
  })

  it('is null for a number the app shows as unknown', () => {
    expect(numberOf(moon, 'liquidityChange')).toBeNull()
    expect(numberOf(withRow(moon, 'change24h', { verdict: 'unknown' }), 'change24h')).toBeNull()
    expect(numberOf(withRow(moon, 'change24h', { value: Number.NaN }), 'move24h')).toBeNull()
    expect(numberOf({ ...moon, priceUsd: null }, 'price')).toBeNull()
    expect(numberOf({ ...moon, holding: null }, 'value')).toBeNull()
    expect(numberOf(moon, 'astrology')).toBeNull()
  })

  it('has no energy when the volume behind it is unknown', () => {
    expect(numberOf(withRow(moon, 'volume', { verdict: 'unknown' }), 'energy')).toBeNull()
  })

  it('has no trade size when the volume counts every market and the trades only its pools', () => {
    const wholeMarket = withRow(moon, 'volume', { source: { endpoint: ENDPOINTS.coinMarkets } })

    expect(numberOf(moon, 'tradeSize')).toBe(numberOf(moon, 'volume') / numberOf(moon, 'trades'))
    expect(numberOf(wholeMarket, 'tradeSize')).toBeNull()
  })
})

describe('near-ties', () => {
  it.each([
    ['marketCap', 100, 79, true],
    ['marketCap', 100, 81, false],
    ['change24h', 10, 7, true],
    ['change24h', 2, 0.5, false],
    ['change24h', 0, 0, false]
  ])('%s %s and %s apart: %s', (metric, a, b, apart) => {
    expect(isApart(metric, a, b)).toBe(apart)
  })

  it('picks only pets clearly apart, own pets first', () => {
    const pets = [100, 95, 70, 50].map((cap, index) => {
      return withRow({ ...moon, address: `P${ index }` }, 'marketCap', { value: cap })
    })

    expect(apartPets(pets, 'marketCap', 3).map((pet) => pet.address)).toEqual(['P0', 'P2', 'P3'])
  })
})

describe('poolOf', () => {
  it('puts the habitat\'s own pets first, then sample pets it does not hold', () => {
    const own = [{ ...moon, address: 'Mine' }, moon]
    const pool = poolOf(own, () => true, rngOf('seed'))

    expect(pool.slice(0, 2).map((pet) => pet.address).sort()).toEqual(['Mine', moon.address])
    expect(pool.slice(2).every((pet) => pet.example === true)).toBe(true)
    expect(pool.filter((pet) => pet.address === moon.address)).toHaveLength(1)
    expect(pool).toHaveLength(EXAMPLE_PETS.length + 1)
  })
})

describe('rngOf', () => {
  it('gives the same numbers for the same seed', () => {
    const a = rngOf('mood|2026-12-07')
    const b = rngOf('mood|2026-12-07')
    const c = rngOf('mood|2026-12-08')
    const first = [a.next(), a.next()]

    expect([b.next(), b.next()]).toEqual(first)
    expect(c.next()).not.toBe(first[0])
    expect(rngOf('x').shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4])
  })
})

describe('formatCoins', () => {
  it('shows whole coins from 100 up and 4 digits below', () => {
    expect(formatCoins(119.0476)).toBe('119')
    expect(formatCoins(0.123456)).toBe('0.1235')
    expect(formatCoins(Number.NaN)).toBe('unknown')
  })
})
