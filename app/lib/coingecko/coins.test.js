import { describe, expect, it } from 'vitest'
import {
  assetOf,
  isSolItself,
  marketCoinIdOf,
  shownAssetOf,
  takesCoinPrice
} from '@/app/lib/coingecko/coins'
import { USDC } from '@/app/lib/coingecko/stablecoins'

const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
const CBBTC = 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCaDvf2PyKUdQBgE5Ss'

describe('assetOf', () => {
  it('reads wrapped SOL as SOL by its mint, even without a coin id', () => {
    expect(assetOf(WRAPPED_SOL, null)).toEqual({ coinId: 'solana', symbol: 'SOL' })
  })

  it('reads every wrapped bitcoin as BTC', () => {
    const wrappers = ['coinbase-wrapped-btc', 'wrapped-btc-wormhole', 'zeus-netwok-zbtc', 'tbtc']

    for (const coinId of wrappers) {
      expect(assetOf(CBBTC, coinId)).toEqual({ coinId: 'bitcoin', symbol: 'BTC' })
    }
  })

  it('is null for a token that is its own coin', () => {
    expect(assetOf(BONK, 'bonk')).toBeNull()
    expect(assetOf(BONK, null)).toBeNull()
  })
})

describe('marketCoinIdOf', () => {
  it('takes the wrapped coin, else the token\'s own', () => {
    expect(marketCoinIdOf(CBBTC, 'coinbase-wrapped-btc')).toBe('bitcoin')
    expect(marketCoinIdOf(WRAPPED_SOL, null)).toBe('solana')
    expect(marketCoinIdOf(BONK, 'bonk')).toBe('bonk')
    expect(marketCoinIdOf(BONK, null)).toBeNull()
  })
})

describe('SOL itself', () => {
  it('is the wrapped SOL mint, where a wallet\'s own SOL is counted, and tracks no other coin', () => {
    expect(isSolItself(WRAPPED_SOL)).toBe(true)
    expect(isSolItself(CBBTC)).toBe(false)
    expect(shownAssetOf(WRAPPED_SOL, 'solana')).toBeNull()
    expect(shownAssetOf(CBBTC, 'coinbase-wrapped-btc')).toEqual({
      coinId: 'bitcoin',
      symbol: 'BTC'
    })
  })

  it('still takes SOL\'s own coin numbers and price', () => {
    expect(marketCoinIdOf(WRAPPED_SOL, 'solana')).toBe('solana')
    expect(takesCoinPrice(WRAPPED_SOL, 'solana')).toBe(true)
  })
})

describe('takesCoinPrice', () => {
  it('takes the coin price for wrapped tokens and stablecoins only', () => {
    expect(takesCoinPrice(CBBTC, 'coinbase-wrapped-btc')).toBe(true)
    expect(takesCoinPrice(USDC, 'usd-coin')).toBe(true)
    expect(takesCoinPrice(BONK, 'bonk')).toBe(false)
  })
})
