import { describe, expect, it } from 'vitest'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { cardOf } from '@/app/lib/habitat/cards'
import { KNOWN_COINS, bagSaleOf, cantSellOf, copycatOf } from '@/app/lib/habitat/copycats'
import { WSOL } from '@/app/lib/holdings/parse'
import { FIXTURE_NOW, makeSnapshot } from '@/app/lib/pet/fixtures'

const FAKE = 'Fake5o1111111111111111111111111111111111111'

describe('copycatOf', () => {
  it('finds a known ticker or name at another address, in any case', () => {
    expect(copycatOf({ address: FAKE, symbol: 'SOL', name: 'Moon' })).toEqual({ of: 'SOL' })
    expect(copycatOf({ address: FAKE, symbol: 'usdc', name: 'Moon' })).toEqual({ of: 'USDC' })
    expect(copycatOf({ address: FAKE, symbol: 'MOON', name: 'Jupiter' })).toEqual({ of: 'JUP' })
    expect(copycatOf({ address: FAKE, symbol: 'WIF', name: 'dogwifhat' })).toEqual({ of: 'WIF' })
  })

  it('leaves the real coins and other names alone', () => {
    const onSolana = KNOWN_COINS.filter((coin) => coin.address !== null)
    const real = onSolana.map((coin) => copycatOf({ ...coin, symbol: coin.ticker }))

    expect(real.every((found) => found === null)).toBe(true)
    expect(copycatOf({ address: WSOL, symbol: 'SOL', name: 'Wrapped SOL' })).toBeNull()
    expect(copycatOf({ address: USDC, symbol: 'USDC', name: 'USD Coin' })).toBeNull()
    expect(copycatOf({ address: FAKE, symbol: 'SOLX', name: 'Solana Kid' })).toBeNull()
    expect(copycatOf({ address: FAKE, symbol: null, name: null })).toBeNull()
  })

  it('leaves a namesake with real pools alone: more than one coin is called TRUMP', () => {
    const namesake = { address: FAKE, symbol: 'TRUMP', name: 'MAGA' }

    expect(copycatOf({ ...namesake, liquidityUsd: 2_000_000 })).toBeNull()
    expect(copycatOf({ ...namesake, liquidityUsd: 200_000 })).toBeNull()
    expect(copycatOf({ ...namesake, liquidityUsd: 199_999 })).toEqual({ of: 'TRUMP' })
    expect(copycatOf({ ...namesake, liquidityUsd: null })).toEqual({ of: 'TRUMP' })
  })
})

describe('a coin of another chain', () => {
  it('is a copycat on Solana with thin pools, and a pet with real ones', () => {
    const ada = { address: FAKE, symbol: 'ADA', name: 'Cardano Moon' }

    expect(copycatOf({ ...ada, liquidityUsd: 4_000 })).toEqual({ of: 'ADA' })
    expect(copycatOf({ address: FAKE, symbol: 'XBT', name: 'Bitcoin' })).toEqual({ of: 'BTC' })
    expect(copycatOf({ ...ada, liquidityUsd: 3_000_000 })).toBeNull()
  })
})

// A state with the check-up's bag row at `share` % of the pools.
const bagState = (share, copycat = null) => {
  return { copycat, vitals: [{ key: 'bag', value: share, verdict: 'bad' }] }
}

describe('cantSellOf', () => {
  it('says a copycat is not the real coin, and a bag over its pools can\'t be sold', () => {
    expect(cantSellOf({ copycat: { of: 'SOL' }, vitals: [] })).toEqual({
      kind: 'copycat',
      line: 'Not the real SOL. Same name, different coin.'
    })

    expect(cantSellOf(bagState(920))).toEqual({
      kind: 'stuck',
      line: 'Your bag is bigger than its pools. Most of it could not be sold.'
    })

    expect(cantSellOf({ copycat: null, vitals: [] })).toBeNull()
  })

  it('never calls a ghost a stuck bag, however big the bag is next to its pools', () => {
    expect(cantSellOf({ ...bagState(920), stage: 'ghost' })).toBeNull()
    expect(cantSellOf({ ...bagState(920, { of: 'SOL' }), stage: 'ghost' }).kind).toBe('copycat')
  })

  it('leaves a bag of 16% or 93% of its pools a normal pet', () => {
    expect(cantSellOf(bagState(16))).toBeNull()
    expect(cantSellOf(bagState(93))).toBeNull()
    expect(cantSellOf(bagState(100))).toBeNull()
  })
})

describe('bagSaleOf', () => {
  it('says what one sale fetches for a bag from 10% to 100% of its pools', () => {
    expect(bagSaleOf(bagState(14))).toEqual({
      share: 14,
      fetches: 78,
      line: 'Sold in one go, this bag would fetch about 78% of its listed value.'
    })

    expect(bagSaleOf(bagState(93)).fetches).toBe(35)
    expect(bagSaleOf(bagState(5))).toBeNull()
    expect(bagSaleOf(bagState(920))).toBeNull()
    expect(bagSaleOf(bagState(40, { of: 'SOL' }))).toBeNull()
    expect(bagSaleOf({ vitals: [] })).toBeNull()
  })
})

describe('a card', () => {
  it('marks a copycat on its state and says it can\'t be sold', () => {
    const fake = { address: FAKE, symbol: 'SOL', name: 'Solana', liquidityUsd: 900 }
    const snapshot = { ...makeSnapshot(), ...fake }
    const card = cardOf({ snapshot, now: FIXTURE_NOW, detail: 'full' })

    expect(card.state.copycat).toEqual({ of: 'SOL' })
    expect(card.cantSell.kind).toBe('copycat')
  })
})
