import { describe, expect, it } from 'vitest'
import { HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'
import { SIZE_BANDS, isScaledSize, sizeOf } from '@/app/lib/pet/engine/size'

describe('sizeOf', () => {
  it.each([
    [50e9, 'huge', 'one of the biggest coins'],
    [10e9, 'huge', 'one of the biggest coins'],
    [2e9, 'big', 'a big coin'],
    [1e9, 'big', 'a big coin'],
    [985.5e6, 'mid', 'a mid-size coin'],
    [910e6, 'mid', 'a mid-size coin'],
    [10e6, 'mid', 'a mid-size coin'],
    [5e6, 'small', 'a small coin'],
    [999_999, 'tiny', 'a tiny coin'],
    [0, 'tiny', 'a tiny coin']
  ])('puts a coin worth %s in the %s band', (cap, key, words) => {
    expect(sizeOf(cap)).toMatchObject({ key, words })
  })

  it('knows nothing without a market cap', () => {
    expect(sizeOf(null)).toBeNull()
    expect(sizeOf(Number.NaN)).toBeNull()
  })

  it('scales moves only where size costs no health, from the check-up\'s own $1B line', () => {
    const isFree = (band) => band.from >= HEALTH_LIMITS.marketCap.watchBelow
    const scaled = SIZE_BANDS.filter((band) => band.moveFactor < 1)

    expect(scaled.every(isFree)).toBe(true)
    expect(SIZE_BANDS.filter(isFree)).toEqual(scaled)
    expect(isScaledSize(910e6)).toBe(false)
    expect(isScaledSize(1e9)).toBe(true)
  })
})
