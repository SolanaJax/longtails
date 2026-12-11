import { describe, expect, it } from 'vitest'
import { BACKING, backingOf } from '@/app/lib/pet/engine/backing'

const token = (fields) => {
  return { coinId: null, asset: null, categories: [], isStablecoin: false, ...fields }
}

const BACKPACK_NVIDIA = 'nvidia-backpack-securities'

const ROWS = [
  { label: 'USDC', snapshot: token({ coinId: 'usd-coin', isStablecoin: true }), kind: 'stablecoin' },
  { label: 'HYPE', snapshot: token({ coinId: 'wormhole-bridged-hype' }), kind: 'bridged' },
  {
    label: 'cbBTC',
    snapshot: token({ coinId: 'coinbase-wrapped-btc', asset: { coinId: 'bitcoin' } }),
    kind: 'wrapped'
  },
  { label: 'JitoSOL', snapshot: token({ coinId: 'jito-staked-sol' }), kind: 'staking' },
  { label: 'mSOL', snapshot: token({ coinId: 'msol' }), kind: 'staking' },
  { label: 'TSLAx', snapshot: token({ coinId: 'tesla-xstock' }), kind: 'tokenized' },
  { label: 'PAXG', snapshot: token({ coinId: 'pax-gold' }), kind: 'tokenized' },
  {
    label: 'SpaceX xStock',
    snapshot: token({ coinId: 'spacex-xstocks', rwa: { issuer: 'xStocks', type: 'stock' } }),
    kind: 'tokenized'
  },
  {
    label: 'a Backpack stock',
    snapshot: token({ coinId: BACKPACK_NVIDIA, rwa: { issuer: 'Backpack Securities' } }),
    kind: 'tokenized'
  },
  {
    label: 'a Backpack stock by coin id alone',
    snapshot: token({ coinId: BACKPACK_NVIDIA }),
    kind: null
  },
  { label: 'BONK', snapshot: token({ coinId: 'bonk' }), kind: null }
]

describe('backingOf', () => {
  it.each(ROWS)('reads $label as $kind', ({ snapshot, kind }) => {
    expect(backingOf(snapshot)).toBe(kind === null ? null : BACKING[kind])
  })

  it('never reads it from the name', () => {
    expect(backingOf(token({ name: 'Staked Doge', symbol: 'stDOGE' }))).toBeNull()
  })

  it('reads a liquid staking category', () => {
    expect(backingOf(token({ categories: ['Liquid Staking Tokens'] }))).toBe(BACKING.staking)
  })

  it('is null without a snapshot', () => {
    expect(backingOf(null)).toBeNull()
  })
})
