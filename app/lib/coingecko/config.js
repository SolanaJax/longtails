import { NETWORK } from '@/app/lib/pet/contract'

const PLANS = {
  pro: {
    baseUrl: 'https://pro-api.coingecko.com/api/v3',
    keyHeader: 'x-cg-pro-api-key',
    onchainPrefix: '/onchain'
  },
  demo: {
    baseUrl: 'https://api.coingecko.com/api/v3',
    keyHeader: 'x-cg-demo-api-key',
    onchainPrefix: '/onchain'
  },
  public: {
    baseUrl: 'https://api.geckoterminal.com/api/v2',
    keyHeader: null,
    onchainPrefix: ''
  }
}

// Spacing between calls, batch sizes and cache times per plan. The keyless GeckoTerminal API
// is rate limited per IP and shared with everything else on that IP, so it gets the longest
// gaps and back-off. Demo allows 100 calls a minute, Analyst 500: on Analyst calls go out 40 ms
// apart, at most 450 a minute (perMinute), so a first visit's 200 or so calls take seconds
// instead of a 130 ms gap each. A token's pool list and its daily volumes for the last month
// barely change, so they are kept for long.
export const LIMITS = {
  pro: {
    gapMs: 40,
    perMinute: 450,
    backoffMs: 1_000,
    tokensPerCall: 50,
    pricesPerCall: 100,
    tradesTokens: Infinity,
    ttl: {
      market: 30_000,
      info: 600_000,
      trades: 60_000,
      ohlcv: 60_000,
      chart: 60_000,
      holders: 3_600_000,
      news: 900_000,
      wallet: 30_000,
      pools: 600_000,
      usual: 21_600_000,
      mood: 900_000
    }
  },
  demo: {
    gapMs: 650,
    backoffMs: 2_000,
    tokensPerCall: 30,
    pricesPerCall: 30,
    tradesTokens: Infinity,
    ttl: {
      market: 45_000,
      info: 600_000,
      trades: 180_000,
      ohlcv: 120_000,
      chart: 120_000,
      holders: 3_600_000,
      news: 900_000,
      wallet: 30_000,
      pools: 600_000,
      usual: 21_600_000,
      mood: 900_000
    }
  },
  public: {
    gapMs: 2_200,
    backoffMs: 4_000,
    tokensPerCall: 30,
    pricesPerCall: 30,
    tradesTokens: 8,
    ttl: {
      market: 60_000,
      info: 600_000,
      trades: 600_000,
      ohlcv: 300_000,
      chart: 300_000,
      holders: 3_600_000,
      news: 900_000,
      wallet: 60_000,
      pools: 1_800_000,
      usual: 21_600_000,
      mood: 900_000
    }
  }
}

const NETWORK_PATH = `/onchain/networks/${ NETWORK }`

// Coingecko paths. These are also what the UI shows as the source of each value.
export const ENDPOINTS = {
  tokensMulti: `${ NETWORK_PATH }/tokens/multi/{addresses}`,
  tokenPrices: `/onchain/simple/networks/${ NETWORK }/token_price/{addresses}`,
  tokenInfo: `${ NETWORK_PATH }/tokens/{address}/info`,
  tokenPools: `${ NETWORK_PATH }/tokens/{address}/pools`,
  poolTrades: `${ NETWORK_PATH }/pools/{pool}/trades`,
  tokenTrades: `${ NETWORK_PATH }/tokens/{address}/trades`,
  poolOhlcv: `${ NETWORK_PATH }/pools/{pool}/ohlcv/{timeframe}`,
  walletBalances: '/onchain/wallets/{address}/balances',
  walletTransfers: `${ NETWORK_PATH }/wallets/{address}/transfers`,
  holdersChart: `${ NETWORK_PATH }/tokens/{address}/holders_chart`,
  topHolders: `${ NETWORK_PATH }/tokens/{address}/top_holders`,
  news: '/news',
  coinMarkets: '/coins/markets',
  coinChart: '/coins/{id}/market_chart',
  global: '/global',
  fearGreedChart: '/global/fear_and_greed_chart',
  walletPnl: '/onchain/wallets/{address}/pnl',
  liquidityEvents: `${ NETWORK_PATH }/pools/{pool}/liquidity_events`,
  rwaIssuers: '/rwas/issuers/list',
  rwaIssuer: '/rwas/issuers/{id}',
  rwaList: '/rwas/list',
  rwaAsset: '/rwas/{id}',
  megafilter: '/coins/megafilter',
  coin: '/coins/{id}'
}

// Coingecko's own coin API answers this one call without a key, with its own limit apart
// from GeckoTerminal's.
const KEYLESS_COIN_API = 'https://api.coingecko.com/api/v3'

const isKeylessCoinCall = (template, plan) => {
  return plan === 'public' && template === ENDPOINTS.coinMarkets
}

// Page sizes. A trades list this long may not reach back over the whole window asked for.
export const TRADES_PER_PAGE = 300
export const BALANCES_PER_PAGE = 100
export const TOP_HOLDERS = 10

export const ANALYST_ONLY = new Set([
  ENDPOINTS.tokenTrades,
  ENDPOINTS.walletBalances,
  ENDPOINTS.walletTransfers,
  ENDPOINTS.holdersChart,
  ENDPOINTS.topHolders,
  ENDPOINTS.news,
  ENDPOINTS.fearGreedChart,
  ENDPOINTS.walletPnl,
  ENDPOINTS.liquidityEvents,
  ENDPOINTS.megafilter
])

export const readKey = () => (process.env.COINGECKO_API_KEY ?? '').trim()

// No key means the keyless GeckoTerminal API, whatever the plan says. A key with any plan
// other than 'demo' is treated as a paid key.
export const planOf = () => {
  if (!readKey()) return 'public'

  const plan = (process.env.COINGECKO_API_PLAN ?? '').trim().toLowerCase()

  return plan === 'demo'
    ? 'demo'
    : 'pro'
}

export const limitsOf = (plan = planOf()) => LIMITS[plan]

export const isOnchain = (template) => template.startsWith('/onchain')

const fillPath = (template, params) => {
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    return encodeURIComponent(params[name] ?? '').replaceAll('%2C', ',')
  })
}

const hasValue = ([, value]) => value !== undefined && value !== null

// Returns null when the plan cannot call this path at all.
export const requestOf = (template, params = {}, query = {}, plan = planOf()) => {
  const settings = PLANS[plan]
  const keylessCoin = isKeylessCoinCall(template, plan)
  const keyless = plan === 'public'
  if (keyless && !isOnchain(template) && !keylessCoin) return null
  if (plan !== 'pro' && ANALYST_ONLY.has(template)) return null

  const path = isOnchain(template)
    ? settings.onchainPrefix + template.slice('/onchain'.length)
    : template

  const search = new URLSearchParams(Object.entries(query).filter(hasValue))
  const baseUrl = keylessCoin
    ? KEYLESS_COIN_API
    : settings.baseUrl

  const url = `${ baseUrl }${ fillPath(path, params) }`
  const fullUrl = search.size > 0
    ? `${ url }?${ search }`
    : url

  const headers = { accept: 'application/json' }
  if (settings.keyHeader) headers[settings.keyHeader] = readKey()

  return { url: fullUrl, headers }
}
