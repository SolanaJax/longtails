import { describe, expect, it } from 'vitest'
import { HOUR } from '@/app/lib/format'
import { FIXTURE_NOW, makeHolding, makeSnapshot } from '@/app/lib/pet/fixtures'
import { liquidityTrendOf, readSignals } from '@/app/lib/pet/engine/signals'

const now = FIXTURE_NOW

const reading = (hoursAgo, liquidityUsd) => ({
  t: now - hoursAgo * HOUR,
  liquidityUsd,
  holdersCount: null,
  priceUsd: null
})

describe('liquidity trend', () => {
  it('compares with the reading closest to 24h ago', () => {
    const history = [reading(48, 50_000), reading(25, 100_000), reading(12, 90_000)]
    const trend = liquidityTrendOf({ history, liquidity: 66_000, now })

    expect(trend.changePercent).toBe(-34)
    expect(trend.dropPercent).toBe(34)
    expect(trend.sinceMs).toBe(25 * HOUR)
  })

  it('uses a newer reading when that is all there is, as long as it is 1h old', () => {
    const trend = liquidityTrendOf({ history: [reading(1, 100_000)], liquidity: 80_000, now })

    expect(trend.dropPercent).toBe(20)
    expect(trend.sinceMs).toBe(HOUR)
  })

  it('needs at least 1h of history', () => {
    const history = [reading(0.99, 100_000), reading(0.2, 100_000)]

    expect(liquidityTrendOf({ history, liquidity: 10_000, now })).toBeNull()
  })

  it('ignores readings in the future, without liquidity or with zero liquidity', () => {
    const history = [
      reading(-5, 100_000),
      reading(20, null),
      reading(22, 0),
      { t: null, liquidityUsd: 5 },
      null
    ]

    expect(liquidityTrendOf({ history, liquidity: 10_000, now })).toBeNull()
  })

  it('is null without current liquidity or without history', () => {
    expect(liquidityTrendOf({ history: [reading(24, 100)], liquidity: null, now })).toBeNull()
    expect(liquidityTrendOf({ history: [], liquidity: 100, now })).toBeNull()
    expect(liquidityTrendOf({ history: null, liquidity: 100, now })).toBeNull()
  })

  it('compares only readings of the same kind: the pools that look real, or the total', () => {
    const total = reading(24, 16e9)
    const pools = { ...reading(20, 40e6), liquidityFrom: 'pools' }
    const history = [total, pools]
    const fromPools = liquidityTrendOf({ history, liquidity: 50e6, now, from: 'pools' })
    const fromTotal = liquidityTrendOf({ history, liquidity: 16e9, now })

    expect(fromPools.changePercent).toBe(25)
    expect(fromPools.sinceMs).toBe(20 * HOUR)
    expect(fromTotal.changePercent).toBe(0)
    expect(liquidityTrendOf({ history: [total], liquidity: 50e6, now, from: 'pools' })).toBeNull()
  })

  it('reads the kind off the snapshot', () => {
    const total = reading(24, 16e9)
    const pools = { ...reading(20, 40e6), liquidityFrom: 'pools' }
    const liquidityPools = { counted: [], leftOut: [] }
    const fromPools = makeSnapshot({ liquidityUsd: 50e6, liquidityPools })
    const trendOf = (snapshot, history) => {
      return readSignals({ snapshot, holding: null, history, now }).liquidityTrend
    }

    expect(trendOf(fromPools, [total])).toBeNull()
    expect(trendOf(fromPools, [total, pools]).changePercent).toBe(25)
    expect(trendOf(makeSnapshot({ liquidityUsd: 16e9 }), [total, pools]).changePercent).toBe(0)
  })

  it('shows growth as a negative drop', () => {
    const trend = liquidityTrendOf({ history: [reading(24, 100_000)], liquidity: 150_000, now })

    expect(trend.changePercent).toBe(50)
    expect(trend.dropPercent).toBe(-50)
  })
})

describe('bag share', () => {
  const signalsFor = (holding, overrides = {}) => {
    return readSignals({ snapshot: makeSnapshot(overrides), holding, history: [], now })
  }

  it('divides the bag value by pool liquidity', () => {
    const holding = makeHolding({ address: 'x', amount: 1, valueUsd: 14_000, heldFor: 0 })

    expect(signalsFor(holding, { liquidityUsd: 100_000 }).bagShare).toBe(14)
  })

  it('works out the value from amount and price when the value is missing', () => {
    const holding = makeHolding({ address: 'x', amount: 1000, valueUsd: null, heldFor: 0 })
    const signals = signalsFor(holding, { priceUsd: 2, liquidityUsd: 100_000 })

    expect(signals.bagValue).toBe(2000)
    expect(signals.bagShare).toBe(2)
  })

  it('is null without a holding, a value, or liquidity', () => {
    const noValue = makeHolding({ address: 'x', amount: 1000, valueUsd: null, heldFor: 0 })
    const holding = makeHolding({ address: 'x', amount: 1, valueUsd: 10, heldFor: 0 })

    expect(signalsFor(null).bagShare).toBeNull()
    expect(signalsFor(noValue, { priceUsd: null }).bagShare).toBeNull()
    expect(signalsFor(holding, { liquidityUsd: null }).bagShare).toBeNull()
    expect(signalsFor(holding, { liquidityUsd: 0 }).bagShare).toBeNull()
  })
})

describe('reading a snapshot', () => {
  describe('a token launched in the last day', () => {
    const snapshot = makeSnapshot({ launchedAt: now - 5 * HOUR })
    const heldFor = (hours) => {
      const ms = hours === null ? null : hours * HOUR
      const holding = makeHolding({ address: 'x', amount: 1, valueUsd: 1, heldFor: ms })

      return readSignals({ snapshot, holding, now }).launchedMsAgo
    }

    it('is new when the wallet got it after the launch, or nobody knows when', () => {
      expect(heldFor(1)).toBe(5 * HOUR)
      expect(heldFor(null)).toBe(5 * HOUR)
      expect(readSignals({ snapshot, holding: null, now }).launchedMsAgo).toBe(5 * HOUR)
    })

    // CoinGecko re-dates old pools: a coin with no coin data then looks new.
    it('is never new when the wallet held it before that date', () => {
      expect(heldFor(30 * 24)).toBeNull()
      expect(heldFor(6)).toBeNull()
    })
  })

  it('turns broken values into null', () => {
    const signals = readSignals({
      snapshot: makeSnapshot({
        priceUsd: NaN,
        liquidityUsd: '1000',
        gtScore: Infinity,
        hasMintAuthority: 'yes',
        txns: { h1: null, h24: { buys: 4, sells: null } }
      }),
      now
    })

    expect(signals.priceUsd).toBeNull()
    expect(signals.liquidity).toBeNull()
    expect(signals.gtScore).toBeNull()
    expect(signals.hasMint).toBeNull()
    expect(signals.trades24).toBeNull()
  })

  it('needs buy volume, sell volume and top share for sell pressure', () => {
    const partial = makeSnapshot({ sellPressure: { buyVolumeUsd: null } })

    expect(readSignals({ snapshot: partial, now }).sellPressure).toBeNull()
  })

  it('survives an empty or missing snapshot', () => {
    expect(() => readSignals({ snapshot: {}, now })).not.toThrow()
    expect(() => readSignals({ snapshot: null, now })).not.toThrow()
  })

  it('skips authority checks for stablecoins and coins over $1B', () => {
    const skipped = (overrides) => readSignals({ snapshot: makeSnapshot(overrides), now })

    expect(skipped({ isStablecoin: true, marketCapUsd: 5e6 }).authoritySkipped).toBe(true)
    expect(skipped({ marketCapUsd: 1e9 + 1 }).authoritySkipped).toBe(true)
    expect(skipped({ marketCapUsd: 1e9 }).authoritySkipped).toBe(false)
    expect(skipped({ marketCapUsd: null }).authoritySkipped).toBe(false)
  })
})
