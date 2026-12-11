import { cachedLogoPixelsOf, cachedPaletteOf, paletteOf } from '@/app/lib/palette'
import { isPlanError, orNull, tokenCacheOf } from '@/app/lib/coingecko/client'
import { ENDPOINTS, limitsOf } from '@/app/lib/coingecko/config'
import { nullAfter, withinMs } from '@/app/lib/coingecko/deadline'
import { DAY } from '@/app/lib/format'
import {
  fetchCoinChart,
  fetchHoldersChart,
  fetchLiquidityEvents,
  fetchNews,
  fetchPoolOhlcv,
  fetchPoolTrades,
  fetchTokenInfo,
  fetchTokenPools,
  fetchTokenPrices,
  fetchTokenTrades,
  fetchTokensMulti,
  fetchTopHolders
} from '@/app/lib/coingecko/endpoints'
import {
  candlesOf,
  coinPricePointsOf,
  changesFromCandles,
  holdersChangeOf,
  SELL_WINDOW_MS,
  infoFieldsOf,
  marketFromMulti,
  msOf,
  newsAbout,
  newsOf,
  parseLiquidityEvents,
  plainNameOf,
  poolFieldsFor,
  poolsOf,
  pricesFromSimple,
  sellPressureOf,
  top10FromTopHolders,
  usualVolumeFromCandles,
  usualVolumeFromChart
} from '@/app/lib/coingecko/parse'
import { PRIORITY } from '@/app/lib/coingecko/queue'
import { rwaOf } from '@/app/lib/coingecko/rwa'
import {
  SOL_ITSELF,
  isSolItself,
  loadCoinPrices,
  marketCoinIdOf,
  shownAssetOf
} from '@/app/lib/coingecko/coins'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { loadMintAuthorities } from '@/app/lib/holdings/mint'
import { SELLERS_MIN_WINDOW_MINUTES } from '@/app/lib/pet/engine/thresholds'

const NEWS_MAX_AGE_MS = 7 * 24 * 3_600_000

const emptySnapshot = (address, now) => ({
  address,
  name: null,
  symbol: null,
  imageUrl: null,
  palette: null,
  logoPixels: null,
  coinId: null,
  asset: null,
  rwa: null,
  description: null,
  categories: null,
  priceUsd: null,
  change: { m5: null, h1: null, h6: null, h24: null },
  volumeUsd: { h1: null, h24: null },
  txns: { h1: null, h24: null },
  liquidityUsd: null,
  liquidityPools: null,
  marketCapUsd: null,
  fdvUsd: null,
  topPoolAddress: null,
  poolCreatedAt: null,
  launchedAt: null,
  usualVolume: null,
  dailyPrices: null,
  gtScore: null,
  holders: { count: null, top10Percent: null },
  hasMintAuthority: null,
  hasFreezeAuthority: null,
  isStablecoin: false,
  sellPressure: null,
  holdersChange7d: null,
  liquidityEvents: null,
  news: [],
  sources: {},
  answered: [],
  listed: null,
  fetchedAt: now
})

const sourceOf = (response) => ({ endpoint: response.endpoint, fetchedAt: response.fetchedAt })

const isEmpty = (value) => value === null || value === undefined

// First non-null value wins, so callers fill fields in order of preference. A nested path
// like 'change.h1' also records its source under 'change' when that is still free.
const fill = (snapshot, path, value, source) => {
  if (isEmpty(value)) return

  const [field, child] = path.split('.')

  if (child) {
    if (!isEmpty(snapshot[field][child])) return

    snapshot[field][child] = value
  } else {
    if (!isEmpty(snapshot[field])) return

    snapshot[field] = value
  }

  snapshot.sources[path] = source
  snapshot.sources[field] ??= source
}

const fillAll = (snapshot, values, source) => {
  for (const [path, value] of Object.entries(values)) fill(snapshot, path, value, source)
}

// Which endpoints answered for this token, also when they had nothing to say. A later merge
// uses it to tell "the value went away" from "we did not ask this time".
const markAnswered = (snapshot, endpoint) => {
  if (!snapshot.answered.includes(endpoint)) snapshot.answered.push(endpoint)
}

const NOT_LISTED = { token: null, pool: null, listed: false }

// Every address of a batch that answered gets an entry. One tokens/multi left out is not
// listed: Coingecko does not know it (pool shares, lending receipts, brand-new tokens, or not
// a token at all), which says nothing about its market. A failed batch gives no entries, so
// its tokens stay unknown.
const loadMarketBatch = async (batch) => {
  const response = await fetchTokensMulti(batch)
  const found = marketFromMulti(response.body)
  const source = sourceOf(response)

  const entryOf = (address) => {
    const market = found.get(address)

    return market
      ? { ...market, listed: true, source }
      : { ...NOT_LISTED, source }
  }

  return new Map(batch.map((address) => [address, entryOf(address)]))
}

// An address the price call does not know is answered with null.
const loadPriceBatch = async (batch) => {
  const response = await fetchTokenPrices(batch)
  const found = pricesFromSimple(response.body)
  const source = sourceOf(response)

  return new Map([...found].map(([address, entry]) => [address, { ...entry, source }]))
}

// Both batched calls are cached per token, so quick and full calls, and the price lookup in
// getHoldings, reuse each other's answers whatever mix of addresses they ask for.
const loadMarket = (addresses) => {
  const limits = limitsOf()

  return tokenCacheOf('market').getMany(addresses, {
    batchSize: limits.tokensPerCall,
    ttlMs: limits.ttl.market,
    loadBatch: loadMarketBatch
  })
}

const loadPrices = (addresses) => {
  const limits = limitsOf()

  return tokenCacheOf('prices').getMany(addresses, {
    batchSize: limits.pricesPerCall,
    ttlMs: limits.ttl.market,
    loadBatch: loadPriceBatch
  })
}

// Batched price lookup for many mints at once: Map of address to { priceUsd, ... }.
export const getTokenPrices = async (addresses) => {
  const unique = [...new Set(addresses.filter(Boolean))]
  if (unique.length === 0) return new Map()

  const prices = await loadPrices(unique)

  return new Map([...prices].filter(([, entry]) => entry))
}

// The token-level total is the token's own side of its pools, doubled (bothSidesOf). Its
// source says so, for 'Show the data'.
const fillTotalLiquidity = (snapshot, liquidityUsd, source) => {
  fill(snapshot, 'liquidityUsd', liquidityUsd, { ...source, bothSides: true })
}

const applyPrices = (snapshot, prices) => {
  if (!prices) return

  markAnswered(snapshot, ENDPOINTS.tokenPrices)
  fillAll(snapshot, {
    priceUsd: prices.priceUsd,
    'volumeUsd.h24': prices.volume24hUsd,
    marketCapUsd: prices.marketCapUsd
  }, prices.source)

  fillTotalLiquidity(snapshot, prices.liquidityUsd, prices.source)
}

const applyToken = (snapshot, market) => {
  if (!market) return

  markAnswered(snapshot, ENDPOINTS.tokensMulti)
  snapshot.listed = market.listed
  if (!market.token) return

  const { token, source } = market

  fillAll(snapshot, {
    name: token.name,
    symbol: token.symbol,
    imageUrl: token.imageUrl,
    coinId: token.coinId,
    priceUsd: token.priceUsd,
    'volumeUsd.h24': token.volume24hUsd,
    marketCapUsd: token.marketCapUsd,
    fdvUsd: token.fdvUsd
  }, source)

  fillTotalLiquidity(snapshot, token.liquidityUsd, source)
}

// tokens/multi knows this token and it names no pool. The engine reads a null pool with a
// recorded source as "known to have no pool", which is how dead tokens become ghosts.
const markNoPool = (snapshot, source) => {
  fill(snapshot, 'liquidityUsd', 0, source)
  snapshot.sources.topPoolAddress = source
}

// The main pool fills what the token-level numbers left, such as the short-term changes and
// the trade counts, and liquidity for launchpad tokens.
const fillPool = (snapshot, fields, source) => {
  fillAll(snapshot, {
    'change.m5': fields.change.m5,
    'change.h1': fields.change.h1,
    'change.h6': fields.change.h6,
    'change.h24': fields.change.h24,
    'volumeUsd.h1': fields.volumeUsd.h1,
    'volumeUsd.h24': fields.volumeUsd.h24,
    'txns.h1': fields.txns.h1,
    'txns.h24': fields.txns.h24,
    topPoolAddress: fields.topPoolAddress,
    poolCreatedAt: fields.poolCreatedAt,
    liquidityUsd: fields.reserveUsd
  }, source)
}

const applyPool = (snapshot, market) => {
  if (!market?.listed) return

  const fields = poolFieldsFor(market.pool, snapshot.address)
  const namesAPool = Boolean(market.token?.topPoolId)

  if (!fields && !namesAPool) markNoPool(snapshot, market.source)
  if (fields) fillPool(snapshot, fields, market.source)
}

// tokens/multi names one top pool, and that can be a fake one, or a young one where the token
// is only the quote side, as on wrapped SOL. Then the token's main market from its pool list
// (mainPoolOf: settled pools first, the base side first, then the deepest) is its pool. The
// list also tells when the token's oldest pool was made. `fromList` is false when tokens/multi
// already named a sane pool, so quick and full answers always agree on the pool.
const poolPickOf = (response, market, address) => {
  const listed = poolsOf(response?.body, address, market?.token ?? null)
  const named = market?.pool ?? null
  const dates = [listed.oldestAt, named?.createdAt ?? null].filter((time) => time !== null)

  return {
    pool: named ?? listed.main,
    fromList: !named && Boolean(listed.main),
    oldestAt: response && dates.length > 0
      ? Math.min(...dates)
      : null,
    liquidity: listed.liquidity,
    response
  }
}

const applyPoolPick = (snapshot, pick) => {
  if (!pick.response) return

  markAnswered(snapshot, pick.response.endpoint)
  if (!pick.fromList) return

  fillPool(snapshot, poolFieldsFor(pick.pool, snapshot.address), sourceOf(pick.response))
}

// Liquidity is the money in the listed pools we believe. The token-level total counts the fake
// pools too: wrapped SOL's said $16.1B on 2026-12-09, mostly MONERO / SOL pools of $1B to $1.9B,
// while its real pools held about $50M. When every listed pool looks odd the liquidity is not
// known. A token the market call found no pool for keeps its 0 unless the list finds a real one.
const applyPoolLiquidity = (snapshot, pick) => {
  const { liquidity } = pick
  if (!pick.response || !liquidity) return
  if (liquidity.usd === null && snapshot.liquidityUsd === 0) return

  snapshot.liquidityUsd = liquidity.usd
  snapshot.liquidityPools = { counted: liquidity.counted, leftOut: liquidity.leftOut }
  snapshot.sources.liquidityUsd = sourceOf(pick.response)
}

// A token only counts as new when everything agrees: its oldest pool, and for a listed coin
// also the coin's own data, are both young. One young pool proves nothing: wrapped SOL's top
// pool was a day old. With no coin data to check, it is never called new.
const launchedAtOf = (pick, coin, coinId) => {
  if (pick.oldestAt === null) return null
  if (!coinId) return pick.oldestAt

  const coinSeenAt = coin?.firstSeenAt ?? null

  return coinSeenAt === null
    ? null
    : Math.min(pick.oldestAt, coinSeenAt)
}

const applyLaunch = (snapshot, pick, coin) => {
  if (!pick.response) return

  const coinId = marketCoinIdOf(snapshot.address, snapshot.coinId)
  const launchedAt = launchedAtOf(pick, coin, coinId)

  fill(snapshot, 'launchedAt', launchedAt, sourceOf(pick.response))
}

const applyInfo = (snapshot, response) => {
  if (response) markAnswered(snapshot, response.endpoint)

  const info = infoFieldsOf(response?.body)
  if (!info) return

  fillAll(snapshot, {
    name: info.name,
    symbol: info.symbol,
    imageUrl: info.imageUrl,
    coinId: info.coinId,
    gtScore: info.gtScore,
    'holders.count': info.holdersCount,
    'holders.top10Percent': info.top10Percent,
    hasMintAuthority: info.hasMintAuthority,
    hasFreezeAuthority: info.hasFreezeAuthority,
    description: info.description,
    categories: info.categories
  }, sourceOf(response))
}

// A page of 300 token trades covered 18 minutes of BONK and 2 seconds of SOL, so busy
// tokens get a few more pages, until the trades reach back an hour. When even all the pages
// could not cover the shortest time worth judging, the first page is all we ask for.
const TOKEN_TRADE_PAGES = 3
const MIN_WINDOW_MS = SELLERS_MIN_WINDOW_MINUTES * 60_000

const oldestTradeOf = (body) => msOf(body?.data?.at(-1)?.attributes?.block_timestamp)

const reachesBackAnHour = (body, fetchedAt) => {
  const oldest = oldestTradeOf(body)

  return oldest !== null && oldest <= fetchedAt - SELL_WINDOW_MS
}

const tooFastToPage = (first) => {
  const oldest = oldestTradeOf(first.body)
  const covered = oldest === null ? null : first.fetchedAt - oldest

  return covered !== null && covered * TOKEN_TRADE_PAGES < MIN_WINDOW_MS
}

const morePagesOf = async (address, call, first) => {
  if (tooFastToPage(first)) return first

  const data = [...(first.body?.data ?? [])]
  let meta = first.body?.meta ?? {}

  for (let page = 1; page < TOKEN_TRADE_PAGES; page += 1) {
    const done = !meta.next_cursor || reachesBackAnHour({ data }, first.fetchedAt)
    if (done) break

    const next = await orNull(fetchTokenTrades(address, call, meta.next_cursor))
    if (!next) break

    data.push(...(next.body?.data ?? []))
    meta = next.body?.meta ?? {}
  }

  return { ...first, body: { data, meta } }
}

const tokenTradesOf = async (address, call) => {
  const first = await fetchTokenTrades(address, call)

  return morePagesOf(address, call, first)
}

// Analyst plans read trades across all pools. Other plans read the main pool, and the
// keyless plan only for the first few tokens by rank because its rate limit is low.
const loadSellPressure = async ({ address, mainPool, rank, call }) => {
  const tokenTrades = await tokenTradesOf(address, call).catch((error) => {
    return isPlanError(error)
      ? null
      : Promise.reject(error)
  })

  if (tokenTrades) return tokenTrades

  const tooFarDown = rank >= limitsOf().tradesTokens
  const { pool } = await mainPool
  if (!pool || tooFarDown) return null

  return fetchPoolTrades(pool.address, call)
}

const applySellPressure = (snapshot, response) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)

  const value = sellPressureOf(response.body, snapshot.address, response.fetchedAt)
  fill(snapshot, 'sellPressure', value, sourceOf(response))
}

// When the token is the quote side of its top pool, the pool's changes are about the other
// token. Ask for that pool's candles priced in our token instead.
const loadQuoteSideCandles = ({ address, pool, stable, call }) => {
  const needsCandles = poolFieldsFor(pool, address)?.side === 'quote' && !stable
  if (!needsCandles) return null

  const candles = {
    timeframe: 'minute',
    aggregate: 5,
    limit: 80,
    token: address
  }

  return fetchPoolOhlcv(pool.address, candles, call)
}

const applyQuoteSideCandles = (snapshot, response) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)

  const changes = changesFromCandles(
    candlesOf(response.body),
    snapshot.priceUsd,
    response.fetchedAt
  )

  fillAll(snapshot, {
    'change.m5': changes.m5,
    'change.h1': changes.h1,
    'change.h6': changes.h6
  }, sourceOf(response))
}

const applyHoldersChart = (snapshot, response) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)
  fill(snapshot, 'holdersChange7d', holdersChangeOf(response.body), sourceOf(response))
}

// A coin's usual day is the median of its daily volume over the last 30 days. Coingecko's coin
// chart covers every market the coin trades on, like the coin's own 24 hour volume. A token
// with no coin, or on a plan without the chart, compares its main pool with that pool's own
// daily candles instead.
const DAY_CANDLES = { timeframe: 'day', aggregate: 1, limit: 31, ttlKind: 'usual' }

const coinUsualOf = async ({ coin, call }) => {
  if (!coin) return null

  const response = await orNull(fetchCoinChart(coin.coinId, call))
  const usual = usualVolumeFromChart(response?.body)
  if (!usual) return null

  return {
    usual: {
      usualUsd: usual.usualUsd,
      todayUsd: coin.volume24hUsd ?? usual.lastUsd,
      days: usual.days,
      basis: 'coin'
    },
    prices: coinPricePointsOf(response.body),
    source: sourceOf(response)
  }
}

// A day candle opens at 00:00 UTC and closes at the end of the day, so its close is the price at
// the next 00:00 (or now, for today's), the way the coin chart's daily prices are timed.
const dayClosesOf = (body, fetchedAt) => {
  const now = Number.isFinite(fetchedAt) ? fetchedAt : Date.now()

  const closeOf = (candle) => ({ t: Math.min(candle.t + DAY, now), close: candle.close })

  return candlesOf(body).map(closeOf)
}

const poolUsualOf = async ({ address, pool, call }) => {
  const todayUsd = pool?.volumeUsd?.h24 ?? null
  if (todayUsd === null) return null

  const query = { ...DAY_CANDLES, token: address }
  const response = await orNull(fetchPoolOhlcv(pool.address, query, call))
  const usual = usualVolumeFromCandles(response?.body, response?.fetchedAt)
  if (!usual) return null

  return {
    usual: { usualUsd: usual.usualUsd, todayUsd, days: usual.days, basis: 'pool' },
    prices: dayClosesOf(response.body, response.fetchedAt),
    source: sourceOf(response)
  }
}

const loadUsualVolume = async (input) => (await coinUsualOf(input)) ?? poolUsualOf(input)

// The daily prices of the last 30 days come with the usual volume, from the same call: the
// lessons ask about a real past day of the player's own coin (school/pastDays.js).
const applyUsualVolume = (snapshot, found) => {
  if (!found) return

  markAnswered(snapshot, found.source.endpoint)
  fill(snapshot, 'usualVolume', found.usual, found.source)
  if (found.prices.length >= 2) fill(snapshot, 'dailyPrices', found.prices, found.source)
}

// What a news title may call the token: its name, its coin id as words ('solana' for wrapped
// SOL, 'bitcoin' for cbBTC), its ticker and the ticker of the coin it wraps.
const newsNamesOf = (snapshot, newsCoinId) => ({
  names: [snapshot.name, newsCoinId?.replaceAll('-', ' ')],
  tickers: [snapshot.symbol, snapshot.asset?.symbol],
  coinIds: [newsCoinId, snapshot.coinId]
})

const applyNews = (snapshot, response, newsCoinId) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)

  const isRecentNews = (item) => response.fetchedAt - item.publishedAt <= NEWS_MAX_AGE_MS
  const recent = newsAbout(newsOf(response.body), newsNamesOf(snapshot, newsCoinId))
    .filter(isRecentNews)

  if (recent.length === 0) return

  snapshot.news = recent
  snapshot.sources.news = sourceOf(response)
}

// Coingecko leaves both authorities null for some tokens, so Solana is asked instead.
// The mint check goes through the Solana RPC, which a wallet's purchase dates keep busy and a
// 429 can hold for 10 s. It starts as soon as token info answers without either authority, next
// to the other calls, and a pet's check-up waits AUTHORITY_WAIT_MS for it at most; the answer
// still lands in the mint cache, so the next pass has it.
const AUTHORITY_WAIT_MS = 1_500

const mintCheckAfter = (address) => (response) => {
  const info = infoFieldsOf(response?.body)
  const unknown = (info?.hasMintAuthority ?? null) === null &&
    (info?.hasFreezeAuthority ?? null) === null

  if (!response || !unknown) return null

  return withinMs(orNull(loadMintAuthorities(address)), AUTHORITY_WAIT_MS)
}

const applyAuthorities = (snapshot, found) => {
  if (!found) return

  markAnswered(snapshot, found.source.endpoint)
  fillAll(snapshot, {
    hasMintAuthority: found.hasMintAuthority,
    hasFreezeAuthority: found.hasFreezeAuthority
  }, found.source)
}

const loadTopHolders = (snapshot, call) => {
  if (snapshot.holders.top10Percent !== null) return null

  return orNull(fetchTopHolders(snapshot.address, call))
}

const applyTopHolders = (snapshot, response) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)

  fill(snapshot, 'holders.top10Percent', top10FromTopHolders(response.body), sourceOf(response))
}

// The liquidity events call only knows these exchanges' pools: any other pool answers 400, so
// it is never asked. Each pool's exchange id comes with tokens/multi and with the pool list,
// without asking for the exchanges themselves.
const LIQUIDITY_EVENT_DEXES = ['pumpswap', 'meteora-damm-v2']

const hasLiquidityEvents = (pool) => LIQUIDITY_EVENT_DEXES.includes(pool?.dexId)

const loadLiquidityEvents = ({ pool, call }) => {
  if (!hasLiquidityEvents(pool)) return null

  return fetchLiquidityEvents(pool.address, call)
}

// A failed call leaves the field empty, and the check-up leaves its row out.
const applyLiquidityEvents = (snapshot, response, pool) => {
  if (!response) return

  markAnswered(snapshot, response.endpoint)

  const events = {
    pool: pool.address,
    poolUsd: pool.reserveUsd,
    events: parseLiquidityEvents(response.body)
  }

  fill(snapshot, 'liquidityEvents', events, sourceOf(response))
}

// The logo's pixel picture is read with its palette, so it is ready whenever the palette is.
const applyPalette = (snapshot, palette) => {
  const source = snapshot.sources.imageUrl

  fill(snapshot, 'palette', palette, source)
  if (palette) fill(snapshot, 'logoPixels', cachedLogoPixelsOf(snapshot.imageUrl), source)
}

// Quick mode never waits for a logo. It uses a palette that is already known and, unless
// `logos` is off, starts the download in the background, so the next call has it.
const applyKnownPalette = (snapshot, logos) => {
  if (!snapshot.imageUrl) return

  const palette = cachedPaletteOf(snapshot.imageUrl)
  if (!palette && logos) paletteOf(snapshot.imageUrl)

  applyPalette(snapshot, palette)
}

// Coingecko's coin numbers go first, so they win over the onchain ones: one pool, or even all
// of a token's pools on Solana, are a small part of where a listed coin trades. A wrapped
// token gets the coin it stands for. The price only comes from here for wrapped tokens and
// stablecoins (see takesCoinPrice).
const applyCoin = (snapshot, coin) => {
  if (!coin) return

  markAnswered(snapshot, ENDPOINTS.coinMarkets)
  fillAll(snapshot, {
    priceUsd: coin.takesPrice ? coin.priceUsd : null,
    'change.h1': coin.change1h,
    'change.h24': coin.change24h,
    'volumeUsd.h24': coin.volume24hUsd,
    marketCapUsd: coin.marketCapUsd
  }, coin.source)
}

// The 24h change comes from the top pool when it has one, the same as the other changes, so
// a quick answer and a full one never show two numbers. The token price call is the fallback.
const applyPriceChange = (snapshot, prices) => {
  if (!prices) return

  fill(snapshot, 'change.h24', prices.change24h, prices.source)
}

const applyBatched = (snapshot, { market, prices, coin }) => {
  applyCoin(snapshot, coin)
  applyPrices(snapshot, prices)
  applyToken(snapshot, market)
  applyPool(snapshot, market)
  applyPriceChange(snapshot, prices)
}

// SOL itself takes its own name and coin (SOL_ITSELF in coins.js).
const asSolItself = (snapshot) => {
  if (!isSolItself(snapshot.address)) return

  snapshot.name = SOL_ITSELF.name
  snapshot.coinId = SOL_ITSELF.coinId
}

// What a tokenized stock, fund or commodity tracks and who issues it (coingecko/rwa.js).
const applyRwa = (snapshot) => {
  const rwa = rwaOf(snapshot.address)
  if (!rwa) return

  const { source, ...facts } = rwa

  snapshot.rwa = facts
  snapshot.sources.rwa = source
}

const finish = (snapshot) => {
  asSolItself(snapshot)
  snapshot.name = plainNameOf(snapshot.name, snapshot.symbol)
  snapshot.isStablecoin = isStablecoin(snapshot.address, snapshot.coinId)
  snapshot.asset = shownAssetOf(snapshot.address, snapshot.coinId)
  applyRwa(snapshot)

  return snapshot
}

const quickSnapshot = (input) => {
  const snapshot = emptySnapshot(input.address, Date.now())

  applyBatched(snapshot, input)
  applyKnownPalette(snapshot, input.logos)

  return finish(snapshot)
}

// A call still running when the deadline passes counts as missing for this snapshot. It
// keeps running and lands in the cache, so the next call gets it.
const within = (promise, deadline) => {
  return deadline
    ? Promise.race([promise, deadline])
    : promise
}

const NO_POOL_LIST = Promise.resolve(null)

const fullSnapshot = async ({ address, rank, market, prices, coin, deadline, signal }) => {
  const snapshot = emptySnapshot(address, Date.now())

  applyBatched(snapshot, { market, prices, coin })
  snapshot.asset = shownAssetOf(address, snapshot.coinId)

  const stable = isStablecoin(address, snapshot.coinId)
  const call = { priority: PRIORITY.detail, signal }

  // Wrapped SOL's coin id is 'wrapped-solana', whose newest news was months old. SOL's own
  // news is under 'solana', and cbBTC's under 'bitcoin'.
  const newsCoinId = marketCoinIdOf(address, snapshot.coinId)

  // The pool list and the usual day are for the tokens that get their trades read too, which
  // on the keyless plan are only the first few.
  const nearTop = rank < limitsOf().tradesTokens

  // A failed call and a call still running at the deadline both count as no answer.
  const settle = (promise) => within(orNull(promise), deadline)

  // The logo download starts with the other calls, not after them. The second paletteOf below
  // joins it, or starts one for a logo only token info knew.
  paletteOf(snapshot.imageUrl)

  // Further down, the list is asked for only when tokens/multi named a pool that was not taken
  // (a fake one, or a young one where the token is only the quote side): one more call, only
  // where the first pick looks wrong.
  const namedNoPool = Boolean(market?.token?.topPoolId) && !market?.pool
  const poolList = nearTop || namedNoPool
    ? settle(fetchTokenPools(address, call))
    : NO_POOL_LIST

  const mainPool = poolList.then((response) => poolPickOf(response, market, address))

  const usualVolumeOf = ({ pool }) => {
    return nearTop
      ? settle(loadUsualVolume({ address, pool, coin, call }))
      : null
  }

  const infoCall = settle(fetchTokenInfo(address, call))
  const mintCheck = infoCall.then(mintCheckAfter(address))

  const [
    info,
    trades,
    pick,
    candles,
    usual,
    liquidityEvents,
    holdersChart,
    news
  ] = await Promise.all([
    infoCall,
    settle(loadSellPressure({ address, mainPool, rank, call })),
    mainPool,
    mainPool.then(({ pool }) => settle(loadQuoteSideCandles({ address, pool, stable, call }))),
    mainPool.then(usualVolumeOf),
    mainPool.then(({ pool }) => settle(loadLiquidityEvents({ pool, call }))),
    settle(fetchHoldersChart(address, call)),
    newsCoinId
      ? settle(fetchNews(newsCoinId, call))
      : null
  ])

  applyInfo(snapshot, info)
  applyPoolPick(snapshot, pick)
  applyLaunch(snapshot, pick, coin)
  applyPoolLiquidity(snapshot, pick)
  applySellPressure(snapshot, trades)
  applyQuoteSideCandles(snapshot, candles)
  applyUsualVolume(snapshot, usual)
  applyLiquidityEvents(snapshot, liquidityEvents, pick.pool)
  applyHoldersChart(snapshot, holdersChart)
  applyNews(snapshot, news, newsCoinId)

  const [topHolders, authorities, palette] = await Promise.all([
    settle(loadTopHolders(snapshot, call)),
    settle(mintCheck),
    settle(paletteOf(snapshot.imageUrl))
  ])

  // A deadline that has passed wins every race, even against a palette worked out long ago.
  const knownPalette = palette ?? cachedPaletteOf(snapshot.imageUrl)

  applyTopHolders(snapshot, topHolders)
  applyAuthorities(snapshot, authorities)
  applyPalette(snapshot, knownPalette)

  return finish(snapshot)
}

const safeSnapshot = async (build, input) => {
  try {
    return await build(input)
  } catch {
    return emptySnapshot(input.address, Date.now())
  }
}

const deadlineAfter = (timeoutMs) => {
  return timeoutMs
    ? nullAfter(timeoutMs)
    : null
}

const noPrices = async () => new Map()

/**
 * Live Coingecko data for each mint, in the order given, one snapshot per unique address.
 * Never throws for a single token: anything missing is null. `answered` lists the endpoints
 * that answered for the token.
 *
 * `detail: false` is quick mode: only the batched calls (tokens/multi with top pools and
 * the token price call), no per-token calls. `prices: false` also skips the token price call,
 * which is enough to value a holding and to spot ghosts. `logos: false` never starts a logo
 * download, for tokens that may never be shown. `timeoutMs` caps how long full mode
 * waits for per-token calls; what has not answered by then stays null. When `signal` aborts,
 * per-token calls that have not started are dropped.
 * Pass addresses most valuable first: per-token calls go out in that order. On plans that
 * read trades for a few tokens only, `ranks` (address => rank in the wallet) picks them.
 * @param {string[]} addresses
 * @param {Object} [options]
 * @param {boolean} [options.detail]
 * @param {boolean} [options.prices]
 * @param {boolean} [options.logos]
 * @param {number|null} [options.timeoutMs]
 * @param {AbortSignal|null} [options.signal]
 * @param {Map<string, number>|null} [options.ranks]
 * @returns {Promise<import('@/app/lib/pet/contract').TokenSnapshot[]>}
 */
export const getTokenSnapshots = async (addresses, options = {}) => {
  const {
    detail = true,
    prices: withPrices = true,
    logos = true,
    timeoutMs = null,
    signal = null,
    ranks = null
  } = options

  const unique = [...new Set((addresses ?? []).filter(Boolean))]
  if (unique.length === 0) return []

  const [market, prices] = await Promise.all([
    loadMarket(unique),
    withPrices ? loadPrices(unique) : noPrices()
  ])

  // The coin ids come from tokens/multi, so the coin call waits for it.
  const coinIdOf = (address) => market.get(address)?.token?.coinId ?? null
  const coins = await loadCoinPrices(unique.map((address) => {
    return { address, coinId: coinIdOf(address) }
  }))

  const build = detail
    ? fullSnapshot
    : quickSnapshot

  const deadline = detail
    ? deadlineAfter(timeoutMs)
    : null

  return Promise.all(unique.map((address, index) => safeSnapshot(build, {
    address,
    rank: ranks?.get(address) ?? index,
    market: market.get(address),
    prices: prices.get(address),
    coin: coins.get(address),
    deadline,
    signal,
    logos
  })))
}
