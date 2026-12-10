import { describe, expect, it } from 'vitest'
import { FIXTURE_NOW, makeSnapshot, steadyPrices } from '@/app/lib/pet/fixtures'
import { derivePetState } from '@/app/lib/pet/engine'
import { moodForChange, moodLabelOf, moodOf } from '@/app/lib/pet/engine/mood'
import { readSignals, scaleFactorOf } from '@/app/lib/pet/engine/signals'

const moodFor = (overrides, history = []) => {
  const signals = readSignals({ snapshot: makeSnapshot(overrides), history, now: FIXTURE_NOW })

  return moodOf(signals)
}

const changes = (h24, h1 = 0) => ({ change: { m5: 0, h1, h6: 0, h24 } })

describe('mood bands', () => {
  it.each([
    [80, 'ecstatic'],
    [25, 'ecstatic'],
    [24.99, 'happy'],
    [8, 'happy'],
    [7.99, 'calm'],
    [0, 'calm'],
    [-7.99, 'calm'],
    [-8, 'worried'],
    [-19.99, 'worried'],
    [-20, 'sad'],
    [-39.99, 'sad'],
    [-40, 'devastated'],
    [-95, 'devastated']
  ])('a scaled 24h change of %s is %s', (change, mood) => {
    expect(moodForChange(change)).toBe(mood)
    expect(moodFor(changes(change)).mood).toBe(mood)
  })
})

describe('market cap scaling', () => {
  it.each([
    [50e9, 0.4],
    [10e9, 0.4],
    [10e9 - 1, 0.6],
    [1e9, 0.6],
    [1e9 - 1, 1],
    [100e6, 1],
    [5e6, 1],
    [null, 1]
  ])('a market cap of %s divides by %s', (marketCap, factor) => {
    expect(scaleFactorOf(marketCap)).toBe(factor)
  })

  it.each([
    [20e9, 10, 'ecstatic'],
    [20e9, 9.99, 'happy'],
    [20e9, -3.2, 'worried'],
    [20e9, -3.19, 'calm'],
    [5e9, 15, 'ecstatic'],
    [5e9, -12, 'sad'],
    [500e6, 20, 'happy'],
    [500e6, -8, 'worried'],
    [500e6, -6.4, 'calm'],
    [50e6, 20, 'happy'],
    [null, -8, 'worried']
  ])('cap %s with a %s%% day is %s', (marketCapUsd, h24, mood) => {
    expect(moodFor({ marketCapUsd, ...changes(h24) }).mood).toBe(mood)
  })
})

describe('the last hour', () => {
  it.each([
    [0, 10, 'calm'],
    [0, -10, 'calm'],
    [30, 15, 'ecstatic'],
    [-50, -15, 'devastated'],
    [-25, 12, 'sad'],
    [10, -12, 'happy']
  ])('never moves the face: a %s%% day with a %s%% hour is %s', (h24, h1, mood) => {
    expect(moodFor(changes(h24, h1))).toEqual({ mood, baseMood: mood, nudged: false })
  })

  it('ignores a missing hour', () => {
    expect(moodFor({ change: { h1: null, h24: 12 } }).mood).toBe('happy')
  })
})

describe('missing data', () => {
  it('is calm without a 24h change, even with a big hour', () => {
    expect(moodFor({ change: { h1: 30, h24: null } })).toEqual({
      mood: 'calm',
      baseMood: 'calm',
      nudged: false
    })
  })

  it('is calm when the whole change object is missing', () => {
    expect(moodFor({ change: null }).mood).toBe('calm')
  })
})

describe('stablecoins', () => {
  const stable = (priceUsd, extra = {}) => {
    return moodFor({ isStablecoin: true, priceUsd, ...extra }, steadyPrices(priceUsd))
  }

  it.each([
    [1, 'calm'],
    [1.01, 'calm'],
    [1.0101, 'worried'],
    [0.99, 'calm'],
    [0.9899, 'worried'],
    [1.03, 'worried'],
    [1.0301, 'devastated'],
    [0.97, 'worried'],
    [0.9699, 'devastated'],
    [0.5, 'devastated']
  ])('a price of $%s is %s', (price, mood) => {
    expect(stable(price).mood).toBe(mood)
  })

  it('ignores price changes and the hour nudge', () => {
    expect(stable(1, changes(-30, -20)).mood).toBe('calm')
    expect(stable(0.98, changes(40, 20)).mood).toBe('worried')
  })

  it('is calm without a price', () => {
    expect(stable(null).mood).toBe('calm')
  })

  it('needs the price off in 3 readings over 10 minutes, not one odd reading', () => {
    const offOnce = { isStablecoin: true, priceUsd: 0.9882 }
    const minutesAgo = (minutes, priceUsd) => ({ t: FIXTURE_NOW - minutes * 60_000, priceUsd })

    expect(moodFor(offOnce).mood).toBe('calm')
    expect(moodFor(offOnce, steadyPrices(1)).mood).toBe('calm')
    expect(moodFor(offOnce, [minutesAgo(5, 0.988), minutesAgo(2, 0.988)]).mood).toBe('calm')
    expect(moodFor(offOnce, [minutesAgo(12, 0.988), minutesAgo(6, 0.988)]).mood).toBe('worried')
    expect(moodFor(offOnce, [minutesAgo(12, 0.95), minutesAgo(6, 0.95)]).mood).toBe('worried')
  })
})

describe('moodLabelOf', () => {
  it('says asleep for a calm pet nobody trades, and keeps a real move as its mood', () => {
    expect(moodLabelOf({ mood: 'calm', conditions: ['asleep'] })).toBe('Asleep')
    expect(moodLabelOf({ mood: 'devastated', conditions: ['asleep'] })).toBe('Wrecked')
    expect(moodLabelOf({ mood: 'calm', conditions: [] })).toBe('Calm')
    expect(moodLabelOf(null)).toBeNull()
  })

  it('still says asleep when the pet is drawn without its conditions', () => {
    const quiet = { volumeUsd: { h1: 0, h24: 0 }, liquidityUsd: 3_200 }
    const pet = derivePetState({ snapshot: makeSnapshot(quiet), now: FIXTURE_NOW })
    const busy = derivePetState({ snapshot: makeSnapshot(), now: FIXTURE_NOW })

    expect(pet.conditions).toContain('asleep')
    expect(moodLabelOf({ ...pet, conditions: [] })).toBe('Asleep')
    expect(moodLabelOf({ ...busy, conditions: [] })).toBe('Calm')
  })
})
