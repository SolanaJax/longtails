import { describe, expect, it } from 'vitest'
import { fixture } from '@/app/lib/coingecko/fixtures'
import {
  DESCRIPTION_MAX,
  candlesOf,
  changesFromCandles,
  holdersChangeOf,
  infoFieldsOf,
  isSanePool,
  mainPoolOf,
  marketFromMulti,
  coinMarketsFrom,
  newsAbout,
  newsOf,
  parsePool,
  poolFieldsFor,
  plainNameOf,
  poolLiquidityOf,
  poolsOf,
  pricesFromSimple,
  sellPressureOf,
  top10FromTopHolders,
  usualVolumeFromCandles,
  tokenPoolsOf,
  usualVolumeFromChart
} from '@/app/lib/coingecko/parse'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const DAY_MS = 24 * 3_600_000

describe('marketFromMulti', () => {
  const market = marketFromMulti(fixture('tokens-multi.json'))

  it('reads every token with its top pool', () => {
    expect([...market.keys()]).toEqual([BONK, SOL, USDC])

    const { token, pool } = market.get(BONK)
    expect(token.symbol).toBe('Bonk')
    expect(token.coinId).toBe('bonk')
    expect(token.priceUsd).toBeCloseTo(0.000001958979709)

    // total_reserve_in_usd is the token's own side of its pools, doubled to count both sides.
    expect(token.liquidityUsd).toBeCloseTo(2 * 1306188.03, 1)
    expect(token.marketCapUsd).toBeCloseTo(172378976.3, 0)
    expect(pool.address).toBe('31p1hptjhFo6ZD8oBqkfutNXQKGGPyi7YcEAfsyKW777')
    expect(pool.baseAddress).toBe(BONK)
    expect(pool.quoteAddress).toBe(USDC)
    expect(pool.txns.h24).toEqual({ buys: 1155, sells: 1200, buyers: 262, sellers: 309 })
  })

  it('keeps launchpad tokens with no reserve or market cap as nulls', () => {
    const launchpad = marketFromMulti(fixture('tokens-multi-launchpad.json'))
    const [{ token }] = [...launchpad.values()]

    expect(token.liquidityUsd).toBeNull()
    expect(token.marketCapUsd).toBeNull()
    expect(token.imageUrl).toBeNull()
    expect(token.fdvUsd).toBeGreaterThan(0)
  })

  it('handles an empty or broken body', () => {
    expect(marketFromMulti(null).size).toBe(0)
    expect(marketFromMulti({ data: [{}] }).size).toBe(0)
  })

  it('drops the fake MONERO pools saved in the older answer too', () => {
    expect(market.get(SOL).pool).toBeNull()
    expect(market.get(USDC).pool).toBeNull()
  })

  it('drops a fake top pool and keeps the token, so it is not mistaken for a ghost', () => {
    const live = marketFromMulti(fixture('tokens-multi-fake-pools.json'))
    const symbols = [...live.values()].map(({ token }) => token.symbol)

    expect(symbols).toEqual(['USDC', 'USDT', 'SOL', 'kUSD'])
    live.forEach(({ token, pool }) => {
      expect(pool).toBeNull()
      expect(token.topPoolId).not.toBeNull()
    })
  })

  it('keeps real top pools, even ones a bit bigger than the token reserve', () => {
    expect(market.get(BONK).pool).not.toBeNull()

    const pool = { reserveUsd: 130_912, txns: { h24: null } }
    const token = { liquidityUsd: 2 * 86_866 }

    expect(isSanePool(pool, token)).toBe(true)
    expect(isSanePool({ ...pool, reserveUsd: 300_000 }, token)).toBe(false)
    expect(isSanePool(pool, { liquidityUsd: null })).toBe(true)
  })
})

describe('poolsOf', () => {
  const body = fixture('token-pools-sol.json')

  it('picks the sane pool with the most money in it, and the oldest sane pool date', () => {
    const { main, oldestAt } = poolsOf(body, SOL, { liquidityUsd: 16_059_650_046 })

    expect(main.address).toBe('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE')
    expect(oldestAt).toBe(Date.parse('2026-05-01T00:00:00Z'))
  })

  it('drops big pools that barely trade, or that only a few wallets trade', () => {
    const pools = body.data.map(parsePool)
    const token = { liquidityUsd: null }
    const [monero, blip, orca, raydium, unknown] = pools

    expect(isSanePool(monero, token)).toBe(false)
    expect(isSanePool(blip, token)).toBe(false)
    expect(isSanePool(unknown, token)).toBe(false)
    expect(isSanePool(orca, token)).toBe(true)
    expect(isSanePool(raydium, token)).toBe(true)
  })

  it('gives nothing for an empty or failed list', () => {
    const nothing = { main: null, oldestAt: null, liquidity: null }

    expect(poolsOf(null, SOL)).toEqual(nothing)
    expect(poolsOf({ data: [] }, SOL)).toEqual(nothing)
  })
})

describe('plainNameOf', () => {
  it.each([
    ['OFFICIAL TRUMP', 'TRUMP', 'Official Trump'],
    ['JITO', 'JTO', 'Jito'],
    ['POPCAT', 'POPCAT', 'POPCAT'],
    ['dogwifhat', '$WIF', 'dogwifhat'],
    ['Bonk', 'Bonk', 'Bonk'],
    ['USD Coin', 'USDC', 'USD Coin'],
    ['Pudgy Penguins', 'PENGU', 'Pudgy Penguins'],
    ['JITO', null, 'Jito'],
    ['$$$', 'X', '$$$'],
    [null, 'X', null]
  ])('%s with symbol %s reads %s', (name, symbol, plain) => {
    expect(plainNameOf(name, symbol)).toBe(plain)
  })
})

// Recorded 2026-12-09 from tokens/{address}/pools with the tokens on both sides, trimmed to the
// fields we read. Wrapped SOL's total said $16.1B and USDC's $299M, mostly fake pools.
describe('the pools we believe on 2026-12-09', () => {
  const NOW = Date.parse('2026-12-09T10:15:00Z')
  const solPools = fixture('token-pools-sol-dec9.json')
  const usdcPools = fixture('token-pools-usdc-dec9.json')
  const SOL_TOKEN = { liquidityUsd: 16_057_783_276 }
  const USDC_TOKEN = { liquidityUsd: 299_475_886 }
  const FAKE_SOL_POOLS = ['MONERO / SOL', 'ETCHY / SOL', 'USOV / SOL', 'KAS / SOL', 'NIGHT / SOL']
  const MILLION = 1e6

  const nameOf = (pool) => pool.name
  const isNamed = (name) => (pool) => pool.name === name
  const isMonero = (name) => name === 'MONERO / SOL'
  const hasUnknownPartner = (pool) => pool.partnerListed === null
  const isFakeSolPool = (pool) => FAKE_SOL_POOLS.includes(pool.name) || pool.name === 'IOTA / SOL'
  const isBillionOrMore = (pool) => pool.reserveUsd >= 1e9
  const reserveSum = (pools) => pools.reduce((sum, pool) => sum + pool.reserveUsd, 0)

  it('adds up only the real pools of SOL, not the MONERO / SOL ones of $1B and more', () => {
    const { liquidity } = poolsOf(solPools, SOL, SOL_TOKEN, NOW)

    expect(liquidity.usd / MILLION).toBeCloseTo(50.35, 2)
    expect(liquidity.usd).toBe(reserveSum(liquidity.counted))
    expect(liquidity.counted).toHaveLength(10)
    expect(liquidity.counted[0]).toEqual({ name: 'SOL / USDC', reserveUsd: 14_823_695.5482 })
    expect(liquidity.counted.some(isFakeSolPool)).toBe(false)
    expect(liquidity.leftOut.every(isFakeSolPool)).toBe(true)
    expect(liquidity.leftOut.filter(isBillionOrMore)).toHaveLength(4)
    expect(liquidity.leftOut.map(nameOf).filter(isMonero)).toHaveLength(5)
  })

  it('leaves out the STELLAR / USDC and other fakes around USDC, and keeps SOL / USDC', () => {
    const { liquidity, main } = poolsOf(usdcPools, USDC, USDC_TOKEN, NOW)

    expect(liquidity.counted.map(nameOf)).toEqual(['SOL / USDC'])
    expect(liquidity.usd / MILLION).toBeCloseTo(14.82, 2)
    expect(liquidity.leftOut).toHaveLength(19)
    expect(main.name).toBe('SOL / USDC')
  })

  it('catches fakes that pass the older checks by the coin on their other side', () => {
    const pools = tokenPoolsOf(solPools, SOL)
    const etchy = pools.find(isNamed('ETCHY / SOL'))
    const iota = pools.find(isNamed('IOTA / SOL'))
    const usdcSide = pools.find(isNamed('SOL / USDC'))

    expect(etchy.partnerListed).toBe(false)
    expect(usdcSide.partnerListed).toBe(true)
    expect(isSanePool(etchy, SOL_TOKEN)).toBe(false)
    expect(isSanePool(iota, SOL_TOKEN)).toBe(false)

    // The same pools in an answer that does not name the tokens pass, as before.
    expect(isSanePool({ ...etchy, partnerListed: null }, SOL_TOKEN)).toBe(true)
    expect(isSanePool({ ...iota, partnerListed: null }, SOL_TOKEN)).toBe(true)
  })

  it('knows nothing about the other side when the answer does not name the tokens', () => {
    const pools = tokenPoolsOf({ data: solPools.data }, SOL)

    expect(pools).toHaveLength(20)
    expect(pools.every(hasUnknownPartner)).toBe(true)
  })

  it('needs a listed coin on the other side only from $10M up', () => {
    const iota = tokenPoolsOf(solPools, SOL).find(isNamed('IOTA / SOL'))
    const smaller = { ...iota, reserveUsd: 9_900_000 }

    expect(isSanePool(smaller, SOL_TOKEN)).toBe(true)
  })

  it('leaves out a pool of $1M or more that nobody traded in a day', () => {
    const quiet = { buys: 0, sells: 0, buyers: 0, sellers: 0 }
    const pool = { reserveUsd: 1_000_000, txns: { h24: quiet }, volumeUsd: { h24: 0 } }
    const traded = { ...quiet, buys: 1, buyers: 1 }

    expect(isSanePool(pool, { liquidityUsd: null })).toBe(false)
    expect(isSanePool({ ...pool, reserveUsd: 999_000 }, { liquidityUsd: null })).toBe(true)
    expect(isSanePool({ ...pool, txns: { h24: traded } }, { liquidityUsd: null })).toBe(true)
    expect(isSanePool({ ...pool, txns: { h24: null } }, { liquidityUsd: null })).toBe(true)
  })

  it('knows no liquidity when every listed pool looks odd, and none with no pool', () => {
    const odd = { name: 'MONERO / SOL', reserveUsd: 1e9 }

    expect(poolLiquidityOf([], [odd])).toEqual({ usd: null, counted: [], leftOut: [odd] })
    expect(poolLiquidityOf([], [])).toBeNull()
  })
})

// Recorded 2026-12-08 from tokens/{address}/pools. Wrapped SOL's deepest sane pool was KAS /
// SOL, made 15 hours before, where SOL is only the quote side.
describe('the main pool on 2026-12-08', () => {
  const NOW = Date.parse('2026-12-08T14:30:00Z')
  const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
  const KAS = 'CjRzo3H4roaw8s8ZukKKbT4DWSiFk7PsJNiqQ1K1UpkC'
  const KAS_POOL = 'CXLbHMCgPz3UAe9WV64N1yGxQpxpFeZjQMVaqS14XBph'
  const SOL_USDC = 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE'
  const solPools = fixture('token-pools-sol-young.json')
  const SOL_TOKEN = { liquidityUsd: 16_053_681_034 }

  const mainOf = (body, address, token = null) => poolsOf(body, address, token, NOW).main

  it('picks SOL / USDC for SOL, not the young KAS / SOL pool that holds a bit more', () => {
    const pools = solPools.data.map(parsePool)
    const kas = pools.find((pool) => pool.address === KAS_POOL)
    const orca = pools.find((pool) => pool.address === SOL_USDC)

    expect(kas.reserveUsd).toBeGreaterThan(orca.reserveUsd)
    expect(isSanePool(kas, SOL_TOKEN)).toBe(true)
    expect(mainOf(solPools, SOL, SOL_TOKEN).address).toBe(SOL_USDC)
  })

  it('picks SOL / USDC for USDC too, where USDC is the quote side of its real market', () => {
    const main = mainOf(fixture('token-pools-usdc-dec8.json'), USDC, { liquidityUsd: null })

    expect(main.address).toBe(SOL_USDC)
    expect(main.quoteAddress).toBe(USDC)
  })

  it('picks the deepest old pool where the coin is the base side for JUP and BONK', () => {
    expect(mainOf(fixture('token-pools-jup-dec8.json'), JUP).address)
      .toBe('C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg')

    const bonk = mainOf(fixture('token-pools-bonk-dec8.json'), BONK)

    expect(bonk.baseAddress).toBe(BONK)
    expect(Date.parse('2026-12-08T00:00:00Z') - bonk.createdAt).toBeGreaterThan(100 * DAY_MS)
  })

  it('keeps a young pool for a coin whose pools are all young: KAS is a new coin', () => {
    expect(mainOf(solPools, KAS).address).toBe(KAS_POOL)
  })

  it('takes a base-side pool over a deeper quote-side one only while it is deep enough', () => {
    const pool = (address, side, reserveUsd) => ({
      address,
      baseAddress: side === 'base' ? SOL : 'X',
      quoteAddress: side === 'base' ? 'X' : SOL,
      reserveUsd,
      createdAt: NOW - 30 * DAY_MS
    })

    const deep = pool('deep', 'quote', 1_000_000)
    const mainOfPools = (pools) => mainPoolOf(pools, SOL, NOW).address

    expect(mainOfPools([deep, pool('base', 'base', 300_000)])).toBe('base')
    expect(mainOfPools([deep, pool('base', 'base', 200_000)])).toBe('deep')
    expect(mainOf(null, SOL)).toBeNull()

    // A day-old pool holding 5 times more is not the main market while an old one trades.
    const young = { ...pool('young', 'base', 5_000_000), createdAt: NOW - DAY_MS }

    expect(mainOfPools([young, pool('old', 'base', 1_000_000)])).toBe('old')
    expect(mainOfPools([young])).toBe('young')
  })

  it('does not take a young pool where the token is only the quote side from tokens/multi', () => {
    const raw = solPools.data.find((pool) => pool.attributes.address === KAS_POOL)
    const token = {
      id: `solana_${ SOL }`,
      attributes: { address: SOL, symbol: 'SOL', total_reserve_in_usd: '16053681034' },
      relationships: { top_pools: { data: [{ id: raw.id }] } }
    }

    const body = { data: [token], included: [raw] }

    expect(marketFromMulti(body, NOW).get(SOL).pool).toBeNull()
    expect(marketFromMulti(body, NOW + 5 * DAY_MS).get(SOL).pool.address).toBe(KAS_POOL)
  })
})

describe('coinMarketsFrom', () => {
  it('reads the volume and the earlier of the all-time high and low', () => {
    const coins = coinMarketsFrom(fixture('coin-markets.json'))
    const sol = coins.get('solana')

    expect(sol.volume24hUsd).toBe(4_644_524_008)
    expect(sol.firstSeenAt).toBe(Date.parse('2020-05-11T19:35:23.449Z'))
    expect(coins.get('tether').firstSeenAt).toBeNull()
  })

  it('reads a market cap of 0 as not known', () => {
    const [coin] = fixture('coin-markets.json')
    const coins = coinMarketsFrom([{ ...coin, market_cap: 0 }])

    expect(coins.get(coin.id).marketCapUsd).toBeNull()
  })
})

describe('the usual day', () => {
  it('is the median 24 hour volume of the days before today, from the coin chart', () => {
    const usual = usualVolumeFromChart(fixture('coin-chart-solana.json'))

    expect(usual.days).toBe(30)
    expect(usual.lastUsd).toBeCloseTo(4_644_524_008, -3)
    expect(usual.usualUsd / 1e9).toBeCloseTo(2.5, 1)
  })

  it('leaves out today\'s candle, still running', () => {
    const now = Date.parse('2026-12-06T20:45:00Z')
    const usual = usualVolumeFromCandles(fixture('pool-ohlcv-day.json'), now)

    expect(usual.days).toBe(30)
    expect(usual.usualUsd).toBeGreaterThan(0)
  })

  it('needs a week of days', () => {
    const volumes = Array.from({ length: 7 }, (item, index) => [index * DAY_MS, 100])

    expect(usualVolumeFromChart({ total_volumes: volumes })).toBeNull()
    expect(usualVolumeFromChart({ total_volumes: [...volumes, [0, 50]] }).usualUsd).toBe(100)
    expect(usualVolumeFromChart(null)).toBeNull()
  })
})

describe('poolFieldsFor', () => {
  const market = marketFromMulti(fixture('tokens-multi.json'))

  it('uses the pool numbers as they are for the base token', () => {
    const fields = poolFieldsFor(market.get(BONK).pool, BONK)

    expect(fields.side).toBe('base')
    expect(fields.change.h1).toBe(-1.505)
    expect(fields.txns.h1.buys).toBe(24)
  })

  it('drops changes and flips buys and sells for the quote token', () => {
    const solPool = parsePool(fixture('tokens-multi.json').included[1])
    const fields = poolFieldsFor(solPool, SOL)

    expect(fields.side).toBe('quote')
    expect(fields.change).toEqual({ m5: null, h1: null, h6: null, h24: null })

    const raw = solPool.txns.h24
    expect(fields.txns.h24).toEqual({
      buys: raw.sells,
      sells: raw.buys,
      buyers: raw.sellers,
      sellers: raw.buyers
    })
  })

  it('returns null without a pool or for a pool that does not hold the token', () => {
    expect(poolFieldsFor(null, BONK)).toBeNull()
    expect(poolFieldsFor(market.get(BONK).pool, SOL)).toBeNull()
  })
})

describe('pricesFromSimple', () => {
  it('reads price, 24h change, volume, market cap and reserve per token', () => {
    const prices = pricesFromSimple(fixture('simple-token-price.json'))

    expect(prices.get(SOL).priceUsd).toBeCloseTo(63.268, 2)
    expect(prices.get(SOL).change24h).toBeCloseTo(-5.9159, 3)
    expect(prices.get(BONK).volume24hUsd).toBeCloseTo(633181.3, 0)
    expect(prices.get(USDC).marketCapUsd).toBeGreaterThan(1e10)
  })
})

describe('infoFieldsOf', () => {
  it('reads GT score, holders and authorities', () => {
    const info = infoFieldsOf(fixture('token-info-bonk.json'))

    expect(info.gtScore).toBeCloseTo(57.03, 1)
    expect(info.holdersCount).toBe(1015167)
    expect(info.top10Percent).toBeCloseTo(40.7037)
    expect(info.hasMintAuthority).toBe(false)
    expect(info.hasFreezeAuthority).toBe(false)
  })

  it('reads active authorities as true', () => {
    const info = infoFieldsOf(fixture('token-info-usdc.json'))

    expect(info.hasMintAuthority).toBe(true)
    expect(info.hasFreezeAuthority).toBe(true)
  })

  it('gives nulls for a new token with no holder data', () => {
    const info = infoFieldsOf(fixture('token-info-launchpad.json'))

    expect(info.gtScore).toBeNull()
    expect(info.holdersCount).toBeNull()
    expect(info.top10Percent).toBeNull()
    expect(info.imageUrl).toBeNull()
  })

  it('returns null for an empty body', () => {
    expect(infoFieldsOf({})).toBeNull()
  })

  it('reads the description and categories, for the pet\'s look', () => {
    const bonk = infoFieldsOf(fixture('token-info-bonk.json'))
    const usdc = infoFieldsOf(fixture('token-info-usdc.json'))
    const launchpad = infoFieldsOf(fixture('token-info-launchpad.json'))

    expect(bonk.description).toMatch(/^Bonk is a dog-themed memecoin/)
    expect(bonk.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
    expect(bonk.categories).toEqual(['Bonk Flippers', 'Charms Character'])
    expect(usdc.categories).toEqual([])
    expect(launchpad.description).toBeNull()
    expect(launchpad.categories).toEqual([])
  })

  it('cuts a long description and drops categories that are not text', () => {
    const body = fixture('token-info-bonk.json')
    const attributes = {
      ...body.data.attributes,
      description: `  ${ 'woof '.repeat(200) }`,
      categories: ['Dog', '', null, 7, '  ']
    }

    const info = infoFieldsOf({ ...body, data: { ...body.data, attributes } })

    expect(info.description).toHaveLength(DESCRIPTION_MAX)
    expect(info.description.startsWith('woof')).toBe(true)
    expect(info.categories).toEqual(['Dog'])
  })
})

describe('sellPressureOf', () => {
  it('counts sells and buys of the token in the last hour by address', () => {
    const now = Date.parse('2026-12-04T18:10:00Z')
    const pressure = sellPressureOf(fixture('docs-token-trades.json'), BONK, now)

    expect(pressure.windowMinutes).toBe(60)
    expect(pressure.sellVolumeUsd).toBe(10000)
    expect(pressure.buyVolumeUsd).toBe(1000)
    expect(pressure.topSellersCount).toBe(3)
    expect(pressure.topSellersVolumeUsd).toBe(9000)
    expect(pressure.topSellersShare).toBeCloseTo(0.9)
  })

  it('works on a real pool trades response', () => {
    const now = Date.parse('2026-12-04T18:10:00Z')
    const pressure = sellPressureOf(fixture('pool-trades.json'), BONK, now)

    expect(pressure.sellVolumeUsd + pressure.buyVolumeUsd).toBeGreaterThan(0)
    expect(pressure.topSellersShare).toBeGreaterThanOrEqual(0)
    expect(pressure.topSellersShare).toBeLessThanOrEqual(1)
  })

  it('counts a trade by the token side, not by kind, when the token is the quote', () => {
    const body = {
      data: [{
        attributes: {
          block_timestamp: '2026-12-04T18:00:00Z',
          tx_from_address: 'Seller',
          kind: 'buy',
          from_token_address: USDC,
          to_token_address: BONK,
          volume_in_usd: '50'
        }
      }]
    }

    const pressure = sellPressureOf(body, USDC, Date.parse('2026-12-04T18:10:00Z'))

    expect(pressure.sellVolumeUsd).toBe(50)
    expect(pressure.buyVolumeUsd).toBe(0)
  })

  it('leaves sells with no wallet out of the top sellers, but counts them in the totals', () => {
    const sell = (wallet, volume) => ({
      attributes: {
        block_timestamp: '2026-12-04T18:00:00Z',
        tx_from_address: wallet,
        from_token_address: BONK,
        to_token_address: USDC,
        volume_in_usd: String(volume)
      }
    })

    const body = {
      data: [
        sell(null, 400),
        sell(undefined, 300),
        sell('A', 100),
        sell('B', 100),
        sell('C', 50),
        sell('D', 50)
      ]
    }

    const pressure = sellPressureOf(body, BONK, Date.parse('2026-12-04T18:10:00Z'))

    expect(pressure.sellVolumeUsd).toBe(1_000)
    expect(pressure.sellCount).toBe(6)
    expect(pressure.topSellersCount).toBe(3)
    expect(pressure.topSellersVolumeUsd).toBe(250)
    expect(pressure.topSellersShare).toBe(0.25)
  })

  it('skips anomalous trades and gives zeros with no trades', () => {
    const body = {
      data: [{
        attributes: {
          block_timestamp: '2026-12-04T18:00:00Z',
          from_token_address: BONK,
          to_token_address: USDC,
          volume_in_usd: '50',
          is_anomalous: true
        }
      }]
    }

    const pressure = sellPressureOf(body, BONK, Date.parse('2026-12-04T18:10:00Z'))

    expect(pressure.sellVolumeUsd).toBe(0)
    expect(pressure.topSellersShare).toBe(0)
    expect(pressure.topSellersCount).toBe(0)
  })

  it('shrinks the window when 300 trades do not reach back an hour', () => {
    const now = Date.parse('2026-12-04T18:10:00Z')
    const data = Array.from({ length: 300 }, (item, index) => ({
      attributes: {
        block_timestamp: new Date(now - index * 2_000).toISOString(),
        from_token_address: BONK,
        to_token_address: USDC,
        volume_in_usd: '1'
      }
    }))

    const pressure = sellPressureOf({ data }, BONK, now)

    expect(pressure.windowMinutes).toBeCloseTo(598 / 60)
    expect(pressure.sellVolumeUsd).toBe(300)
  })

  it('gives the real window of a very busy token, to the second', () => {
    const now = Date.parse('2026-12-05T08:39:01Z')
    const data = Array.from({ length: 300 }, (item, index) => ({
      attributes: {
        block_timestamp: new Date(now - 1_000 - Math.floor(index / 150) * 2_000).toISOString(),
        from_token_address: SOL,
        to_token_address: BONK,
        volume_in_usd: '1'
      }
    }))

    const cut = sellPressureOf({ data, meta: { next_cursor: 'older' } }, SOL, now)
    const whole = sellPressureOf({ data, meta: { next_cursor: null } }, SOL, now)

    expect(cut.windowMinutes).toBeCloseTo(3 / 60)
    expect(whole.windowMinutes).toBe(60)
  })
})

describe('candles', () => {
  it('reads OHLCV rows oldest first in ms', () => {
    const candles = candlesOf(fixture('pool-ohlcv.json'))

    expect(candles).toHaveLength(5)
    expect(candles[0].t).toBeLessThan(candles[4].t)
    expect(candles[4].t).toBe(1796407200 * 1000)
    expect(candles[4].close).toBeCloseTo(1.9589797e-6)
    expect(candles[4].low).toBeLessThanOrEqual(candles[4].close)
    expect(candles[4].high).toBeGreaterThanOrEqual(candles[4].close)
  })

  it('computes changes against the price now', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    const candles = [
      { t: now - 7 * 3_600_000, close: 50 },
      { t: now - 65 * 60_000, close: 100 },
      { t: now - 10 * 60_000, close: 104 }
    ]

    const changes = changesFromCandles(candles, 110, now)

    expect(changes.m5).toBeCloseTo((110 / 104 - 1) * 100)
    expect(changes.h1).toBeCloseTo(10)
    expect(changes.h6).toBeCloseTo(120)
  })

  it('gives null when no candle is old enough', () => {
    const now = Date.now()
    const changes = changesFromCandles([{ t: now - 60_000, close: 1 }], 1, now)

    expect(changes.h1).toBeNull()
  })
})

describe('holdersChangeOf', () => {
  const chart = (points) => ({ data: { attributes: { token_holders_list: points } } })
  const at = (ms) => new Date(ms).toISOString()
  const newest = Date.parse('2026-12-04T00:00:00Z')

  it('compares the newest point with the one closest to 7 days before it', () => {
    const body = chart([
      [at(newest - 9 * DAY_MS), 500],
      [at(newest - 7 * DAY_MS - 3_600_000), 1000],
      [at(newest - 3 * DAY_MS), 1020],
      [at(newest), 1100]
    ])

    expect(holdersChangeOf(body)).toBeCloseTo(10)
  })

  it('works on the docs-shaped chart', () => {
    expect(holdersChangeOf(fixture('docs-holders-chart.json'))).toBeCloseTo(1.2, 1)
  })

  it('is null when the chart covers less than about 5 days', () => {
    const body = chart([
      [at(newest - 4 * DAY_MS), 1000],
      [at(newest), 2000]
    ])

    expect(holdersChangeOf(body)).toBeNull()
  })

  it('is null with fewer than two points or a zero start', () => {
    expect(holdersChangeOf(chart([[at(newest), 5]]))).toBeNull()
    expect(holdersChangeOf(chart([[at(newest - 7 * DAY_MS), 0], [at(newest), 5]]))).toBeNull()
  })

  it('reads a real chart, oldest point first, about 7 days long', () => {
    const change = holdersChangeOf(fixture('holders-chart-bonk.json'))

    expect(change).toBeCloseTo((1_015_152 / 1_026_582 - 1) * 100, 2)
  })

  it('is null across a recount, like wrapped SOL halving in 7 hours', () => {
    expect(holdersChangeOf(fixture('holders-chart-sol.json'))).toBeNull()
  })

  it('still reads big real moves of a small crowd', () => {
    const body = chart([
      [at(newest - 7 * DAY_MS), 800],
      [at(newest - 3 * DAY_MS), 1_600],
      [at(newest), 1_700]
    ])

    expect(holdersChangeOf(body)).toBeCloseTo(112.5)
  })
})

describe('top holders and news', () => {
  it('adds up the top 10 holder shares', () => {
    expect(top10FromTopHolders(fixture('docs-top-holders.json'))).toBeCloseTo(48)
  })

  it('reads news newest first, from a top-level array', () => {
    const news = newsOf(fixture('docs-news.json'))

    expect(news.map((item) => item.title)).toEqual([
      'Bonk burns more tokens',
      'Bonk weekly recap',
      'Older Bonk story'
    ])

    expect(news[0]).toEqual({
      title: 'Bonk burns more tokens',
      url: 'https://example.com/bonk-burn',
      source: 'Example News',
      publishedAt: Date.parse('2026-12-04T12:00:00Z'),
      coins: ['bonk']
    })
  })
})

describe('newsAbout', () => {
  const SOL_NAMES = { names: ['Wrapped SOL', 'solana'], tickers: ['SOL'] }
  const titled = (title) => ({ title })
  const titlesOf = (items) => items.map((item) => item.title)

  it('keeps only real SOL news from the real answer', () => {
    const kept = newsAbout(newsOf(fixture('news-solana.json')), SOL_NAMES)

    expect(titlesOf(kept)).toEqual([
      'Forward Industries Chairman Kyle Samani sells 157,542 $SOL ($9.73M) via FalconX',
      'Solana Foundation joins Hong Kong tokenized securities initiative as SOL slides',
      'Data: 2.25M SOL worth about $137 million transferred from unknown wallet to new ' +
        'unknown wallet'
    ])
  })

  // One withdrawal in two headlines that share few words: the exact figures are the same.
  it('keeps one of two titles with the same exact figure, not a round one or a year', () => {
    const hype = { names: ['Hyperliquid'], tickers: ['HYPE'] }
    const items = [
      titled('New wallet withdraws 541,008 $HYPE ($32.34M) from Kraken'),
      titled('A newly created wallet withdrew 541,008 HYPE tokens from Kraken 5 hours ago, ' +
        'worth approximately $32.34 million.'),
      titled('Investment firm Arca transfers 100,000 HYPE tokens to Coinbase.'),
      titled('Whale moves 100,000 HYPE to a fresh address after the 2026 unlock'),
      titled('HYPE unlock schedule for 2026 explained')
    ]

    expect(titlesOf(newsAbout(items, hype))).toEqual([
      'New wallet withdraws 541,008 $HYPE ($32.34M) from Kraken',
      'Investment firm Arca transfers 100,000 HYPE tokens to Coinbase.',
      'Whale moves 100,000 HYPE to a fresh address after the 2026 unlock',
      'HYPE unlock schedule for 2026 explained'
    ])
  })

  it('needs the name or ticker as a whole word, the ticker as written', () => {
    const items = [
      titled('Solana ETF flows rise'),
      titled('SOLANA hits a new high'),
      titled('Solaris launches a token'),
      titled('Consolidation continues'),
      titled('sol price today')
    ]

    expect(titlesOf(newsAbout(items, SOL_NAMES))).toEqual([
      'Solana ETF flows rise',
      'SOLANA hits a new high'
    ])
  })

  it('ignores tickers too short to mean anything, and a leading $', () => {
    const items = [titled('GM, traders'), titled('$CWIF doubles overnight')]

    expect(titlesOf(newsAbout(items, { names: [], tickers: ['GM', '$CWIF'] }))).toEqual([
      '$CWIF doubles overnight'
    ])
  })

  it('drops items led by another coin they are tagged with, or listing it with others', () => {
    const tagged = (title, coins) => ({ title, coins })
    const items = [
      tagged(
        'Hyperliquid (HYPE) Revenue Tops Ethereum, Solana and BNB Chain',
        ['hyperliquid', 'solana']
      ),
      tagged('XRP Price Fell 11% as Bitcoin, Ethereum and Solana Lost 15%', ['ripple', 'solana']),
      tagged('Solana, XRP and Cardano lead the rebound', ['solana', 'ripple', 'cardano']),
      tagged('Crypto news: Bitcoin, Ethereum and Solana slip', ['solana']),
      tagged('Tokens Rally Broadly, Solana Up Over 21% in 24 Hours', ['solana']),
      tagged('Solana and TRON target Q1 2027 for quantum upgrades', ['solana', 'tron']),
      tagged('What would happen to SOL in a crash', ['solana', 'would']),
      tagged('Tokenization: Solana Surges 353% as Ethereum Slumps 31%', ['solana', 'ethereum'])
    ]

    const sol = { ...SOL_NAMES, coinIds: ['solana', 'wrapped-solana'] }

    expect(titlesOf(newsAbout(items, sol))).toEqual([
      'Tokens Rally Broadly, Solana Up Over 21% in 24 Hours',
      'Solana and TRON target Q1 2027 for quantum upgrades',
      'What would happen to SOL in a crash',
      'Tokenization: Solana Surges 353% as Ethereum Slumps 31%'
    ])
  })

  it('drops other languages', () => {
    const items = [
      titled('Kripto Para Piyasası Yükseldi: Bitcoin 47 Bin Doları Aştı'),
      titled('Bitcoin 40 Bin Dolardan Döndü: Yükselişin Arkasında Ne Var?'),
      { ...titled('Bitcoin 47 Bin Dolar'), source: 'Coin Muhendisi' },
      { ...titled('Bitcoin Eyes $47K After A Sharp Recovery'), source: 'Cointribune' },
      titled('Bitcoin’s Daily RSI Closed at 11.4, “Oversold”')
    ]

    expect(titlesOf(newsAbout(items, { names: ['Bitcoin'], tickers: ['BTC'] }))).toEqual([
      'Bitcoin Eyes $47K After A Sharp Recovery',
      'Bitcoin’s Daily RSI Closed at 11.4, “Oversold”'
    ])
  })

  it('drops other scripts and keeps one copy of a story', () => {
    const items = [
      titled('Popular Memecoin MEW Pledges $10,000 to Pasadena Humane'),
      titled('Popular Memecoin MEW Pledges $10,000 to Pasadena Humane Organization'),
      titled('MEW 社区捐款'),
      titled('Here is why MEW rallied over 30% today')
    ]

    expect(titlesOf(newsAbout(items, { names: ['cat in a dogs world'], tickers: ['MEW'] })))
      .toEqual([
        'Popular Memecoin MEW Pledges $10,000 to Pasadena Humane',
        'Here is why MEW rallied over 30% today'
      ])
  })
})
