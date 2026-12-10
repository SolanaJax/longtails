import { describe, expect, it } from 'vitest'
import { withGhostDetails } from '@/app/components/habitat/useGhostDetail'

const ghost = {
  detail: 'quick',
  news: [],
  facts: { priceUsd: null },
  pool: null,
  coinId: null,
  state: { address: 'G1', stage: 'ghost', holding: { amount: 5 }, headline: 'Gone', vitals: [] }
}

const deadAgain = {
  detail: 'full',
  news: [{ title: 'News' }],
  facts: { priceUsd: 0.001 },
  pool: 'P1',
  coinId: 'coin',
  state: {
    address: 'G1',
    stage: 'ghost',
    holding: null,
    headline: 'Other',
    vitals: [{ key: 'a' }],
    health: 20
  }
}

describe('withGhostDetails', () => {
  it('leaves cards alone while nothing is loaded or the load failed', () => {
    expect(withGhostDetails([ghost], {})).toEqual([ghost])
    expect(withGhostDetails([ghost], { G1: null })).toEqual([ghost])
  })

  it('takes the check-up from the token card and keeps the ghost itself', () => {
    const [card] = withGhostDetails([ghost], { G1: deadAgain })

    expect(card.state.stage).toBe('ghost')
    expect(card.state.holding).toEqual({ amount: 5 })
    expect(card.state.headline).toBe('Gone')
    expect(card.state.vitals).toEqual([{ key: 'a' }])
    expect(card.state.health).toBe(20)
    expect(card.detail).toBe('full')
    expect(card.news).toEqual([{ title: 'News' }])
    expect(card.pool).toBe('P1')
  })

  it('marks the ghost as revived and copies nothing when the token API finds it alive', () => {
    const alive = { ...deadAgain, state: { ...deadAgain.state, stage: 'adult' } }
    const [card] = withGhostDetails([ghost], { G1: alive })

    expect(card).toEqual({ ...ghost, revived: true })
  })

  it('marks the ghost as revived when Coingecko no longer lists the token', () => {
    const unlisted = { ...deadAgain, listed: false }
    const [card] = withGhostDetails([ghost], { G1: unlisted })

    expect(card.revived).toBe(true)
    expect(card.state.vitals).toEqual([])
  })
})
