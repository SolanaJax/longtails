import { describe, expect, it } from 'vitest'
import { HOUR } from '@/app/lib/format'
import { FIXTURE_NOW, makeHolding, makeSnapshot } from '@/app/lib/pet/fixtures'
import { healthOf, judgeHealth, judgementOf } from '@/app/lib/pet/engine/health'
import { readSignals } from '@/app/lib/pet/engine/signals'

const now = FIXTURE_NOW

// A $1B coin: big enough that its size costs nothing, not so big that checks are skipped.
const SIZED = { marketCapUsd: 1e9, fdvUsd: 1e9 }

const judge = ({ overrides = {}, holding = null, history = [] } = {}) => {
  const snapshot = makeSnapshot({ ...SIZED, ...overrides })
  const signals = readSignals({ snapshot, holding, history, now })
  const judgements = judgeHealth(signals)

  return { judgements, health: healthOf(judgements) }
}

const checkFor = (key, options) => {
  const { judgements, health } = judge(options)

  return { ...judgementOf(judgements, key), health }
}

const yesterday = (liquidityUsd) => [{ t: now - 24 * HOUR, liquidityUsd }]

const bag = (valueUsd) => makeHolding({ address: 'x', amount: 1, valueUsd, heldFor: 0 })

const liquidityFrom200K = (liquidityUsd) => ({
  overrides: { liquidityUsd },
  history: yesterday(200_000)
})

const bagIn100K = (valueUsd) => ({
  overrides: { liquidityUsd: 100_000 },
  holding: bag(valueUsd)
})

describe('baseline', () => {
  it('starts at 100 for a token with nothing wrong', () => {
    expect(judge().health).toBe(100)
  })
})

describe('health checks', () => {
  it.each([
    ['liquidity', { overrides: { liquidityUsd: 100_000 } }, 'good', 100],
    ['liquidity', { overrides: { liquidityUsd: 99_999 } }, 'watch', 85],
    ['liquidity', { overrides: { liquidityUsd: 20_000 } }, 'watch', 85],
    ['liquidity', { overrides: { liquidityUsd: 19_999 } }, 'bad', 65],
    ['liquidity', { overrides: { liquidityUsd: null } }, 'unknown', 100],
    ['gtScore', { overrides: { gtScore: 60 } }, 'good', 100],
    ['gtScore', { overrides: { gtScore: 59.9 } }, 'watch', 90],
    ['gtScore', { overrides: { gtScore: 30 } }, 'watch', 90],
    ['gtScore', { overrides: { gtScore: 29.9 } }, 'bad', 75],
    ['gtScore', { overrides: { gtScore: null } }, 'unknown', 100],
    ['topHolders', { overrides: { holders: { top10Percent: 50 } } }, 'good', 100],
    ['topHolders', { overrides: { holders: { top10Percent: 50.1 } } }, 'watch', 90],
    ['topHolders', { overrides: { holders: { top10Percent: 80 } } }, 'watch', 90],
    ['topHolders', { overrides: { holders: { top10Percent: 80.1 } } }, 'bad', 75],
    ['topHolders', { overrides: { holders: null } }, 'unknown', 100],
    ['mintAuthority', { overrides: { hasMintAuthority: false } }, 'good', 100],
    ['mintAuthority', { overrides: { hasMintAuthority: true } }, 'watch', 90],
    ['mintAuthority', { overrides: { hasMintAuthority: null } }, 'unknown', 100],
    ['freezeAuthority', { overrides: { hasFreezeAuthority: false } }, 'good', 100],
    ['freezeAuthority', { overrides: { hasFreezeAuthority: true } }, 'watch', 90],
    ['freezeAuthority', { overrides: { hasFreezeAuthority: null } }, 'unknown', 100],
    ['liquidityChange', liquidityFrom200K(180_001), 'good', 100],
    ['liquidityChange', liquidityFrom200K(180_000), 'watch', 85],
    ['liquidityChange', liquidityFrom200K(174_000), 'watch', 85],
    ['liquidityChange', liquidityFrom200K(100_001), 'watch', 85],
    ['liquidityChange', liquidityFrom200K(100_000), 'bad', 65],
    ['liquidityChange', { overrides: { liquidityUsd: 100_000 } }, 'unknown', 100],
    ['bag', bagIn100K(2_000), 'good', 100],
    ['bag', bagIn100K(2_001), 'watch', 95],
    ['bag', bagIn100K(10_000), 'watch', 95],
    ['bag', bagIn100K(10_001), 'bad', 85],
    ['bag', { overrides: { liquidityUsd: 100_000 } }, 'unknown', 100]
  ])('%s with %j is %s, health %s', (key, options, verdict, health) => {
    const check = checkFor(key, options)

    expect(check.verdict).toBe(verdict)
    expect(check.health).toBe(health)
  })
})

describe('authority skip rule', () => {
  const bothActive = { hasMintAuthority: true, hasFreezeAuthority: true }

  it.each([
    ['a stablecoin', { ...bothActive, isStablecoin: true }, 100, true],
    ['a coin just over $1B', { ...bothActive, marketCapUsd: 1e9 + 1 }, 100, true],
    ['a coin at exactly $1B', { ...bothActive, marketCapUsd: 1e9 }, 80, false],
    ['a coin with an unknown market cap', { ...bothActive, marketCapUsd: null }, 80, false]
  ])('%s', (_, overrides, health, skipped) => {
    const { judgements } = judge({ overrides })
    const mint = judgementOf(judgements, 'mintAuthority')

    expect(healthOf(judgements)).toBe(health)
    expect(mint.skipped).toBe(skipped)
    expect(mint.verdict).toBe(skipped ? 'good' : 'watch')
  })
})

describe('market cap', () => {
  it.each([
    [1e9, 'good', 100],
    [999_999_999, 'watch', 85],
    [10e6, 'watch', 85],
    [9_999_999, 'bad', 75],
    [1e6, 'bad', 75],
    [999_999, 'bad', 65]
  ])('$%s is %s, health %s', (marketCapUsd, verdict, health) => {
    const check = checkFor('marketCap', { overrides: { marketCapUsd, fdvUsd: null } })

    expect(check.verdict).toBe(verdict)
    expect(check.health).toBe(health)
  })

  it('uses the fully diluted value when there is no market cap, and 0 as not known', () => {
    expect(checkFor('marketCap', { overrides: { marketCapUsd: null, fdvUsd: 5e6 } }).health)
      .toBe(75)

    const unknown = checkFor('marketCap', { overrides: { marketCapUsd: 0, fdvUsd: 0 } })

    expect(unknown.verdict).toBe('unknown')
    expect(unknown.health).toBe(100)
  })
})

describe('backed tokens', () => {
  const smallAndActive = {
    marketCapUsd: 114e6,
    hasMintAuthority: true,
    hasFreezeAuthority: true,
    holders: { top10Percent: 67 }
  }

  it.each([
    ['a staking token', { coinId: 'socean-staked-sol' }],
    ['a wrapped coin', { coinId: 'coinbase-wrapped-btc', asset: { coinId: 'bitcoin', symbol: 'BTC' } }],
    ['a bridged coin', { coinId: 'wormhole-bridged-hype' }],
    ['a tokenized stock', { coinId: 'tesla-xstock' }],
    ['tokenized gold', { coinId: 'pax-gold' }],
    ['a stablecoin', { isStablecoin: true }],
    ['a token in a liquid staking category', { categories: ['Liquid Staking Tokens'] }]
  ])('%s pays nothing for minting, freezing, its top wallets or its size', (_, overrides) => {
    const { judgements, health } = judge({ overrides: { ...smallAndActive, ...overrides } })
    const skipped = ['mintAuthority', 'freezeAuthority', 'topHolders', 'marketCap']
    const isSkipped = (key) => judgementOf(judgements, key).skipped

    expect(health).toBe(100)
    expect(skipped.map(isSkipped)).toEqual([true, true, true, true])
  })

  it('reads the coin id and categories, never the name', () => {
    const overrides = { ...smallAndActive, name: 'Staked Wrapped Doge', coinId: 'doge-staker' }

    expect(judge({ overrides }).health).toBe(55)
  })
})

describe('top 10 wallets of a big coin', () => {
  it('cost nothing above $1B, where they are mostly exchanges and funds', () => {
    const big = checkFor('topHolders', {
      overrides: { marketCapUsd: 1e9 + 1, holders: { top10Percent: 60 } }
    })

    const smaller = checkFor('topHolders', { overrides: { holders: { top10Percent: 60 } } })

    expect(big.skipped).toBe(true)
    expect(big.health).toBe(100)
    expect(smaller.verdict).toBe('watch')
  })
})

// A stablecoin's price now and in two earlier readings, 10 and 20 minutes ago.
const stableAt = (priceUsd) => ({
  overrides: { priceUsd, isStablecoin: true },
  history: [20, 10].map((minutes) => ({
    t: now - minutes * 60_000,
    liquidityUsd: null,
    holdersCount: null,
    priceUsd
  }))
})

describe('a stablecoin off its peg', () => {
  it.each([
    [0.995, 'good', 0],
    [0.98, 'watch', 20],
    [1.025, 'watch', 25],
    [0.962, 'bad', 38],
    [0.95, 'bad', 50],
    [0.7, 'bad', 60]
  ])('at $%s: %s, costs %s (10 points a percent off $1, at most 60)', (price, verdict, cost) => {
    const peg = checkFor('peg', stableAt(price))

    expect(peg.verdict).toBe(verdict)
    expect(peg.penalty).toBe(cost)
  })

  it('costs nothing while too few readings say the price stayed off', () => {
    const peg = checkFor('peg', { overrides: { priceUsd: 0.9, isStablecoin: true } })

    expect(peg.penalty).toBe(0)
  })

  it('never costs a coin that is not a stablecoin', () => {
    const peg = checkFor('peg', { overrides: { priceUsd: 0.5 } })

    expect(peg).toMatchObject({ verdict: 'good', penalty: 0, skipped: true })
  })
})

describe('adding up', () => {
  it('takes off points for each problem', () => {
    const overrides = { liquidityUsd: 40_000, gtScore: 50, hasMintAuthority: true }

    expect(judge({ overrides }).health).toBe(65)
  })

  it('never goes below 0', () => {
    const overrides = {
      liquidityUsd: 5_000,
      gtScore: 10,
      holders: { top10Percent: 90 },
      hasMintAuthority: true,
      hasFreezeAuthority: true
    }

    const result = judge({ overrides, history: yesterday(100_000), holding: bag(2_500) })

    expect(result.health).toBe(0)
  })
})

describe('big sellers', () => {
  const dump = {
    windowMinutes: 60,
    sellCount: 40,
    buyVolumeUsd: 1_000,
    sellVolumeUsd: 50_000,
    topSellersCount: 3,
    topSellersVolumeUsd: 41_234,
    topSellersShare: 0.82
  }

  const dumping = { sellPressure: dump, change: { h1: -4 }, volumeUsd: { h24: 300_000 } }

  it('cost 20 points when a few wallets dump a real part of the pools', () => {
    expect(checkFor('sellers', { overrides: dumping })).toMatchObject({
      verdict: 'bad',
      penalty: 20,
      health: 80
    })
  })

  it('cost nothing on a calm day or a stablecoin', () => {
    const calm = { sellPressure: { ...dump, sellVolumeUsd: 1_000 } }
    const stable = { ...dumping, isStablecoin: true, priceUsd: 1 }

    expect(checkFor('sellers', { overrides: calm })).toMatchObject({ penalty: 0, health: 100 })
    expect(checkFor('sellers', { overrides: stable }).penalty).toBe(0)
  })
})
