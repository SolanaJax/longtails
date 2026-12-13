import { describe, expect, it } from 'vitest'
import { burnProofProblemOf, checkedValueOf } from '@/app/lib/solana/ghostProof'

const SOURCE = { endpoint: '/onchain/networks/solana/tokens/multi', fetchedAt: 1 }

// Shaped like the data layer's snapshots, trimmed to what the death rule reads
const snapshotOf = (changes = {}) => ({
  address: 'mint',
  liquidityUsd: 0,
  topPoolAddress: null,
  volumeUsd: { h1: null, h24: null },
  txns: { h1: null, h24: null },
  sources: { topPoolAddress: SOURCE, liquidityUsd: SOURCE },
  listed: true,
  ...changes
})

const drained = snapshotOf({
  liquidityUsd: 120,
  topPoolAddress: 'pool',
  volumeUsd: { h1: 0, h24: 0 },
  txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } }
})

const ghostOf = (snapshot, valueUsd = null) => ({ holding: { valueUsd }, snapshot })

// No top pool and a little liquidity left, with no trades: dead, but Coingecko has no price
const noTopPoolWith = (liquidityUsd) => snapshotOf({
  liquidityUsd,
  volumeUsd: { h1: 0, h24: 0 },
  txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } }
})

describe('checkedValueOf', () => {
  it('counts a token with no pool at all as worth nothing', () => {
    expect(checkedValueOf(ghostOf(snapshotOf()))).toBe(0)
  })

  it('uses the holding value otherwise, and null when unknown', () => {
    expect(checkedValueOf(ghostOf(drained, 0.4))).toBe(0.4)
    expect(checkedValueOf(ghostOf(drained, null))).toBe(null)
    expect(checkedValueOf(ghostOf(snapshotOf({ sources: {} }), null))).toBe(null)
  })

  it('counts a token with no top pool and at most $1 of liquidity as worth that liquidity', () => {
    expect(checkedValueOf(ghostOf(noTopPoolWith(0.04)))).toBe(0.04)
    expect(checkedValueOf(ghostOf(noTopPoolWith(1)))).toBe(1)
    expect(checkedValueOf(ghostOf(noTopPoolWith(0.5), 0.2))).toBe(0.2)
  })

  it('never guesses a value from more liquidity, a top pool or an unclear answer', () => {
    const withPool = { ...noTopPoolWith(0.5), topPoolAddress: 'pool' }
    const unclear = { ...noTopPoolWith(0.5), sources: {} }

    expect(checkedValueOf(ghostOf(noTopPoolWith(1.01)))).toBe(null)
    expect(checkedValueOf(ghostOf(noTopPoolWith(490)))).toBe(null)
    expect(checkedValueOf(ghostOf(noTopPoolWith(null)))).toBe(null)
    expect(checkedValueOf(ghostOf(noTopPoolWith(NaN)))).toBe(null)
    expect(checkedValueOf(ghostOf(noTopPoolWith(-1)))).toBe(null)
    expect(checkedValueOf(ghostOf(withPool))).toBe(null)
    expect(checkedValueOf(ghostOf(unclear))).toBe(null)
  })
})

describe('burnProofProblemOf', () => {
  it('refuses a token Coingecko does not know, whatever else the data says', () => {
    const { listed, ...fieldMissing } = snapshotOf()
    const unknown = [snapshotOf({ listed: false }), snapshotOf({ listed: null }), fieldMissing]

    expect(listed).toBe(true)

    unknown.forEach((snapshot) => {
      expect(burnProofProblemOf(ghostOf(snapshot, 0))).toBe(
        'CoinGecko does not know this token, so we cannot tell if it is dead. It is left alone.'
      )

      expect(checkedValueOf(ghostOf(snapshot))).toBe(null)
    })
  })

  it('accepts a listed token with no pool when the rest of the rule holds', () => {
    expect(burnProofProblemOf(ghostOf(snapshotOf({ listed: true })))).toBe(null)
  })

  it('accepts a token Coingecko answered for with no pool', () => {
    expect(burnProofProblemOf(ghostOf(snapshotOf()))).toBe(null)
  })

  it('accepts a drained pool with no trades and a known tiny value', () => {
    expect(burnProofProblemOf(ghostOf(drained, 0.99))).toBe(null)
  })

  it('accepts no top pool with at most $1 of liquidity, and refuses $490 plainly', () => {
    expect(burnProofProblemOf(ghostOf(noTopPoolWith(0.3)))).toBe(null)
    expect(burnProofProblemOf(ghostOf(noTopPoolWith(490)))).toBe(
      'CoinGecko has no price for this token, so we cannot tell what yours is worth. ' +
        'It is left alone to be safe.'
    )
  })

  it('never treats missing data as proof', () => {
    const failedCall = snapshotOf({ liquidityUsd: null, sources: {} })
    const zeroWithoutAnswer = snapshotOf({ sources: { liquidityUsd: SOURCE } })
    const tradesUnknown = { ...drained, volumeUsd: { h1: null, h24: null }, txns: { h24: null } }

    const cases = [
      [ghostOf(failedCall), 'clear answer'],
      [ghostOf(zeroWithoutAnswer), 'clear answer'],
      [ghostOf(tradesUnknown, 0.1), 'still sees a market'],
      [ghostOf(drained, null), 'no price'],
      [ghostOf(drained, 1.5), 'Sell it instead'],
      [ghostOf({ ...drained, liquidityUsd: 1000 }, 0.1), 'still sees a market'],
      [ghostOf({ ...drained, txns: { h24: { buys: 1, sells: 0 } } }, 0.1), 'still sees a market']
    ]

    cases.forEach(([ghost, words]) => {
      expect(burnProofProblemOf(ghost)).toContain(words)
    })
  })
})

it('does not erase a conflicting or invalid value when no pool was found', () => {
  expect(burnProofProblemOf(ghostOf(snapshotOf(), 2))).toContain('Sell it instead')
  for (const value of [-1, Infinity, NaN]) {
    expect(checkedValueOf(ghostOf(snapshotOf(), value))).toBeNull()
  }
})
