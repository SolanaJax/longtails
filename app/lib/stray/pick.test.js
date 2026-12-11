import { describe, expect, it } from 'vitest'
import { STRAY_POOL, strayFactsOf, strayMintOf, strayOrderOf } from '@/app/lib/stray/pick'

const coinOf = (id) => ({ id, symbol: id.slice(0, 3), name: id })

const COINS = ['punch-2', 'bluzo', 'float', 'twostrangers', 'etchy', 'elizaos'].map(coinOf)

const idsOf = (coins) => coins.map((coin) => coin.id)

describe('STRAY_POOL', () => {
  it('asks for small coins that trade', () => {
    expect(STRAY_POOL.minMarketCapUsd).toBeLessThan(STRAY_POOL.maxMarketCapUsd)
    expect(STRAY_POOL.maxMarketCapUsd).toBeLessThanOrEqual(5_000_000)
    expect(STRAY_POOL.minVolumeUsd).toBeGreaterThan(0)
  })
})

describe('strayFactsOf', () => {
  it('reads one row of the filter\'s answer', () => {
    const row = {
      id: 'bluzo',
      symbol: 'blz',
      name: 'Bluzo',
      market_cap: 2171722,
      total_volume: 1547313,
      price_change_percentage_24h: 8.99969
    }

    expect(strayFactsOf(row)).toEqual({
      coinId: 'bluzo',
      symbol: 'BLZ',
      name: 'Bluzo',
      marketCapUsd: 2171722,
      volume24hUsd: 1547313,
      change24h: 8.99969
    })
  })

  it('keeps a missing number as null, never a made up one', () => {
    const facts = strayFactsOf({ id: 'x', symbol: 'x', name: 'X', market_cap: null })

    expect(facts.marketCapUsd).toBeNull()
    expect(facts.volume24hUsd).toBeNull()
    expect(facts.change24h).toBeNull()
  })
})

describe('strayOrderOf', () => {
  it('gives the same order all day, whatever order the list came in', () => {
    const order = idsOf(strayOrderOf(COINS, '2026-12-11'))
    const turned = idsOf(strayOrderOf([...COINS].reverse(), '2026-12-11'))

    expect(order).toHaveLength(COINS.length)
    expect(turned).toEqual(order)
  })

  it('changes with the day', () => {
    const days = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']
    const firsts = new Set(days.map((day) => strayOrderOf(COINS, day)[0].id))

    expect(firsts.size).toBeGreaterThan(1)
  })

  it('does not move the others when a coin joins or leaves the list', () => {
    const order = idsOf(strayOrderOf(COINS, '2026-12-11'))
    const withNew = idsOf(strayOrderOf([...COINS, coinOf('newcomer')], '2026-12-11'))
    const withoutLast = idsOf(strayOrderOf(COINS.slice(0, -1), '2026-12-11'))

    expect(withNew.filter((id) => id !== 'newcomer')).toEqual(order)
    expect(withoutLast).toEqual(order.filter((id) => id !== 'elizaos'))
  })

  it('drops rows without a coin id', () => {
    expect(strayOrderOf([{ symbol: 'x' }, null, coinOf('bluzo')], '2026-12-11')).toHaveLength(1)
  })
})

describe('strayMintOf', () => {
  const MINT = 'B79vBm5GccEPLFkxs1X6ibL2BxeqHhY54E2VKBz158V7'

  it('gives the Solana address of a coin born on Solana', () => {
    const coin = { asset_platform_id: 'solana', platforms: { solana: MINT }, categories: ['Meme'] }

    expect(strayMintOf(coin)).toBe(MINT)
  })

  it('skips a coin born on another chain, whose Solana token is a bridged copy', () => {
    const coin = { asset_platform_id: 'chiliz', platforms: { chiliz: '0xfe', solana: MINT } }

    expect(strayMintOf(coin)).toBeNull()
  })

  it('skips a stablecoin and a coin with no Solana address', () => {
    const stable = {
      asset_platform_id: 'solana',
      platforms: { solana: MINT },
      categories: ['Stablecoins', 'Solana Ecosystem']
    }

    expect(strayMintOf(stable)).toBeNull()
    expect(strayMintOf({ asset_platform_id: 'solana', platforms: {} })).toBeNull()
    expect(strayMintOf(null)).toBeNull()
  })
})
