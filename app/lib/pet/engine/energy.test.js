import { describe, expect, it } from 'vitest'
import { FIXTURE_NOW, makeSnapshot } from '@/app/lib/pet/fixtures'
import { energyOf, isAsleep } from '@/app/lib/pet/engine/energy'
import { readSignals } from '@/app/lib/pet/engine/signals'

describe('energy from turnover', () => {
  it.each([
    [0, 10],
    [0.01, 10],
    [0.05, 10],
    [0.0501, 10],
    [0.1, 29],
    [Math.sqrt(0.05), 50],
    [0.5, 71],
    [0.99, 90],
    [1, 90],
    [7.5, 90]
  ])('a turnover of %s is %s', (turnover, energy) => {
    expect(energyOf(turnover)).toBe(energy)
  })

  it('is 50 when turnover is unknown', () => {
    expect(energyOf(null)).toBe(50)
  })

  it('rises with turnover', () => {
    const levels = [0.06, 0.1, 0.2, 0.4, 0.8].map(energyOf)
    const sorted = [...levels].sort((a, b) => a - b)

    expect(levels).toEqual(sorted)
    expect(new Set(levels).size).toBe(levels.length)
  })
})

const asleepFor = ({ trades, volume }) => {
  const txns = trades === null
    ? { h1: null, h24: null }
    : { h24: { buys: trades, sells: 0, buyers: 0, sellers: 0 } }

  const snapshot = makeSnapshot({ txns, volumeUsd: { h1: null, h24: volume } })

  return isAsleep(readSignals({ snapshot, now: FIXTURE_NOW }))
}

describe('asleep', () => {
  it.each([
    [9, 50_000, false],
    [9, 999, true],
    [10, 50_000, false],
    [500, 999, true],
    [500, 1000, false],
    [0, 0, true],
    [null, 999, true],
    [null, 1000, false],
    [9, null, true],
    [10, null, false],
    [null, null, false]
  ])('%s trades and $%s volume: asleep is %s', (trades, volume, asleep) => {
    expect(asleepFor({ trades, volume })).toBe(asleep)
  })
})
