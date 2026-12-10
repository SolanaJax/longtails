import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { paletteOf, resetPalettes } from '@/app/lib/palette'
import { DAY } from '@/app/lib/format'
import { resetClient } from '@/app/lib/coingecko/client'
import { resetCoinPrices } from '@/app/lib/coingecko/coins'
import { MINT_ACCOUNT_SOURCE, resetMintAuthorities } from '@/app/lib/holdings/mint'
import { resetRpc } from '@/app/lib/holdings/rpc'
import { fixture, mockFetch, ok } from '@/app/lib/coingecko/fixtures'
import { getPriceChart, loadPriceChart } from '@/app/lib/coingecko/chart'
import { getTokenPrices, getTokenSnapshots } from '@/app/lib/coingecko/snapshots'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const DEAD = 'Dead111111111111111111111111111111111111111'
const LAUNCHPAD = 'BsUW5sctrQdNxgn1hKNpbJjZERwshU5UUL2yu4mUpump'
const BONK_POOL = '31p1hptjhFo6ZD8oBqkfutNXQKGGPyi7YcEAfsyKW777'
const SOL_POOL = 'EmcrVz9WW3pWc6Zty1QMQ76RCjHnSdNpj54Muv6NMvNp'
const NOW = Date.parse('2026-12-04T18:10:00Z')

const infoFor = (url) => {
  if (url.includes(BONK)) return fixture('token-info-bonk.json')
  if (url.includes(USDC)) return fixture('token-info-usdc.json')

  return fixture('token-info-launchpad.json')
}

// Five minute candles for SOL priced in SOL, from 7 hours ago to now.
const solCandles = () => {
  const rows = Array.from({ length: 84 }, (item, index) => {
    const t = Math.floor(NOW / 1000) - index * 300

    return [t, 60, 60, 60, 60 + index * 0.05, 1000]
  })

  return { data: { attributes: { ohlcv_list: rows } } }
}

const publicRoutes = () => [
  { url: '/tokens/multi/', respond: ok(fixture('tokens-multi.json')) },
  { url: '/simple/networks/solana/token_price/', respond: ok(fixture('simple-token-price.json')) },
  { url: /\/tokens\/\w+\/info/, respond: (url) => ({ status: 200, body: infoFor(url) }) },
  { url: `/pools/${ BONK_POOL }/trades`, respond: ok(fixture('pool-trades.json')) },
  { url: `/pools/${ SOL_POOL }/trades`, respond: ok({ data: [] }) },
  { url: `/pools/${ SOL_POOL }/ohlcv/minute`, respond: ok(solCandles()) },
  { url: `/pools/${ BONK_POOL }/ohlcv/minute`, respond: ok(fixture('pool-ohlcv.json')) }
]

const usePlan = (key, plan) => {
  vi.stubEnv('COINGECKO_API_KEY', key)
  vi.stubEnv('COINGECKO_API_PLAN', plan)
}

beforeEach(() => {
  resetClient({ gapMs: 0, backoffMs: 1 })
  resetCoinPrices()
  resetMintAuthorities()
  resetRpc({ gapMs: 0 })
  resetPalettes()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('getTokenSnapshots on the keyless plan', () => {
  it('builds full snapshots from the free endpoints', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    const [bonk, sol, usdc] = await getTokenSnapshots([BONK, SOL, USDC, BONK])

    expect(bonk.address).toBe(BONK)
    expect(bonk.symbol).toBe('Bonk')
    expect(bonk.coinId).toBe('bonk')
    expect(bonk.priceUsd).toBeCloseTo(0.000001959, 9)
    expect(bonk.change).toEqual({ m5: 0.072, h1: -1.505, h6: -2.272, h24: -3.432 })
    expect(bonk.volumeUsd.h24).toBeCloseTo(633181.3, 0)
    expect(bonk.volumeUsd.h1).toBeCloseTo(5967.6, 0)
    expect(bonk.txns.h24).toEqual({ buys: 1155, sells: 1200, buyers: 262, sellers: 309 })
    expect(bonk.liquidityUsd).toBeCloseTo(2 * 1306188, 0)
    expect(bonk.marketCapUsd).toBeGreaterThan(1e8)
    expect(bonk.topPoolAddress).toBe(BONK_POOL)
    expect(bonk.poolCreatedAt).toBe(Date.parse('2026-05-01T01:08:20Z'))
    expect(bonk.gtScore).toBeCloseTo(57.03, 1)
    expect(bonk.holders).toEqual({ count: 1015167, top10Percent: 40.7037 })
    expect(bonk.hasMintAuthority).toBe(false)
    expect(bonk.isStablecoin).toBe(false)
    expect(bonk.sellPressure.windowMinutes).toBe(60)
    expect(bonk.holdersChange7d).toBeNull()
    expect(bonk.news).toEqual([])
    expect(bonk.description).toMatch(/^Bonk is a dog-themed memecoin/)
    expect(bonk.categories).toEqual(['Bonk Flippers', 'Charms Character'])

    expect(bonk.sources.priceUsd.endpoint)
      .toBe('/onchain/simple/networks/solana/token_price/{addresses}')

    expect(bonk.sources['change.h1'].endpoint)
      .toBe('/onchain/networks/solana/tokens/multi/{addresses}')

    expect(bonk.sources.gtScore.endpoint).toBe('/onchain/networks/solana/tokens/{address}/info')
    expect(bonk.sources.sellPressure.endpoint).toBe('/onchain/networks/solana/pools/{pool}/trades')
    expect(bonk.sources.sellPressure.fetchedAt).toBe(NOW)

    // The saved SOL top pool is a fake MONERO / SOL pool, so nothing is read from it.
    expect(sol.change.h24).toBeCloseTo(-5.9159, 3)
    expect(sol.change.h1).toBeNull()
    expect(sol.topPoolAddress).toBeNull()
    expect(sol.liquidityUsd).toBeGreaterThan(0)

    expect(usdc.isStablecoin).toBe(true)
    expect(usdc.hasMintAuthority).toBe(true)
    expect(usdc.change.h1).toBeNull()

    const urls = calls.map((call) => call.url)
    const minuteCalls = urls.filter((url) => url.includes('/ohlcv/minute'))

    expect(minuteCalls).toHaveLength(0)
    expect(urls.filter((url) => url.includes('/tokens/multi/'))).toHaveLength(1)
    expect(urls.some((url) => /holders_chart|top_holders|news|\/tokens\/\w+\/trades/.test(url)))
      .toBe(false)
  })

  it('marks a token that tokens/multi left out as not listed, with no market values', async () => {
    usePlan('', '')
    mockFetch(publicRoutes())

    const [unlisted] = await getTokenSnapshots([DEAD])

    expect(unlisted.listed).toBe(false)
    expect(unlisted.answered).toContain('/onchain/networks/solana/tokens/multi/{addresses}')
    expect(unlisted.topPoolAddress).toBeNull()
    expect(unlisted.liquidityUsd).toBeNull()
    expect(unlisted.sources.topPoolAddress).toBeUndefined()
    expect(unlisted.sources.liquidityUsd).toBeUndefined()
    expect(unlisted.sellPressure).toBeNull()
  })

  it('marks a token with no top pool as known to have no pool', async () => {
    usePlan('', '')
    const body = {
      data: [{
        id: `solana_${ DEAD }`,
        attributes: { address: DEAD, name: 'Dead', symbol: 'DED', price_usd: null },
        relationships: { top_pools: { data: [] } }
      }]
    }

    mockFetch([{ url: '/tokens/multi/', respond: ok(body) }])

    const [dead] = await getTokenSnapshots([DEAD])

    expect(dead.name).toBe('Dead')
    expect(dead.listed).toBe(true)
    expect(dead.liquidityUsd).toBe(0)
    expect(dead.sources.topPoolAddress).toBeDefined()
  })

  it('keeps all nulls when tokens/multi fails, so a live token never looks dead', async () => {
    usePlan('', '')
    mockFetch([
      { url: '/tokens/multi/', respond: () => ({ status: 429 }) },
      { url: '/simple/', respond: () => ({ status: 500 }) },
      { url: '/info', respond: () => ({ status: 500 }) }
    ])

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.liquidityUsd).toBeNull()
    expect(bonk.priceUsd).toBeNull()
    expect(bonk.topPoolAddress).toBeNull()
    expect(bonk.sources).toEqual({})
    expect(bonk.fetchedAt).toBe(NOW)
  })

  it('never throws, even when every request fails', async () => {
    usePlan('', '')
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline')
    }))

    const snapshots = await getTokenSnapshots([BONK, SOL])

    expect(snapshots.map((snapshot) => snapshot.address)).toEqual([BONK, SOL])
    expect(snapshots[0].change).toEqual({ m5: null, h1: null, h6: null, h24: null })
    expect(snapshots[0].news).toEqual([])
  })

  it('uses the top pool for liquidity when a launchpad token has no total reserve', async () => {
    usePlan('', '')
    mockFetch([
      { url: '/tokens/multi/', respond: ok(fixture('tokens-multi-launchpad.json')) },
      { url: '/info', respond: ok(fixture('token-info-launchpad.json')) }
    ])

    const [token] = await getTokenSnapshots([LAUNCHPAD])

    expect(token.symbol).toBe('DOATH')
    expect(token.marketCapUsd).toBeNull()
    expect(token.fdvUsd).toBeGreaterThan(0)
    expect(token.liquidityUsd).toBeCloseTo(1435.53, 2)
    expect(token.sources.liquidityUsd.endpoint)
      .toBe('/onchain/networks/solana/tokens/multi/{addresses}')
  })

  it('returns an empty list for no addresses', async () => {
    expect(await getTokenSnapshots([])).toEqual([])
    expect(await getTokenSnapshots(null)).toEqual([])
  })
})

describe('getTokenSnapshots on the Analyst plan', () => {
  const proRoutes = () => [
    { url: /\/tokens\/\w+\/trades/, respond: ok(fixture('docs-token-trades.json')) },
    { url: '/holders_chart', respond: ok(fixture('docs-holders-chart.json')) },
    { url: '/top_holders', respond: ok(fixture('docs-top-holders.json')) },
    { url: '/news', respond: ok(fixture('docs-news.json')) },
    ...publicRoutes()
  ]

  it('adds token trades, holder trend and news, and sends the key', async () => {
    usePlan('test-key', 'pro')
    const { calls } = mockFetch(proRoutes())

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.sellPressure).toEqual({
      windowMinutes: 60,
      buyCount: 1,
      sellCount: 4,
      buyVolumeUsd: 1000,
      sellVolumeUsd: 10000,
      topSellersCount: 3,
      topSellersVolumeUsd: 9000,
      topSellersShare: 0.9
    })

    expect(bonk.sources.sellPressure.endpoint)
      .toBe('/onchain/networks/solana/tokens/{address}/trades')

    expect(bonk.holdersChange7d).toBeCloseTo(1.2, 1)
    expect(bonk.news.map((item) => item.title)).toEqual([
      'Bonk burns more tokens',
      'Bonk weekly recap'
    ])

    expect(bonk.sources.news.endpoint).toBe('/news')

    const newsCall = calls.find((call) => call.url.includes('/news'))
    expect(newsCall.url).toContain('coin_id=bonk')
    expect(newsCall.init.headers['x-cg-pro-api-key']).toBe('test-key')
    const apiCalls = calls.filter((call) => !call.url.includes('coin-images'))
    expect(apiCalls.every((call) => call.url.startsWith('https://pro-api.coingecko.com/api/v3/')))
      .toBe(true)

    expect(calls.some((call) => call.url.includes('/top_holders'))).toBe(false)
  })

  // tokens/multi with BONK's main pool on the exchange given.
  const multiOnDex = (dex) => {
    const body = structuredClone(fixture('tokens-multi.json'))
    const isBonkPool = (pool) => pool.id === `solana_${ BONK_POOL }`

    body.included.find(isBonkPool).relationships.dex.data.id = dex

    return body
  }

  const eventOf = (kind, usd, time) => ({
    attributes: { kind, volume_in_usd: usd, block_timestamp: time }
  })

  const EVENTS = {
    data: [
      eventOf('remove', '51000', '2026-12-04T17:10:00Z'),
      eventOf('add', '60000', '2026-12-04T16:00:00Z')
    ]
  }

  const eventCalls = (calls) => calls.filter((call) => call.url.includes('/liquidity_events'))

  it('asks liquidity events only for a PumpSwap or Meteora DAMM v2 main pool', async () => {
    usePlan('test-key', 'pro')

    const { calls: other } = mockFetch(proRoutes())
    const [onMeteora] = await getTokenSnapshots([BONK])

    resetClient({ gapMs: 0, backoffMs: 1 })

    const { calls } = mockFetch([
      { url: '/tokens/multi/', respond: ok(multiOnDex('pumpswap')) },
      { url: '/liquidity_events', respond: ok(EVENTS) },
      ...proRoutes()
    ])

    const [onPumpSwap] = await getTokenSnapshots([BONK])

    expect(eventCalls(other)).toHaveLength(0)
    expect(onMeteora.liquidityEvents).toBeNull()
    expect(eventCalls(calls)).toHaveLength(1)
    expect(eventCalls(calls)[0].url).toContain(`/pools/${ BONK_POOL }/liquidity_events`)
    expect(onPumpSwap.liquidityEvents).toMatchObject({
      pool: BONK_POOL,
      events: [
        { kind: 'remove', usd: 51_000, at: Date.parse('2026-12-04T17:10:00Z') },
        { kind: 'add', usd: 60_000, at: Date.parse('2026-12-04T16:00:00Z') }
      ]
    })

    expect(onPumpSwap.sources.liquidityEvents.endpoint)
      .toBe('/onchain/networks/solana/pools/{pool}/liquidity_events')
  })

  it('leaves liquidity events out when the call fails, and the rest as it was', async () => {
    usePlan('test-key', 'pro')
    mockFetch([
      { url: '/tokens/multi/', respond: ok(multiOnDex('meteora-damm-v2')) },
      { url: '/liquidity_events', respond: () => ({ status: 400 }) },
      ...proRoutes()
    ])

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.liquidityEvents).toBeNull()
    expect(bonk.answered).not.toContain('/onchain/networks/solana/pools/{pool}/liquidity_events')
    expect(bonk.gtScore).not.toBeNull()
    expect(bonk.sellPressure).not.toBeNull()
  })

  it('pages token trades until they reach back an hour, three pages at most', async () => {
    usePlan('test-key', 'pro')

    // Each page holds 300 trades, newest first, `minutesPerPage` apart from the page before.
    const tradesRoute = (minutesPerPage) => ({
      url: /\/tokens\/\w+\/trades/,
      respond: (url) => {
        const page = Number(new URL(url).searchParams.get('cursor') ?? 0)
        const trade = (index) => {
          const minutesAgo = (page + index / 300) * minutesPerPage

          return {
            attributes: {
              block_timestamp: new Date(NOW - minutesAgo * 60_000).toISOString(),
              from_token_address: BONK,
              to_token_address: USDC,
              volume_in_usd: '1'
            }
          }
        }

        const data = Array.from({ length: 300 }, (item, index) => trade(index))

        return { status: 200, body: { data, meta: { next_cursor: String(page + 1) } } }
      }
    })

    const tradeCalls = (calls) => calls.filter((call) => /\/tokens\/\w+\/trades/.test(call.url))

    const slow = mockFetch([tradesRoute(25), ...proRoutes()])
    const [bonk] = await getTokenSnapshots([BONK])

    expect(tradeCalls(slow.calls)).toHaveLength(3)
    expect(bonk.sellPressure.windowMinutes).toBe(60)

    resetClient({ gapMs: 0, backoffMs: 1 })
    const fast = mockFetch([tradesRoute(4), ...proRoutes()])
    const [busy] = await getTokenSnapshots([BONK])

    expect(tradeCalls(fast.calls)).toHaveLength(3)
    expect(busy.sellPressure.windowMinutes).toBeCloseTo(12, 0)

    resetClient({ gapMs: 0, backoffMs: 1 })
    const seconds = mockFetch([tradesRoute(0.1), ...proRoutes()])
    const [sol] = await getTokenSnapshots([BONK])

    expect(tradeCalls(seconds.calls)).toHaveLength(1)
    expect(sol.sellPressure.windowMinutes).toBeCloseTo(0.1, 1)
  })

  it('asks SOL\'s news under solana, and keeps only items about SOL', async () => {
    usePlan('test-key', 'pro')
    const { calls } = mockFetch([
      { url: '/news', respond: ok(fixture('news-solana.json')) },
      ...proRoutes()
    ])

    const [sol] = await getTokenSnapshots([SOL])

    const newsCall = calls.find((call) => call.url.includes('/news'))
    expect(newsCall.url).toContain('coin_id=solana&')
    expect(sol.news).toHaveLength(3)
    expect(sol.news.every((item) => /\bSOL\b|Solana/.test(item.title))).toBe(true)
  })

  it('leaves out SOL news led by another coin or listing SOL with others', async () => {
    usePlan('test-key', 'pro')
    vi.setSystemTime(Date.parse('2026-12-06T21:00:00Z'))
    mockFetch([{ url: '/news', respond: ok(fixture('news-solana-lists.json')) }, ...proRoutes()])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.news.map((item) => item.title)).toEqual([
      'Blip launches zero-fee white-label API for Solana crypto cards',
      'Solana rebounds 12% from recent low, recovers to $60 as DeFi activity stays high',
      'Solana and TRON target Q1 2027 for quantum security upgrades as major blockchains ' +
        'race to adapt',
      'Tokenization: Solana Surges 353% as Ethereum Slumps 31%',
      'SOL Breaks Above $60, Up 11.04% Intraday'
    ])
  })

  it('holds no news when no item is about the token', async () => {
    usePlan('test-key', 'pro')
    const elsewhere = fixture('docs-news.json').map((item) => {
      return { ...item, title: 'Akash ships a security upgrade' }
    })

    mockFetch([{ url: '/news', respond: ok(elsewhere) }, ...proRoutes()])

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.news).toEqual([])
    expect(bonk.answered).toContain('/news')
  })

  it('asks top_holders only when token info has no top 10 share', async () => {
    usePlan('test-key', 'pro')
    mockFetch([
      { url: '/tokens/multi/', respond: ok(fixture('tokens-multi-launchpad.json')) },
      { url: '/info', respond: ok(fixture('token-info-launchpad.json')) },
      ...proRoutes()
    ])

    const [token] = await getTokenSnapshots([LAUNCHPAD])

    expect(token.holders.top10Percent).toBeCloseTo(48)
    expect(token.sources['holders.top10Percent'].endpoint)
      .toBe('/onchain/networks/solana/tokens/{address}/top_holders')
  })

  it('falls back to pool trades when token trades are not on the plan', async () => {
    usePlan('test-key', 'pro')
    mockFetch([
      { url: /\/tokens\/\w+\/trades/, respond: () => ({ status: 401 }) },
      { url: '/holders_chart', respond: () => ({ status: 403 }) },
      { url: '/news', respond: () => ({ status: 403 }) },
      ...publicRoutes()
    ])

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.sources.sellPressure.endpoint).toBe('/onchain/networks/solana/pools/{pool}/trades')
    expect(bonk.holdersChange7d).toBeNull()
    expect(bonk.news).toEqual([])
    expect(bonk.priceUsd).not.toBeNull()
  })
})

describe('the main pool, the launch and the usual day', () => {
  const POOLS_PATH = '/tokens/So11111111111111111111111111111111111111112/pools'
  const SOL_POOLS = { url: POOLS_PATH, respond: ok(fixture('token-pools-sol.json')) }
  const COINS = { url: '/coins/markets?', respond: ok(fixture('coin-markets.json')) }
  const REAL_SOL_POOL = 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE'

  it('picks the biggest real pool when tokens/multi names a fake one', async () => {
    usePlan('', '')
    mockFetch([SOL_POOLS, COINS, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL])

    // The list starts with $2B and $1.3B fake pools that trade under 0.3% of that a day.
    expect(sol.topPoolAddress).toBe(REAL_SOL_POOL)
    expect(sol.txns.h24.buys).toBe(44230)
    expect(sol.poolCreatedAt).toBe(Date.parse('2026-05-01T00:00:06Z'))
    expect(sol.sources.topPoolAddress.endpoint)
      .toBe('/onchain/networks/solana/tokens/{address}/pools')

    // The coin's all-time low, in 2020, is older than any of its pools.
    expect(sol.launchedAt).toBe(Date.parse('2020-05-11T19:35:23.449Z'))
  })

  it('adds up only the real pools for liquidity, not the fake ones in the token total', async () => {
    usePlan('', '')
    const dec9 = { url: POOLS_PATH, respond: ok(fixture('token-pools-sol-dec9.json')) }
    const { calls } = mockFetch([dec9, COINS, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL])
    const isPoolList = (call) => call.url.includes(POOLS_PATH)
    const asked = new URL(calls.find(isPoolList).url).searchParams

    // The list names the tokens on both sides, to tell which ones CoinGecko lists.
    expect(asked.get('include')).toBe('base_token,quote_token')

    expect(sol.liquidityUsd / 1e6).toBeCloseTo(50.35, 2)
    expect(sol.liquidityPools.counted).toHaveLength(10)
    expect(sol.liquidityPools.leftOut[0]).toEqual({
      name: 'MONERO / SOL',
      reserveUsd: 1_925_497_977.2146
    })

    expect(sol.sources.liquidityUsd.endpoint)
      .toBe('/onchain/networks/solana/tokens/{address}/pools')
  })

  it('asks liquidity events for a main pool from the list when its exchange has them', async () => {
    usePlan('test-key', 'pro')
    const isEventsCall = (call) => call.url.includes('/liquidity_events')
    const removed = {
      attributes: {
        kind: 'remove',
        volume_in_usd: '51000',
        block_timestamp: '2026-12-04T17:10:00Z'
      }
    }

    const events = { url: '/liquidity_events', respond: ok({ data: [removed] }) }
    const { calls: onOrca } = mockFetch([SOL_POOLS, events, COINS, ...publicRoutes()])
    const [solOnOrca] = await getTokenSnapshots([SOL])

    resetClient({ gapMs: 0, backoffMs: 1 })

    const solPools = structuredClone(fixture('token-pools-sol.json'))
    const isMainPool = (pool) => pool.id === `solana_${ REAL_SOL_POOL }`
    solPools.data.find(isMainPool).relationships.dex.data.id = 'pumpswap'
    const onPumpSwap = { url: POOLS_PATH, respond: ok(solPools) }
    const { calls } = mockFetch([onPumpSwap, events, COINS, ...publicRoutes()])
    const [sol] = await getTokenSnapshots([SOL])

    // The recorded list puts the main pool on Orca, which the call does not know.
    expect(onOrca.some(isEventsCall)).toBe(false)
    expect(solOnOrca.liquidityEvents).toBeNull()

    expect(calls.filter(isEventsCall)).toHaveLength(1)
    expect(calls.find(isEventsCall).url).toContain(`/pools/${ REAL_SOL_POOL }/liquidity_events`)
    expect(sol.topPoolAddress).toBe(REAL_SOL_POOL)
    expect(sol.liquidityEvents).toEqual({
      pool: REAL_SOL_POOL,
      poolUsd: 14_446_927.8362,
      events: [{ kind: 'remove', usd: 51_000, at: Date.parse('2026-12-04T17:10:00Z') }]
    })
  })

  it('knows no liquidity when every pool in the list looks odd', async () => {
    usePlan('', '')
    const solPools = fixture('token-pools-sol-dec9.json')
    const isFake = (pool) => Number(pool.attributes.reserve_in_usd) > 1e9
    const onlyFakes = { ...solPools, data: solPools.data.filter(isFake) }
    const fakes = { url: POOLS_PATH, respond: ok(onlyFakes) }
    mockFetch([fakes, COINS, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.liquidityUsd).toBeNull()
    expect(sol.liquidityPools.counted).toEqual([])
    expect(sol.liquidityPools.leftOut).toHaveLength(4)
  })

  it('keeps the 0 of a token named with no pool when its list has only odd pools', async () => {
    usePlan('', '')
    const multi = fixture('tokens-multi.json')
    const withNoPool = (token) => {
      const noPools = { ...token.relationships, top_pools: { data: [] } }
      const attributes = { ...token.attributes, total_reserve_in_usd: '0' }

      return { ...token, attributes, relationships: noPools }
    }

    const solPools = fixture('token-pools-sol-dec9.json')
    const isFake = (pool) => Number(pool.attributes.reserve_in_usd) > 1e9
    const onlyFakes = { ...solPools, data: solPools.data.filter(isFake) }
    mockFetch([
      { url: '/tokens/multi/', respond: ok({ ...multi, data: multi.data.map(withNoPool) }) },
      { url: POOLS_PATH, respond: ok(onlyFakes) },
      COINS,
      ...publicRoutes()
    ])

    const [sol] = await getTokenSnapshots([SOL], { prices: false })

    expect(sol.liquidityUsd).toBe(0)
    expect(sol.liquidityPools).toBeNull()
  })

  it('keeps the token total when the pool list fails, and says it is not from the pools', async () => {
    usePlan('', '')
    const failed = { url: POOLS_PATH, respond: () => ({ status: 500 }) }
    mockFetch([failed, COINS, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.liquidityUsd).toBeGreaterThan(1e9)
    expect(sol.liquidityPools).toBeNull()
    expect(sol.sources.liquidityUsd.bothSides).toBe(true)
  })

  it('keeps the pool tokens/multi names when it is a real one', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.topPoolAddress).toBe(BONK_POOL)
    expect(bonk.sources.topPoolAddress.endpoint).toMatch(/tokens\/multi/)
    expect(calls.some((call) => call.url.includes(`/tokens/${ BONK }/pools`))).toBe(true)
  })

  it('never calls a listed coin new without the coin\'s own dates', async () => {
    usePlan('', '')
    const coinsFail = { url: '/coins/markets?', respond: () => ({ status: 500 }) }
    mockFetch([SOL_POOLS, coinsFail, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.topPoolAddress).toBe(REAL_SOL_POOL)
    expect(sol.launchedAt).toBeNull()
  })

  it('dates a token with no coin from its oldest pool', async () => {
    usePlan('', '')
    vi.setSystemTime(Date.parse('2026-12-05T06:00:00Z'))

    const launchpad = fixture('tokens-multi-launchpad.json')
    const young = launchpad.included[0]
    const younger = {
      ...young,
      attributes: { ...young.attributes, pool_created_at: '2026-12-05T02:00:00Z' }
    }

    mockFetch([
      { url: '/tokens/multi/', respond: ok(launchpad) },
      { url: '/info', respond: ok(fixture('token-info-launchpad.json')) },
      { url: `/tokens/${ LAUNCHPAD }/pools`, respond: ok({ data: [younger, young] }) }
    ])

    const [token] = await getTokenSnapshots([LAUNCHPAD])

    expect(token.launchedAt).toBe(Date.parse('2026-12-04T18:17:42Z'))
  })

  it('skips the pool list and the usual day below the first few tokens on the keyless plan', async () => {
    usePlan('', '')
    const { calls } = mockFetch([SOL_POOLS, COINS, ...publicRoutes()])

    const [bonk] = await getTokenSnapshots([BONK], { ranks: new Map([[BONK, 8]]) })

    expect(calls.some((call) => call.url.includes('/pools?'))).toBe(false)
    expect(calls.some((call) => call.url.includes('/ohlcv/day'))).toBe(false)
    expect(bonk.launchedAt).toBeNull()
    expect(bonk.usualVolume).toBeNull()
  })

  // tokens/multi named a fake pool for SOL, so its first pick looks wrong: one more call.
  it('asks for the pool list below the first few tokens only when the named pool was not taken', async () => {
    usePlan('', '')
    const { calls } = mockFetch([SOL_POOLS, COINS, ...publicRoutes()])

    const [sol] = await getTokenSnapshots([SOL], { ranks: new Map([[SOL, 8]]) })
    const poolCalls = calls.filter((call) => call.url.includes(`/tokens/${ SOL }/pools`))

    expect(poolCalls).toHaveLength(1)
    expect(calls.some((call) => call.url.includes('/ohlcv/day'))).toBe(false)
    expect(sol.topPoolAddress).toBe('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE')
    expect(sol.usualVolume).toBeNull()
  })

  it('compares a coin\'s day with its last 30 days on Analyst', async () => {
    usePlan('test-key', 'pro')
    const { calls } = mockFetch([
      SOL_POOLS,
      COINS,
      { url: '/coins/solana/market_chart', respond: ok(fixture('coin-chart-solana.json')) },
      ...publicRoutes()
    ])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.usualVolume.basis).toBe('coin')
    expect(sol.usualVolume.days).toBe(30)
    expect(sol.usualVolume.todayUsd).toBe(4_644_524_008)
    expect(sol.usualVolume.usualUsd / 1e9).toBeCloseTo(2.5, 1)
    expect(sol.sources.usualVolume.endpoint).toBe('/coins/{id}/market_chart')

    // The recorded chart kept only its volumes, so there are no daily prices to carry.
    expect(sol.dailyPrices).toBeNull()

    const chartCall = calls.find((call) => call.url.includes('/market_chart'))
    expect(chartCall.url).toContain('days=30')
    expect(chartCall.url).toContain('interval=daily')
  })

  it('carries the coin chart\'s daily prices, for the lessons\' real past days', async () => {
    usePlan('test-key', 'pro')

    const start = Date.parse('2026-11-09T00:00:00Z')
    const prices = Array.from({ length: 31 }, (_, index) => [start + index * DAY, 60 + index])
    const chart = { ...fixture('coin-chart-solana.json'), prices }

    mockFetch([
      SOL_POOLS,
      COINS,
      { url: '/coins/solana/market_chart', respond: ok(chart) },
      ...publicRoutes()
    ])

    const [sol] = await getTokenSnapshots([SOL])

    expect(sol.dailyPrices).toHaveLength(31)
    expect(sol.dailyPrices[0]).toEqual({ t: start, close: 60 })
    expect(sol.sources.dailyPrices.endpoint).toBe('/coins/{id}/market_chart')
  })

  it('compares the main pool with its own daily candles when there is no coin chart', async () => {
    usePlan('', '')
    mockFetch([
      { url: `/pools/${ BONK_POOL }/ohlcv/day`, respond: ok(fixture('pool-ohlcv-day.json')) },
      ...publicRoutes()
    ])

    vi.setSystemTime(Date.parse('2026-12-06T20:45:00Z'))
    const [bonk] = await getTokenSnapshots([BONK])

    // 31 candles: today's, still running, is left out.
    expect(bonk.usualVolume.basis).toBe('pool')
    expect(bonk.usualVolume.days).toBe(30)
    expect(bonk.usualVolume.todayUsd).toBeCloseTo(301060.26, 1)
    expect(bonk.sources.usualVolume.endpoint)
      .toBe('/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}')

    // Each day candle's close is the price at the end of its day, today's at now.
    const now = Date.parse('2026-12-06T20:45:00Z')

    expect(bonk.dailyPrices.length).toBeGreaterThanOrEqual(30)
    expect(bonk.dailyPrices.at(-1).t).toBe(now)
    expect(bonk.dailyPrices.at(-2).t).toBe(Date.parse('2026-12-06T00:00:00Z'))
  })
})

describe('mint and freeze authority', () => {
  const RPC_URL = 'https://api.mainnet-beta.solana.com'

  const mintAccount = (mintAuthority, freezeAuthority) => ({
    rpc: 'getAccountInfo',
    url: RPC_URL,
    respond: () => ({
      status: 200,
      body: {
        jsonrpc: '2.0',
        id: 1,
        result: { value: { data: { parsed: { info: { mintAuthority, freezeAuthority } } } } }
      }
    })
  })

  const unknownAuthorities = () => {
    const info = fixture('token-info-bonk.json')
    info.data.attributes.mint_authority = null
    info.data.attributes.freeze_authority = null

    return info
  }

  it('reads them from Solana when Coingecko does not know them', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      mintAccount('CTQE6PMesbH4szKR9Nk5moj9WWUr9MVGP734wYX9wy3p', null),
      { url: '/info', respond: ok(unknownAuthorities()) },
      ...publicRoutes()
    ])

    const [bonk] = await getTokenSnapshots([BONK])
    await getTokenSnapshots([BONK])

    expect(bonk.hasMintAuthority).toBe(true)
    expect(bonk.hasFreezeAuthority).toBe(false)
    expect(bonk.sources.hasMintAuthority.endpoint).toBe(MINT_ACCOUNT_SOURCE)
    expect(calls.filter((call) => call.url === RPC_URL)).toHaveLength(1)
  })

  it('does not hold the check-up long for a slow Solana answer', async () => {
    usePlan('', '')
    const slowMint = { rpc: 'getAccountInfo', url: RPC_URL, respond: () => new Promise(() => {}) }

    mockFetch([slowMint, { url: '/info', respond: ok(unknownAuthorities()) }, ...publicRoutes()])

    const startedAt = Date.now()
    const [bonk] = await getTokenSnapshots(['SlowMint1111111111111111111111111111111111'])

    expect(Date.now() - startedAt).toBeLessThan(6_000)
    expect(bonk.hasMintAuthority).toBeNull()
  }, 20_000)

  it('does not ask Solana when Coingecko knows', async () => {
    usePlan('', '')
    const { calls } = mockFetch([mintAccount('x', 'y'), ...publicRoutes()])

    const [bonk] = await getTokenSnapshots([BONK])

    expect(bonk.hasMintAuthority).toBe(false)
    expect(calls.some((call) => call.url === RPC_URL)).toBe(false)
  })
})

describe('getPriceChart', () => {
  it('returns closes oldest first', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    const chart = await getPriceChart(BONK_POOL, '24h')

    expect(chart).toHaveLength(5)
    expect(chart[0].t).toBeLessThan(chart[4].t)
    expect(calls[0].url).toContain('aggregate=15')
    expect(calls[0].url).toContain('limit=96')
  })

  it('passes the token side and gives an empty list on failure', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    await getPriceChart(SOL_POOL, '24h', { token: SOL })
    expect(calls[0].url).toContain(`token=${ SOL }`)

    expect(await getPriceChart('missing-pool', '7d')).toEqual([])
    expect(await getPriceChart(null)).toEqual([])
  })

  it('tells a failed call apart from an empty chart', async () => {
    usePlan('', '')
    mockFetch(publicRoutes())

    const loaded = await loadPriceChart(BONK_POOL, '24h')

    expect(loaded.failed).toBe(false)
    expect(loaded.points).toHaveLength(5)
    expect(await loadPriceChart('missing-pool', '7d'))
      .toMatchObject({ points: [], failed: false, days: null })

    mockFetch([{ url: '/ohlcv/', respond: () => ({ status: 500, body: {} }) }])
    expect(await loadPriceChart(BONK_POOL, '7d'))
      .toMatchObject({ points: [], failed: true, days: null })

    expect(await loadPriceChart(null)).toMatchObject({ points: [], failed: false, days: null })
  })
})

describe('coin numbers for listed coins', () => {
  const COIN_PATH = '/coins/markets?'
  const COIN_ROUTE = { url: COIN_PATH, respond: ok(fixture('coin-markets.json')) }
  const isCoinCall = (call) => call.url.includes(COIN_PATH)

  it('uses the coin numbers over the onchain ones, from one keyless call', async () => {
    usePlan('', '')
    const { calls } = mockFetch([COIN_ROUTE, ...publicRoutes()])

    const [bonk, sol, usdc] = await getTokenSnapshots([BONK, SOL, USDC], { detail: false })
    const coinCalls = calls.filter(isCoinCall)

    expect(coinCalls).toHaveLength(1)
    expect(coinCalls[0].url).toMatch(/^https:\/\/api\.coingecko\.com\/api\/v3\/coins\/markets\?/)
    expect(coinCalls[0].url).toContain('ids=bonk%2Csolana%2Cusd-coin')
    expect(coinCalls[0].url).toContain('price_change_percentage=1h')
    expect(coinCalls[0].init.headers).not.toHaveProperty('x-cg-demo-api-key')

    expect(sol.priceUsd).toBe(57.68)
    expect(sol.marketCapUsd).toBe(34_206_411_434)
    expect(sol.change.h24).toBeCloseTo(-13.30753, 5)
    expect(sol.change.h1).toBeCloseTo(0.2367, 4)
    expect(sol.volumeUsd.h24).toBe(4_644_524_008)

    // SOL itself: named Solana, the 'solana' coin, and not a copy of a coin it tracks.
    expect(sol.name).toBe('Solana')
    expect(sol.coinId).toBe('solana')
    expect(sol.asset).toBeNull()
    expect(sol.sources.priceUsd.endpoint).toBe('/coins/markets')
    expect(sol.sources['change.h1'].endpoint).toBe('/coins/markets')
    expect(usdc.priceUsd).toBe(0.999436)
    expect(usdc.change.h1).toBeCloseTo(-0.0033, 4)
    expect(usdc.asset).toBeNull()

    // BONK is its own coin: the changes and volume are the coin's, the price is its pools'.
    expect(bonk.change.h24).toBeCloseTo(8.03899, 5)
    expect(bonk.volumeUsd.h24).toBe(24_013_281)
    expect(bonk.change.m5).toBe(0.072)
    expect(bonk.sources.priceUsd.endpoint).not.toBe('/coins/markets')
    expect(bonk.priceUsd).toBeCloseTo(0.000001959, 9)
  })

  it('goes through the pro URL with the key on Analyst', async () => {
    usePlan('test-key', 'pro')
    const { calls } = mockFetch([COIN_ROUTE, ...publicRoutes()])

    await getTokenSnapshots([SOL], { detail: false })

    const [coinCall] = calls.filter(isCoinCall)
    expect(coinCall.url).toMatch(/^https:\/\/pro-api\.coingecko\.com\/api\/v3\/coins\/markets\?/)
    expect(coinCall.init.headers['x-cg-pro-api-key']).toBe('test-key')
  })

  it('falls back to the onchain numbers when the coin call fails', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      { url: COIN_PATH, respond: () => ({ status: 500 }) },
      ...publicRoutes()
    ])

    const coinCalls = () => calls.filter(isCoinCall).length

    const [sol] = await getTokenSnapshots([SOL], { detail: false })
    const afterFirst = coinCalls()
    await getTokenSnapshots([USDC], { detail: false })

    expect(afterFirst).toBeGreaterThan(0)
    expect(coinCalls()).toBe(afterFirst)
    expect(sol.priceUsd).not.toBe(57.68)
    expect(sol.priceUsd).toBeGreaterThan(0)
    expect(sol.change.h1).toBeNull()
    expect(sol.sources.priceUsd.endpoint).not.toBe('/coins/markets')
  })

  it('keeps each coin a minute, and asks only for the coins it does not have', async () => {
    usePlan('', '')
    const { calls } = mockFetch([COIN_ROUTE, ...publicRoutes()])

    await getTokenSnapshots([BONK], { detail: false })
    await getTokenSnapshots([BONK, SOL], { detail: false })

    const coinUrls = calls.filter(isCoinCall).map((call) => call.url)

    expect(coinUrls).toHaveLength(2)
    expect(coinUrls[0]).toContain('ids=bonk&')
    expect(coinUrls[1]).toContain('ids=solana&')
  })

  it('makes no coin call for a token Coingecko does not list as a coin', async () => {
    usePlan('', '')
    const { calls } = mockFetch([COIN_ROUTE, ...publicRoutes()])

    await getTokenSnapshots([LAUNCHPAD, DEAD], { detail: false })

    expect(calls.some(isCoinCall)).toBe(false)
  })
})

describe('the 24h change', () => {
  it('comes from the top pool with or without the token price call', async () => {
    usePlan('', '')
    mockFetch(publicRoutes())

    const [withPrices] = await getTokenSnapshots([BONK], { detail: false })
    const [scanOnly] = await getTokenSnapshots([BONK], { detail: false, prices: false })

    expect(withPrices.change.h24).toBe(-3.432)
    expect(scanOnly.change.h24).toBe(-3.432)
    expect(withPrices.sources['change.h24'].endpoint).toMatch(/tokens\/multi/)
  })

  it('falls back to the token price call when the pool has none', async () => {
    usePlan('', '')
    mockFetch(publicRoutes())

    const [usdc] = await getTokenSnapshots([USDC], { detail: false })

    expect(usdc.change.h24).not.toBeNull()
    expect(usdc.sources['change.h24'].endpoint).toMatch(/token_price/)
  })
})

describe('quick mode', () => {
  const isBatchCall = (url) => /\/tokens\/multi\/|\/token_price\/|\/coins\/markets\?/.test(url)
  const apiCalls = (calls) => calls.filter((call) => !call.url.includes('coin-images'))

  it('makes only the batched calls and leaves per-token fields null', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    const [bonk, sol, usdc] = await getTokenSnapshots([BONK, SOL, USDC], { detail: false })

    expect(apiCalls(calls).every((call) => isBatchCall(call.url))).toBe(true)
    expect(apiCalls(calls)).toHaveLength(3)

    expect(bonk.priceUsd).toBeCloseTo(0.000001959, 9)
    expect(bonk.change).toEqual({ m5: 0.072, h1: -1.505, h6: -2.272, h24: -3.432 })
    expect(bonk.txns.h24.sells).toBe(1200)
    expect(bonk.liquidityUsd).toBeCloseTo(2 * 1306188, 0)
    expect(bonk.topPoolAddress).toBe(BONK_POOL)
    expect(bonk.name).toBe('Bonk')

    const perToken = [
      'gtScore',
      'holders',
      'hasMintAuthority',
      'hasFreezeAuthority',
      'sellPressure',
      'holdersChange7d',
      'news',
      'palette',
      'description',
      'categories'
    ]

    for (const field of perToken) expect(bonk.sources[field]).toBeUndefined()

    expect(bonk.gtScore).toBeNull()
    expect(bonk.holders).toEqual({ count: null, top10Percent: null })
    expect(bonk.hasMintAuthority).toBeNull()
    expect(bonk.sellPressure).toBeNull()
    expect(bonk.holdersChange7d).toBeNull()
    expect(bonk.news).toEqual([])
    expect(bonk.description).toBeNull()
    expect(bonk.categories).toBeNull()

    expect(sol.change.h24).toBeCloseTo(-5.9159, 3)
    expect(sol.change.h1).toBeNull()
    expect(sol.sources['change.h1']).toBeUndefined()
    expect(usdc.isStablecoin).toBe(true)
  })

  it('agrees with full mode about a token that is not listed', async () => {
    usePlan('', '')
    mockFetch(publicRoutes())

    const [quick] = await getTokenSnapshots([DEAD], { detail: false })
    const [full] = await getTokenSnapshots([DEAD])

    expect(quick.listed).toBe(false)
    expect(full.listed).toBe(false)
    expect(quick.liquidityUsd).toBeNull()
    expect(quick.sources).toEqual({})
  })

  it('keeps all nulls when the batch fails and asks again next time', async () => {
    usePlan('', '')
    let failing = true

    const { calls } = mockFetch([
      {
        url: '/tokens/multi/',
        respond: () => failing
          ? { status: 500 }
          : { status: 200, body: fixture('tokens-multi.json') }
      },
      { url: '/token_price/', respond: () => ({ status: 500 }) }
    ])

    const [first] = await getTokenSnapshots([BONK], { detail: false })

    expect(first.listed).toBeNull()
    expect(first.liquidityUsd).toBeNull()
    expect(first.sources).toEqual({})

    failing = false
    const [second] = await getTokenSnapshots([BONK], { detail: false })
    const multiCalls = calls.filter((call) => call.url.includes('/tokens/multi/'))

    expect(second.topPoolAddress).toBe(BONK_POOL)
    expect(multiCalls).toHaveLength(5)
  })

  it('shares the batched answers with full mode, in both directions', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())
    const batchCalls = () => apiCalls(calls).filter((call) => isBatchCall(call.url))

    // The coin price call has no route here, so it fails once and is not tried again soon.
    await getTokenSnapshots([BONK, SOL, USDC, DEAD], { detail: false })
    expect(batchCalls()).toHaveLength(3)

    const [bonk] = await getTokenSnapshots([BONK, SOL])
    expect(batchCalls()).toHaveLength(3)
    expect(bonk.gtScore).not.toBeNull()

    await getTokenSnapshots([USDC, BONK], { detail: false })
    expect(batchCalls()).toHaveLength(3)
  })

  it('shares a batch that is still in flight', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    await Promise.all([
      getTokenSnapshots([BONK, SOL], { detail: false }),
      getTokenSnapshots([BONK])
    ])

    expect(calls.filter((call) => call.url.includes('/tokens/multi/'))).toHaveLength(1)
  })

  it('reuses prices looked up for the wallet', async () => {
    usePlan('', '')
    const { calls } = mockFetch(publicRoutes())

    const prices = await getTokenPrices([BONK, SOL, DEAD])
    await getTokenSnapshots([BONK, SOL], { detail: false })

    expect([...prices.keys()]).toEqual([BONK, SOL])
    expect(calls.filter((call) => call.url.includes('/token_price/'))).toHaveLength(1)
  })

  it('uses a known palette and never waits for a logo', async () => {
    usePlan('', '')
    const logo = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 240, g: 140, b: 0 } }
    }).png().toBuffer()

    let logoCalls = 0

    mockFetch([
      ...publicRoutes(),
      {
        url: 'coin-images',
        respond: () => {
          logoCalls += 1

          return new Response(logo)
        }
      }
    ])

    const [first] = await getTokenSnapshots([BONK], { detail: false })
    expect(first.palette).toBeNull()

    await paletteOf(first.imageUrl)
    const [second] = await getTokenSnapshots([BONK], { detail: false })

    expect(second.palette[0]).toBe('#f08c00')
    expect(second.logoPixels.colours[0]).toBe('#f08c00')
    expect(second.sources.palette.endpoint)
      .toBe('/onchain/networks/solana/tokens/multi/{addresses}')

    expect(logoCalls).toBe(1)
  })
})

describe('full mode with a time limit', () => {
  it('returns what answered in time and caches the rest for the next call', async () => {
    usePlan('', '')
    const slowInfo = {
      url: '/info',
      respond: async (url) => {
        await new Promise((resolve) => setTimeout(resolve, 300))

        return { status: 200, body: infoFor(url) }
      }
    }

    const { calls } = mockFetch([slowInfo, ...publicRoutes()])

    const started = performance.now()
    const [bonk] = await getTokenSnapshots([BONK], { timeoutMs: 50 })

    expect(performance.now() - started).toBeLessThan(250)
    expect(bonk.priceUsd).not.toBeNull()
    expect(bonk.sellPressure).not.toBeNull()
    expect(bonk.gtScore).toBeNull()
    expect(bonk.sources.gtScore).toBeUndefined()

    await new Promise((resolve) => setTimeout(resolve, 400))
    const [later] = await getTokenSnapshots([BONK], { timeoutMs: 50 })

    expect(later.gtScore).toBeCloseTo(57.03, 1)
    expect(calls.filter((call) => call.url.includes('/info'))).toHaveLength(1)
  })

  it('still gives the logo colours when the other calls run out of time', async () => {
    usePlan('', '')
    const logo = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 240, g: 140, b: 0 } }
    }).png().toBuffer()

    const slowInfo = {
      url: '/info',
      respond: async (url) => {
        await new Promise((resolve) => setTimeout(resolve, 300))

        return { status: 200, body: infoFor(url) }
      }
    }

    const logoRoute = { url: 'coin-images', respond: () => new Response(logo) }

    mockFetch([slowInfo, logoRoute, ...publicRoutes()])

    const [bonk] = await getTokenSnapshots([BONK], { timeoutMs: 50 })

    expect(bonk.gtScore).toBeNull()
    expect(bonk.palette[0]).toBe('#f08c00')
  })
})

// Recorded 2026-12-08: tokens/multi named KAS / SOL for wrapped SOL, a pool 15 hours old where
// SOL is only the quote side. SOL's numbers come from its real market, SOL / USDC.
describe('a young pool where the token is only the quote side', () => {
  const KAS_POOL = 'CXLbHMCgPz3UAe9WV64N1yGxQpxpFeZjQMVaqS14XBph'
  const SOL_USDC = 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE'
  const young = fixture('token-pools-sol-young.json')
  const kas = young.data.find((pool) => pool.attributes.address === KAS_POOL)

  const multiNamingKas = () => {
    const multi = fixture('tokens-multi.json')
    const isSol = (token) => token.attributes.address === SOL
    const sol = multi.data.find(isSol)
    const named = { ...sol.relationships, top_pools: { data: [{ id: kas.id }] } }

    return { data: [{ ...sol, relationships: named }], included: [kas] }
  }

  const routes = () => [
    { url: '/tokens/multi/', respond: ok(multiNamingKas()) },
    { url: `/tokens/${ SOL }/pools`, respond: ok(young) },
    { url: '/simple/networks/solana/token_price/', respond: ok(fixture('simple-token-price.json')) }
  ]

  beforeEach(() => vi.setSystemTime(Date.parse('2026-12-08T13:30:00Z')))

  it('is not taken from tokens/multi, so the quick snapshot shows no pool numbers', async () => {
    usePlan('', '')
    mockFetch(routes())

    const [sol] = await getTokenSnapshots([SOL], { detail: false })

    expect(sol.topPoolAddress).toBeNull()
    expect(sol.txns.h24).toBeNull()
  })

  it('gives way to SOL / USDC from the pool list in the full snapshot', async () => {
    usePlan('', '')
    mockFetch(routes())

    const [sol] = await getTokenSnapshots([SOL], { ranks: new Map([[SOL, 8]]) })

    expect(sol.topPoolAddress).toBe(SOL_USDC)
    expect(sol.poolCreatedAt).toBe(Date.parse('2026-05-01T00:00:06Z'))
  })
})
