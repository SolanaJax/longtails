import { describe, expect, it } from 'vitest'

import { GHOST_BAG_NOTE, bagValueText, capNoteOf } from '@/app/lib/bag'
import { demoCardsOn } from '@/app/lib/demo'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { pricesFromSimple } from '@/app/lib/coingecko/parse'
import { cardOf } from '@/app/lib/habitat/cards'
import { maskName } from '@/app/lib/format'

const NOW = Date.UTC(2026, 11, 7)

const snapshotOf = (fields) => ({
  address: 'So11111111111111111111111111111111111111112',
  fetchedAt: NOW,
  ...fields
})

describe('cardOf', () => {
  it('stars out a rude token name and ticker', () => {
    const rude = { name: 'Shit Coin', symbol: 'SHIT' }
    const { state } = cardOf({ snapshot: snapshotOf(rude), now: NOW, detail: 'quick' })

    expect(state.name).toBe(maskName(rude.name))
    expect(state.symbol).toBe(maskName(rude.symbol))
    expect(state.name).not.toContain('Shit')
    expect(state.symbol).not.toContain('SHIT')
  })

  it('shows a big bag at the smaller of the pools cap and what one sale fetches', () => {
    const address = 'Big1111111111111111111111111111111111111111'

    const snapshot = snapshotOf({
      address,
      symbol: 'BIG',
      priceUsd: 1,
      liquidityUsd: 5600,
      volume24hUsd: 50_000,
      marketCapUsd: 1_000_000
    })

    const bagOf = (amount, valueUsd) => cardOf({
      snapshot,
      holding: { address, amount, valueUsd, listedValueUsd: amount },
      now: NOW,
      detail: 'full'
    })

    const big = bagOf(4200, 2800)
    const small = bagOf(100, 100)

    expect(big.bagSale.fetches).toBe(40)
    expect(big.state.holding).toMatchObject({
      valueUsd: 1680,
      saleUsd: 1680,
      listedValueUsd: 4200,
      valueKind: 'sale'
    })

    expect(small.bagSale).toBeNull()
    expect(small.state.holding.valueUsd).toBe(100)
    expect(small.state.holding.saleUsd).toBeUndefined()
    expect(small.state.holding.valueKind).toBe('listed')
  })

  it('keeps the listed value of a big bag that came without one', () => {
    const address = 'Big1111111111111111111111111111111111111111'
    const snapshot = snapshotOf({ address, symbol: 'BIG', priceUsd: 1, liquidityUsd: 5600 })
    const holding = { address, amount: 4200, valueUsd: 4200 }
    const card = cardOf({ snapshot, holding, now: NOW, detail: 'full' })

    expect(card.state.holding).toMatchObject({ valueUsd: 1680, listedValueUsd: 4200 })
  })

  it('shows a ghost\'s bag as one that can\'t be sold, never as dollars', () => {
    const address = 'Gone111111111111111111111111111111111111111'
    const gone = { address, symbol: 'GONE', listed: true, priceUsd: 0.002, liquidityUsd: 0 }
    const snapshot = snapshotOf(gone)
    const holding = { address, amount: 780_000, valueUsd: 1_560 }
    const { state } = cardOf({ snapshot, holding, now: NOW, detail: 'full' })

    expect(state.stage).toBe('ghost')
    expect(state.holding.valueKind).toBe('ghost')
    expect(bagValueText(state.holding)).toBe('Can\'t be sold')
    expect(capNoteOf(state.holding)).toBe(GHOST_BAG_NOTE)
  })

  it('marks the sample\'s ghosts the same way, and only them', () => {
    const cards = [7, 12].flatMap((day) => Object.values(demoCardsOn(day)))
    const isGhostState = (card) => card.state.stage === 'ghost'
    const isMarked = (card) => card.state.holding?.valueKind === 'ghost'

    expect(cards.some(isGhostState)).toBe(true)
    expect(cards.filter(isGhostState).every(isMarked)).toBe(true)
    expect(cards.filter(isMarked).every(isGhostState)).toBe(true)
  })

  it('says when no chart can be drawn, and why', () => {
    const pooled = cardOf({ snapshot: snapshotOf({ topPoolAddress: 'Pool1' }), now: NOW })
    const poolless = cardOf({ snapshot: snapshotOf({ topPoolAddress: null }), now: NOW })

    expect(pooled.chart).toEqual({ can: true, why: null, line: null })
    expect(poolless.chart).toEqual({
      can: false,
      why: 'noPool',
      line: 'No pool trades it, so there is no price line to draw.'
    })
  })

  it('says whether anyone traded the token today', () => {
    const tradedOf = (fields) => cardOf({ snapshot: snapshotOf(fields), now: NOW }).tradedToday
    const dayOf = (volume, trades) => ({
      volumeUsd: { h1: null, h24: volume },
      txns: { h1: null, h24: trades }
    })

    const noTrades = { buys: 0, sells: 0, buyers: 0, sellers: 0 }
    const oneSale = { ...noTrades, sells: 1 }

    expect(tradedOf(dayOf(0, null))).toBe(false)
    expect(tradedOf(dayOf(0, noTrades))).toBe(false)
    expect(tradedOf(dayOf(0, oneSale))).toBe(true)
    expect(tradedOf(dayOf(12, null))).toBe(true)
    expect(tradedOf(dayOf(null, null))).toBe(null)
    expect(tradedOf({})).toBe(null)
  })

  // The real wallet's 10 untraded coins on 2026-12-08: every one had "0.0" from the token price
  // call and 0 buys and 0 sells in each of its pools, 8 of them with no pool named.
  describe('tradedToday, from where the numbers came', () => {
    const tradedOf = (fields) => cardOf({ snapshot: snapshotOf(fields), now: NOW }).tradedToday
    const from = (endpoint) => ({ 'volumeUsd.h24': { endpoint, fetchedAt: NOW } })
    const onchain = from(ENDPOINTS.tokenPrices)
    const coins = from(ENDPOINTS.coinMarkets)
    const noTrades = { buys: 0, sells: 0, buyers: 0, sellers: 0 }

    const dayOf = ({ volume, trades = null, pool = null, coinId = null, sources = onchain }) => ({
      coinId,
      topPoolAddress: pool,
      volumeUsd: { h1: null, h24: volume },
      txns: { h1: null, h24: trades },
      sources
    })

    const parsedVolumeOf = (raw) => {
      const body = {
        data: {
          attributes: {
            token_prices: { Mint1: '0.5' },
            ...(raw === undefined ? {} : { h24_volume_usd: { Mint1: raw } })
          }
        }
      }

      return pricesFromSimple(body).get('Mint1').volume24hUsd
    }

    it('reads a real $0 as nobody traded', () => {
      expect(parsedVolumeOf('0.0')).toBe(0)
      expect(tradedOf(dayOf({ volume: 0, trades: noTrades, pool: 'Pool1' }))).toBe(false)
    })

    it('reads a missing volume as not known, never as $0', () => {
      expect(parsedVolumeOf(undefined)).toBeNull()
      expect(parsedVolumeOf(null)).toBeNull()
      expect(tradedOf(dayOf({ volume: null }))).toBeNull()
      expect(tradedOf(dayOf({ volume: null, trades: noTrades, pool: 'Pool1' }))).toBeNull()
    })

    it('reads a token with no pool by its volume alone', () => {
      expect(tradedOf(dayOf({ volume: 0 }))).toBe(false)
      expect(tradedOf(dayOf({ volume: null }))).toBeNull()
      expect(tradedOf(dayOf({ volume: 40 }))).toBe(true)
    })

    it('never calls a listed coin untraded from its Solana pools alone', () => {
      const listed = { coinId: 'big-coin', pool: 'Pool1' }

      expect(tradedOf(dayOf({ ...listed, volume: 0, trades: noTrades }))).toBeNull()
      expect(tradedOf(dayOf({ ...listed, volume: 0, sources: {} }))).toBeNull()
      expect(tradedOf(dayOf({ ...listed, volume: 2_500_000, sources: coins }))).toBe(true)
      expect(tradedOf(dayOf({ ...listed, volume: 0, sources: coins }))).toBe(false)
    })
  })

  it('marks the sample\'s quiet pets as untraded only when nobody trades them', () => {
    const cards = Object.values(demoCardsOn(1))
    const isUntraded = (card) => card.tradedToday === false
    const untraded = cards.filter(isUntraded).map((card) => card.state.symbol)

    expect(untraded).toEqual(['GONE'])
  })

  it('leaves an ordinary name alone', () => {
    const plain = { name: 'Raccoon Class', symbol: 'COON2' }
    const { state } = cardOf({ snapshot: snapshotOf(plain), now: NOW, detail: 'quick' })

    expect(state.name).toBe('Raccoon Class')
  })
})
