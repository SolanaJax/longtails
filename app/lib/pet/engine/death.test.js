import { describe, expect, it } from 'vitest'
import { makeEmptySnapshot, makeSnapshot } from '@/app/lib/pet/fixtures'
import { deathOf, isDead } from '@/app/lib/pet/engine/death'

const quiet = {
  txns: { h1: null, h24: { buys: 0, sells: 0, buyers: 0, sellers: 0 } },
  volumeUsd: { h1: 0, h24: 0 }
}

const oneTrade = {
  txns: { h1: null, h24: { buys: 1, sells: 0, buyers: 1, sellers: 0 } },
  volumeUsd: { h1: 0, h24: 3 }
}

const poolLookupAnswered = { topPoolAddress: { endpoint: '/x', fetchedAt: 0 } }

describe('ghost rule', () => {
  it.each([
    ['$999 and no trades', { liquidityUsd: 999, ...quiet }, 'drained'],
    ['$0 left in a known pool and no trades', { liquidityUsd: 0, ...quiet }, 'drained'],
    ['$1,000 and no trades', { liquidityUsd: 1000, ...quiet }, null],
    ['$999 with one trade', { liquidityUsd: 999, ...oneTrade }, null],
    ['healthy', {}, null]
  ])('%s', (_, overrides, reason) => {
    expect(deathOf(makeSnapshot(overrides))).toBe(reason)
  })

  it('falls back to volume when the trade count is missing', () => {
    const noCount = { liquidityUsd: 100, txns: { h1: null, h24: null } }

    expect(isDead(makeSnapshot({ ...noCount, volumeUsd: { h1: null, h24: 0 } }))).toBe(true)
    expect(isDead(makeSnapshot({ ...noCount, volumeUsd: { h1: null, h24: 5 } }))).toBe(false)
    expect(isDead(makeSnapshot({ ...noCount, volumeUsd: { h1: null, h24: null } }))).toBe(false)
  })

  it('is no pool when the market call answered without one', () => {
    const snapshot = {
      ...makeEmptySnapshot({ address: 'x' }),
      sources: poolLookupAnswered,
      listed: true
    }

    expect(deathOf(snapshot)).toBe('noPool')
  })

  it('is never dead when Coingecko does not list the token, or did not answer', () => {
    const quiet = makeSnapshot({ topPoolAddress: null, liquidityUsd: 0, ...oneTrade })

    expect(deathOf({ ...quiet, listed: false })).toBe(null)
    expect(deathOf({ ...quiet, listed: null })).toBe(null)
    expect(deathOf({ ...quiet, listed: undefined })).toBe(null)
  })

  it('is no pool when there is no pool address and liquidity is exactly 0', () => {
    const snapshot = makeSnapshot({ topPoolAddress: null, liquidityUsd: 0, ...oneTrade })

    expect(deathOf(snapshot)).toBe('noPool')
  })

  it('never calls a token dead just because the data is missing', () => {
    expect(isDead(makeEmptySnapshot({ address: 'x' }))).toBe(false)
    expect(isDead({ address: 'x' })).toBe(false)
    expect(isDead({})).toBe(false)
    expect(isDead(null)).toBe(false)
  })

  it('does not trust a missing pool address when liquidity is there', () => {
    const snapshot = makeSnapshot({ topPoolAddress: null, sources: poolLookupAnswered })

    expect(isDead(snapshot)).toBe(false)
  })
})
