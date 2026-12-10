import { describe, expect, it } from 'vitest'
import { boughtViewOf, gapTextOf, stampOf, tradeRowsOf } from '@/app/lib/bought'
import { longZerosOf } from '@/app/lib/format'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const MEW = 'MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5'

// Shaped like the live answer: strings with long decimals, counts as integers, null allowed.
const statOf = (address, fields) => ({
  address,
  symbol: 'X',
  total_buy_count: 0,
  total_sell_count: 0,
  average_buy_price_usd: '0.0',
  average_sell_price_usd: '0.0',
  total_buy_usd: '0.0',
  total_sell_usd: '0.0',
  unrealized_pnl_usd: null,
  ...fields
})

const BODY = {
  data: {
    attributes: {
      token_stats: [
        statOf(BONK, {
          total_buy_count: 2,
          total_sell_count: 1,
          average_buy_price_usd: '0.0000365312345678901234',
          average_sell_price_usd: '0.000041000000000000001',
          total_buy_usd: '854.123456789'
        }),
        statOf(SOL, {
          total_buy_count: 4,
          total_sell_count: 12,
          average_buy_price_usd: '104.571234567890123',
          average_sell_price_usd: '143.2611111111'
        }),
        statOf(USDC, {
          total_buy_count: 3,
          average_buy_price_usd: '0.99990000001'
        }),
        statOf(MEW, { total_sell_count: 1, average_sell_price_usd: '0.0041' })
      ]
    }
  }
}

const ROWS = tradeRowsOf(BODY)

const stateOf = (address, extra = {}) => ({ address, stage: 'adult', ...extra })

describe('tradeRowsOf', () => {
  it('reads string numbers with long decimals', () => {
    const [bonk, sol] = ROWS

    expect(bonk).toEqual({
      mint: BONK,
      buys: 2,
      sells: 1,
      averageBuyUsd: 0.0000365312345678901234,
      averageSellUsd: 0.000041000000000000001
    })

    expect(sol.averageBuyUsd).toBeCloseTo(104.5712, 4)
    expect(sol.sells).toBe(12)
  })

  it('turns zero, null and broken prices into null and missing counts into 0', () => {
    const rows = tradeRowsOf({
      data: {
        attributes: {
          token_stats: [
            statOf(BONK, {
              total_buy_count: null,
              average_buy_price_usd: null,
              average_sell_price_usd: 'abc'
            }),
            statOf(SOL, { total_buy_count: '3', average_buy_price_usd: '' })
          ]
        }
      }
    })

    expect(rows[0]).toMatchObject({ buys: 0, averageBuyUsd: null, averageSellUsd: null })
    expect(rows[1]).toMatchObject({ buys: 3, averageBuyUsd: null })
  })

  it('skips entries with no address and answers an empty list for anything else', () => {
    const rows = tradeRowsOf({ data: { attributes: { token_stats: [{ symbol: 'X' }, null] } } })

    expect(rows).toEqual([])
    expect(tradeRowsOf({ data: { attributes: { token_stats: [] } } })).toEqual([])
    expect(tradeRowsOf({})).toEqual([])
    expect(tradeRowsOf(null)).toEqual([])
  })
})

describe('stampOf', () => {
  it('names the buys in meal words', () => {
    expect(stampOf(1)).toBe('One meal')
    expect(stampOf(2)).toBe('A few meals')
    expect(stampOf(3)).toBe('A few meals')
    expect(stampOf(4)).toBe('Fed in steps')
    expect(stampOf(40)).toBe('Fed in steps')
    expect(stampOf(0)).toBe(null)
  })
})

describe('gapTextOf', () => {
  it('gives one number for the gap', () => {
    expect(gapTextOf(0.59, 1)).toBe('41% under the average buy')
    expect(gapTextOf(1.12, 1)).toBe('12% over the average buy')
    expect(gapTextOf(2.4, 1)).toBe('2.4 times the average buy')
    expect(gapTextOf(24.4, 1)).toBe('24 times the average buy')
    expect(gapTextOf(1.004, 1)).toBe('about the same as the average buy')
  })

  it('says "the buy price" after one buy, which has no average', () => {
    expect(gapTextOf(0.2014, 0.6496, 1)).toBe('69% under the buy price')
    expect(gapTextOf(3, 1, 1)).toBe('3 times the buy price')
  })

  it('never says 100% under while the price is above 0', () => {
    expect(gapTextOf(0.001, 1)).toBe('99% under the average buy')
  })

  it('says nothing without both prices', () => {
    expect(gapTextOf(null, 1)).toBe(null)
    expect(gapTextOf(1, null)).toBe(null)
    expect(gapTextOf(0, 1)).toBe(null)
  })
})

describe('boughtViewOf', () => {
  it('says how a few buys went, next to the price now, and the sales', () => {
    const view = boughtViewOf({ rows: ROWS, state: stateOf(BONK), priceUsd: 0.0000219 })

    expect(view.stamp).toBe('A few meals')
    expect(view.lines.map(longZerosOf)).toEqual([
      'This wallet bought it in 2 goes, at $0.00003653 on average.',
      'Price now $0.0000219, 40% under the average buy.',
      'This wallet sold in one go, at $0.000041.'
    ])
  })

  it('says "You" only for the connected wallet', () => {
    const view = boughtViewOf({ rows: ROWS, state: stateOf(SOL), priceUsd: 135.2, owner: true })

    expect(view).toEqual({
      stamp: 'Fed in steps',
      lines: [
        'You bought it in 4 goes, at $104.57 on average.',
        'Price now $135.20, 29% over the average buy.',
        'You sold in 12 goes, at $143.26 on average.'
      ]
    })
  })

  it('leaves out the price line when the price now is not known', () => {
    const view = boughtViewOf({ rows: ROWS, state: stateOf(SOL) })

    expect(view.lines).toHaveLength(2)
    expect(view.lines[1]).toBe('This wallet sold in 12 goes, at $143.26 on average.')
  })

  it('has nothing for a coin with no buys, sells only, or not in the list', () => {
    expect(boughtViewOf({ rows: ROWS, state: stateOf(MEW), priceUsd: 0.004 })).toBe(null)
    expect(boughtViewOf({ rows: [], state: stateOf(BONK), priceUsd: 1 })).toBe(null)
    expect(boughtViewOf({ rows: null, state: stateOf(BONK), priceUsd: 1 })).toBe(null)
  })

  it('has nothing for stablecoins, ghosts and coins that likely can\'t be sold', () => {
    const facts = { rows: ROWS, priceUsd: 1 }
    const sticky = { kind: 'stuck', line: 'Stuck.' }

    expect(boughtViewOf({ ...facts, state: stateOf(USDC) })).toBe(null)
    expect(boughtViewOf({ ...facts, state: stateOf(BONK, { isStablecoin: true }) })).toBe(null)
    expect(boughtViewOf({ ...facts, state: stateOf(BONK, { stage: 'ghost' }) })).toBe(null)
    expect(boughtViewOf({ ...facts, state: stateOf(BONK), cantSell: sticky })).toBe(null)
  })

  it('has nothing when the average buy price is not known', () => {
    const rows = [{ mint: BONK, buys: 2, sells: 0, averageBuyUsd: null, averageSellUsd: null }]

    expect(boughtViewOf({ rows, state: stateOf(BONK), priceUsd: 1 })).toBe(null)
  })

  it('says the sales without a price when their average is not known', () => {
    const rows = [{ mint: BONK, buys: 1, sells: 2, averageBuyUsd: 2, averageSellUsd: null }]
    const view = boughtViewOf({ rows, state: stateOf(BONK), priceUsd: 2 })

    expect(view.stamp).toBe('One meal')
    expect(view.lines).toEqual([
      'This wallet bought it in one go, at $2.00.',
      'Price now $2.00, about the same as the buy price.',
      'This wallet sold in 2 goes.'
    ])
  })
})
