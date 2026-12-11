import { cachedCall } from '@/app/lib/coingecko/client'
import {
  BALANCES_PER_PAGE,
  ENDPOINTS,
  TOP_HOLDERS,
  TRADES_PER_PAGE,
  limitsOf
} from '@/app/lib/coingecko/config'
import { PRIORITY } from '@/app/lib/coingecko/queue'

// One function per Coingecko endpoint. Each resolves to { body, endpoint, fetchedAt }
// and throws on failure. Callers decide what a failure means for them. The batched market
// calls go first in the queue. Per-token calls take `call` = { priority, signal } (see
// callApi), and default to the detail priority.

const DETAIL_CALL = { priority: PRIORITY.detail }

const ttlOf = (kind) => limitsOf().ttl[kind]

export const fetchTokensMulti = (addresses) => {
  return cachedCall(ENDPOINTS.tokensMulti, {
    params: { addresses: addresses.join(',') },
    query: { include: 'top_pools' },
    ttlMs: ttlOf('market'),
    priority: PRIORITY.market
  })
}

export const fetchTokenPrices = (addresses) => {
  return cachedCall(ENDPOINTS.tokenPrices, {
    params: { addresses: addresses.join(',') },
    query: {
      include_market_cap: true,
      include_24hr_vol: true,
      include_24hr_price_change: true,
      include_total_reserve_in_usd: true
    },
    ttlMs: ttlOf('market'),
    priority: PRIORITY.market
  })
}

// Price, market cap, volume and the 1 hour and 24 hour change of coins, by Coingecko coin id.
// Cached a minute, so the keyless coin API sees at most one call a minute for the same list.
const COIN_MARKETS_TTL_MS = 60_000

export const fetchCoinMarkets = (ids) => {
  return cachedCall(ENDPOINTS.coinMarkets, {
    query: {
      vs_currency: 'usd',
      ids: ids.join(','),
      price_change_percentage: '1h',
      per_page: ids.length
    },
    ttlMs: COIN_MARKETS_TTL_MS,
    priority: PRIORITY.market
  })
}

// A coin's daily volume over the last 30 days, to tell a busy day from a usual one. Not on the
// keyless plan.
export const fetchCoinChart = (coinId, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.coinChart, {
    ...call,
    params: { id: coinId },
    query: { vs_currency: 'usd', days: 30, interval: 'daily' },
    ttlMs: ttlOf('usual')
  })
}

// A coin's own price over `days`, across every market it trades on. Coingecko answers 5 minute
// prices for 1 day, hourly ones up to 90 days, and daily ones with `interval: 'daily'`. Only
// for a chart someone opened whose pool is too young. Not on the keyless plan.
export const fetchCoinPriceChart = (coinId, { days, interval }, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.coinChart, {
    ...call,
    params: { id: coinId },
    query: { vs_currency: 'usd', days, interval },
    ttlMs: ttlOf('chart')
  })
}

export const fetchTokenInfo = (address, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.tokenInfo, {
    ...call,
    params: { address },
    ttlMs: ttlOf('info')
  })
}

// Up to 20 of the token's pools, busiest and biggest first, each with its creation date. The
// tokens on both sides come along, to tell which ones CoinGecko lists.
export const fetchTokenPools = (address, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.tokenPools, {
    ...call,
    params: { address },
    query: { sort: 'h24_volume_usd_liquidity_desc', include: 'base_token,quote_token' },
    ttlMs: ttlOf('pools')
  })
}

// Without a paid plan this returns the last TRADES_PER_PAGE trades of the past 24 hours.
export const fetchPoolTrades = (pool, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.poolTrades, {
    ...call,
    params: { pool },
    ttlMs: ttlOf('trades')
  })
}

// Analyst: trades of the token across all its pools, newest first. `cursor` is the
// `meta.next_cursor` of the page before, for older trades.
export const fetchTokenTrades = (address, call = DETAIL_CALL, cursor = null) => {
  return cachedCall(ENDPOINTS.tokenTrades, {
    ...call,
    params: { address },
    query: { trading_period: '1d', per_page: TRADES_PER_PAGE, cursor },
    ttlMs: ttlOf('trades')
  })
}

// `token` picks which side of the pool the prices are for: 'base', 'quote' or a mint address.
export const fetchPoolOhlcv = (pool, candles, call = DETAIL_CALL) => {
  const { timeframe, aggregate, limit, token, ttlKind = 'ohlcv' } = candles

  return cachedCall(ENDPOINTS.poolOhlcv, {
    ...call,
    params: { pool, timeframe },
    query: { aggregate, limit, token, currency: 'usd' },
    ttlMs: ttlOf(ttlKind)
  })
}

// Analyst.
export const fetchWalletBalances = (address, { page = 1 } = {}) => {
  return cachedCall(ENDPOINTS.walletBalances, {
    priority: PRIORITY.market,
    params: { address },
    query: { networks: 'solana', per_page: BALANCES_PER_PAGE, page },
    ttlMs: ttlOf('wallet')
  })
}

// Analyst. `from` and `to` must come together and span at most 30 days. Only used for purchase
// dates, which wait behind everything else.
export const fetchWalletTransfers = (address, { token, from, to, direction, cursor }) => {
  return cachedCall(ENDPOINTS.walletTransfers, {
    priority: PRIORITY.background,
    params: { address },
    query: { token, from, to, direction, cursor, per_page: 300 },
    ttlMs: ttlOf('holders')
  })
}

// Tokenized stocks, funds and commodities (coingecko/rwa.js): who issues them, the tokens of one
// issuer, the real assets, and one real asset with its tokens. They change rarely and are asked
// for in the background.
const RWA_TTL_MS = 86_400_000
const RWA_CALL = { priority: PRIORITY.background, ttlMs: RWA_TTL_MS }

export const fetchRwaIssuers = () => cachedCall(ENDPOINTS.rwaIssuers, RWA_CALL)

export const fetchRwaIssuer = (id) => {
  return cachedCall(ENDPOINTS.rwaIssuer, { ...RWA_CALL, params: { id } })
}

export const fetchRwaList = () => cachedCall(ENDPOINTS.rwaList, RWA_CALL)

export const fetchRwaAsset = (id) => {
  return cachedCall(ENDPOINTS.rwaAsset, { ...RWA_CALL, params: { id }, query: { tokens: true } })
}

// Analyst, beta.
// The day's stray (stray/live.js): the busiest small coins on Solana from Coingecko's filter,
// and one coin's own page, which says the chain it was born on and its address there.
const SMALL_COINS_TTL_MS = 3_600_000
const COIN_TTL_MS = 86_400_000

export const fetchSmallCoins = ({ minMarketCapUsd, maxMarketCapUsd, minVolumeUsd }) => {
  return cachedCall(ENDPOINTS.megafilter, {
    query: {
      vs_currency: 'usd',
      asset_platform_id: 'solana',
      market_cap_usd_min: minMarketCapUsd,
      market_cap_usd_max: maxMarketCapUsd,
      volume_usd_min: minVolumeUsd,
      order: 'volume_desc'
    },
    ttlMs: SMALL_COINS_TTL_MS,
    priority: PRIORITY.background
  })
}

export const fetchCoin = (id) => {
  return cachedCall(ENDPOINTS.coin, {
    params: { id },
    query: {
      localization: false,
      tickers: false,
      market_data: false,
      community_data: false,
      developer_data: false,
      sparkline: false
    },
    ttlMs: COIN_TTL_MS,
    priority: PRIORITY.background
  })
}

export const fetchHoldersChart = (address, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.holdersChart, {
    ...call,
    params: { address },
    query: { days: '7' },
    ttlMs: ttlOf('holders')
  })
}

// Analyst, beta.
export const fetchTopHolders = (address, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.topHolders, {
    ...call,
    params: { address },
    query: { holders: TOP_HOLDERS },
    ttlMs: ttlOf('info')
  })
}

// Analyst.
export const fetchNews = (coinId, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.news, {
    ...call,
    query: { coin_id: coinId, type: 'news', per_page: 10 },
    ttlMs: ttlOf('news')
  })
}

// The whole market's numbers. Its `data.fear_and_greed_index` is the mood now: a value from 0
// to 100 and a sentiment from 'extreme_fear' to 'extreme_greed'. Not on the keyless plan.
export const fetchGlobal = () => {
  return cachedCall(ENDPOINTS.global, {
    priority: PRIORITY.market,
    ttlMs: ttlOf('mood')
  })
}

// Analyst. The fear and greed index of past days: one [time, value, sentiment] row per UTC day,
// oldest first, back to 14 Aug 2024. `days` is 1, 7, 14, 30, 90, 180, 365 or 'max'.
export const fetchFearGreedChart = (days, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.fearGreedChart, {
    ...call,
    query: { days },
    ttlMs: ttlOf('usual')
  })
}

// Analyst. What the wallet bought and sold of each token on exchanges: how often, how much and
// at which average prices. A token that only arrived by transfer is not in it.
export const fetchWalletPnl = (address, { page = 1 } = {}, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.walletPnl, {
    ...call,
    params: { address },
    query: { networks: 'solana', sort: 'total_buy_usd_desc', per_page: 300, page },
    ttlMs: ttlOf('info')
  })
}

// Analyst. Liquidity put into and taken out of a pool, newest first, since May 2026. Only for
// PumpSwap and Meteora DAMM v2 pools: any other pool answers 400.
export const fetchLiquidityEvents = (pool, call = DETAIL_CALL) => {
  return cachedCall(ENDPOINTS.liquidityEvents, {
    ...call,
    params: { pool },
    query: { per_page: 50 },
    ttlMs: ttlOf('info')
  })
}
