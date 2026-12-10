import { describe, expect, it } from 'vitest'
import { HOUR, MINUTE } from '@/app/lib/format'
import { FIXTURE_NOW, makeHolding, makeSnapshot } from '@/app/lib/pet/fixtures'
import {
  conditionsOf,
  isBigSelling,
  isPacking,
  isPriceFalling,
  isUnusualForIt
} from '@/app/lib/pet/engine/conditions'
import { readSignals } from '@/app/lib/pet/engine/signals'

const now = FIXTURE_NOW

const LIT_HOUR = {
  windowMinutes: 60,
  buyCount: 35,
  sellCount: 101,
  buyVolumeUsd: 245,
  sellVolumeUsd: 7_688,
  topSellersCount: 3,
  topSellersVolumeUsd: 7_323,
  topSellersShare: 0.952
}

const conditionsFor = ({ overrides = {}, holding = null, history = [] } = {}) => {
  const snapshot = makeSnapshot(overrides)

  return conditionsOf(readSignals({ snapshot, holding, history, now }))
}

const has = (condition, options) => conditionsFor(options).includes(condition)

// A real dump by default: 3 wallets sold $40K, 4% of the $1M pool and 20% of the day's
// volume, across 30 sells, and the price fell 5% in the hour.
const dump = (changes = {}) => ({
  liquidityUsd: 1_000_000,
  volumeUsd: { h24: 200_000 },
  change: { h1: -5 },
  sellPressure: {
    sellCount: 30,
    sellVolumeUsd: 60_000,
    buyVolumeUsd: 10_000,
    topSellersVolumeUsd: 40_000,
    topSellersShare: 0.67
  },
  ...changes
})

const dumpWith = (pressureChanges) => {
  const base = dump()

  return { ...base, sellPressure: { ...base.sellPressure, ...pressureChanges } }
}

const yesterday = (liquidityUsd, hoursAgo = 24) => [{ t: now - hoursAgo * HOUR, liquidityUsd }]

const newsAt = (publishedAt) => ({ news: [{ title: 'x', url: 'x', source: null, publishedAt }] })

const bag = (valueUsd) => makeHolding({ address: 'x', amount: 1, valueUsd, heldFor: 0 })

describe('the base snapshot', () => {
  it('has no conditions', () => {
    expect(conditionsFor()).toEqual([])
  })
})

describe('packing', () => {
  it.each([
    [15_001, 10_000, 0.5, true],
    [15_000, 10_000, 0.5, false],
    [15_001, 10_000, 0.4999, false],
    [20_000, 0, 1, true],
    [0, 0, 0, false]
  ])('sells %s, buys %s, top share %s: %s', (sells, buys, share, expected) => {
    const overrides = dumpWith({ sellVolumeUsd: sells, buyVolumeUsd: buys, topSellersShare: share })

    expect(has('packing', { overrides })).toBe(expected)
  })

  it('needs the top sellers to sell at least 2% of the liquidity', () => {
    expect(has('packing', { overrides: dumpWith({ topSellersVolumeUsd: 20_000 }) })).toBe(true)
    expect(has('packing', { overrides: dumpWith({ topSellersVolumeUsd: 19_999 }) })).toBe(false)
    expect(has('packing', { overrides: dump({ liquidityUsd: null }) })).toBe(false)
    expect(has('packing', { overrides: dump({ liquidityUsd: 0 }) })).toBe(false)
    expect(has('packing', { overrides: dumpWith({ topSellersVolumeUsd: null }) })).toBe(false)
  })

  it('needs at least 10 sells in the window', () => {
    expect(has('packing', { overrides: dumpWith({ sellCount: 10 }) })).toBe(true)
    expect(has('packing', { overrides: dumpWith({ sellCount: 9 }) })).toBe(false)
    expect(has('packing', { overrides: dumpWith({ sellCount: null }) })).toBe(false)
    expect(has('packing', { overrides: dumpWith({ windowMinutes: 10 }) })).toBe(true)
    expect(has('packing', { overrides: dumpWith({ windowMinutes: 9.9 }) })).toBe(false)
  })

  it('never fires for a stablecoin', () => {
    expect(has('packing', { overrides: dump() })).toBe(true)
    expect(has('packing', { overrides: dump({ isStablecoin: true }) })).toBe(false)
  })

  it('stays quiet on ordinary trading in a deep pool', () => {
    const ordinary = dumpWith({ topSellersVolumeUsd: 1_700, topSellersShare: 0.88 })

    expect(has('packing', { overrides: { ...ordinary, liquidityUsd: 1_400_000 } })).toBe(false)
  })

  it('needs sell pressure data', () => {
    expect(has('packing', { overrides: { sellPressure: null } })).toBe(false)
  })

  it('needs the top sellers to sell at least 10% of its own 24 hour volume', () => {
    expect(has('packing', { overrides: dump({ volumeUsd: { h24: 400_000 } }) })).toBe(true)
    expect(has('packing', { overrides: dump({ volumeUsd: { h24: 400_001 } }) })).toBe(false)
  })

  it('skips the volume test when the 24 hour volume is not known', () => {
    expect(has('packing', { overrides: dump({ volumeUsd: { h24: null } }) })).toBe(true)
    expect(has('packing', { overrides: dump({ volumeUsd: { h24: 0 } }) })).toBe(true)
  })

  it('needs the price down 1% or more in the last hour', () => {
    expect(has('packing', { overrides: dump({ change: { h1: -1 } }) })).toBe(true)
    expect(has('packing', { overrides: dump({ change: { h1: -0.99 } }) })).toBe(false)
    expect(has('packing', { overrides: dump({ change: { h1: 3 } }) })).toBe(false)
  })

  it('reads the last hour as it is, not scaled by market cap', () => {
    const bigCoin = { marketCapUsd: 20e9, change: { h1: -0.99 } }

    expect(has('packing', { overrides: dump(bigCoin) })).toBe(false)
  })

  it('skips the price test when the last hour is not known', () => {
    expect(has('packing', { overrides: dump({ change: { h1: null } }) })).toBe(true)
  })

  // Saved from the real LIT pool on 6 Dec 2026: bots keep a small SOL pool in line with the
  // coin's price elsewhere, so one-sided hours of this size are normal there.
  it('stays quiet on the bots of a coin priced elsewhere', () => {
    const lit = {
      liquidityUsd: 284_661,
      volumeUsd: { h24: 192_017 },
      change: { h1: -0.614 },
      marketCapUsd: null,
      sellPressure: LIT_HOUR
    }

    const signals = readSignals({ snapshot: makeSnapshot(lit), history: [], now })

    expect(isBigSelling(signals)).toBe(true)
    expect(isPacking(signals)).toBe(false)
    expect(isUnusualForIt(signals)).toBe(false)
    expect(isPriceFalling(signals)).toBe(false)
  })
})

describe('thin', () => {
  it.each([
    [80_000, true],
    [80_001, false],
    [10_000, true],
    [150_000, false]
  ])('liquidity %s against 100K yesterday: %s', (liquidityUsd, expected) => {
    const options = { overrides: { liquidityUsd }, history: yesterday(100_000) }

    expect(has('thin', options)).toBe(expected)
  })

  it('needs a reading at least 1h old', () => {
    const tooFresh = { overrides: { liquidityUsd: 10_000 }, history: yesterday(100_000, 0.5) }
    const oldEnough = { overrides: { liquidityUsd: 10_000 }, history: yesterday(100_000, 1) }

    expect(has('thin', tooFresh)).toBe(false)
    expect(has('thin', oldEnough)).toBe(true)
  })

  it('is off without history or current liquidity', () => {
    expect(has('thin', { overrides: { liquidityUsd: 1 } })).toBe(false)
    expect(has('thin', { overrides: { liquidityUsd: null }, history: yesterday(100) })).toBe(false)
  })
})

describe('nervous', () => {
  it.each([
    [10, null, true],
    [-10, null, true],
    [9.99, null, false],
    [-9.99, null, false],
    [4, 20e9, true],
    [3.99, 20e9, false],
    [6, 5e9, true],
    [10, 500e6, true],
    [9.99, 500e6, false],
    [null, null, false]
  ])('a %s%% hour at market cap %s: %s', (h1, marketCapUsd, expected) => {
    const overrides = { change: { h1 }, marketCapUsd }

    expect(has('nervous', { overrides })).toBe(expected)
  })
})

describe('news', () => {
  it.each([
    ['1 hour old', now - HOUR, true],
    ['exactly 24 hours old', now - 24 * HOUR, true],
    ['just over 24 hours old', now - 24 * HOUR - 1, false],
    ['dated a minute in the future', now + MINUTE, true],
    ['without a date', null, false]
  ])('an item %s: %s', (_, publishedAt, expected) => {
    expect(has('news', { overrides: newsAt(publishedAt) })).toBe(expected)
  })

  it('is off with no news or a broken list', () => {
    expect(has('news', { overrides: { news: [] } })).toBe(false)
    expect(has('news', { overrides: { news: null } })).toBe(false)
  })
})

describe('crowd', () => {
  it.each([
    [5, true],
    [4.99, false],
    [-10, false],
    [null, false]
  ])('holders %s%% in 7 days: %s', (holdersChange7d, expected) => {
    expect(has('crowd', { overrides: { holdersChange7d } })).toBe(expected)
  })
})

describe('leash', () => {
  it.each([
    ['mint active', { hasMintAuthority: true }, true],
    ['freeze active', { hasFreezeAuthority: true }, true],
    ['both off', { hasMintAuthority: false, hasFreezeAuthority: false }, false],
    ['both unknown', { hasMintAuthority: null, hasFreezeAuthority: null }, false],
    ['mint active on a coin over $1B', { hasMintAuthority: true, marketCapUsd: 2e9 }, false],
    ['mint active at exactly $1B', { hasMintAuthority: true, marketCapUsd: 1e9 }, true],
    ['freeze active on a stablecoin', { hasFreezeAuthority: true, isStablecoin: true }, false]
  ])('%s: %s', (_, overrides, expected) => {
    expect(has('leash', { overrides })).toBe(expected)
  })
})

describe('stuck', () => {
  it.each([
    [10_000, false],
    [10_001, true]
  ])('a $%s bag in a $100K pool: %s', (value, expected) => {
    const options = { overrides: { liquidityUsd: 100_000 }, holding: bag(value) }

    expect(has('stuck', options)).toBe(expected)
  })

  it('is off without a holding', () => {
    expect(has('stuck', { overrides: { liquidityUsd: 1 } })).toBe(false)
  })
})

describe('order', () => {
  it('lists the most important first', () => {
    const overrides = {
      ...dumpWith({ sellVolumeUsd: 50_000, buyVolumeUsd: 1_000, topSellersShare: 0.9 }),
      liquidityUsd: 60_000,
      hasMintAuthority: true,
      change: { h1: -15 },
      holdersChange7d: 9,
      volumeUsd: { h24: 500 },
      ...newsAt(now)
    }

    const options = { overrides, history: yesterday(100_000), holding: bag(7_000) }

    expect(conditionsFor(options)).toEqual([
      'packing',
      'thin',
      'stuck',
      'leash',
      'news',
      'nervous',
      'asleep',
      'crowd'
    ])
  })
})
