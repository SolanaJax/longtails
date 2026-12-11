import { TOP_HOLDERS, TRADES_PER_PAGE } from '@/app/lib/coingecko/config'
import { NETWORK } from '@/app/lib/pet/contract'

// Pure functions that turn raw Coingecko responses into plain values. No fetching here.

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
const HOLDERS_SPAN_MS = 7 * DAY_MS
const HOLDERS_MIN_SPAN_MS = 5 * DAY_MS

// Coingecko sometimes recounts a token's holders: wrapped SOL went from 9.62M to 4.34M between
// two points 7 hours apart on 2026-12-01. A big crowd never moves that much that fast, so a
// step like that is a recount, and no change can be read across it.
const HOLDERS_RECOUNT_SHARE = 0.25
const HOLDERS_RECOUNT_MIN = 10_000
const SELL_WINDOW_MINUTES = 60
export const SELL_WINDOW_MS = SELL_WINDOW_MINUTES * MINUTE_MS
const TOP_SELLERS = 3

export const num = (value) => {
  if (value === null || value === undefined || value === '') return null

  const parsed = Number(value)

  return Number.isFinite(parsed)
    ? parsed
    : null
}

export const msOf = (iso) => {
  const parsed = Date.parse(iso)

  return Number.isFinite(parsed)
    ? parsed
    : null
}

const addressOfId = (id) => {
  const prefix = `${ NETWORK }_`

  return id?.startsWith(prefix)
    ? id.slice(prefix.length)
    : null
}

const isMissingImage = (url) => !url || url.includes('missing.png')

export const imageOf = (url) => {
  return isMissingImage(url)
    ? null
    : url
}

const authorityOf = (value) => {
  if (value === 'yes') return true
  if (value === 'no') return false

  return null
}

const txnsOf = (raw) => {
  if (!raw) return null

  const txns = {
    buys: num(raw.buys),
    sells: num(raw.sells),
    buyers: num(raw.buyers),
    sellers: num(raw.sellers)
  }

  const complete = Object.values(txns).every((value) => value !== null)

  return complete
    ? txns
    : null
}

// The pool's buys are buys of its base token. For the quote token they are sells.
const flipTxns = (txns) => {
  if (!txns) return null

  return {
    buys: txns.sells,
    sells: txns.buys,
    buyers: txns.sellers,
    sellers: txns.buyers
  }
}

export const parsePool = (pool) => {
  if (!pool?.attributes) return null

  const { attributes, relationships } = pool
  const change = attributes.price_change_percentage ?? {}
  const volume = attributes.volume_usd ?? {}
  const transactions = attributes.transactions ?? {}

  return {
    address: attributes.address,
    name: attributes.name ?? null,
    dexId: relationships?.dex?.data?.id ?? null,
    baseAddress: addressOfId(relationships?.base_token?.data?.id),
    quoteAddress: addressOfId(relationships?.quote_token?.data?.id),
    createdAt: msOf(attributes.pool_created_at),
    reserveUsd: num(attributes.reserve_in_usd),
    change: {
      m5: num(change.m5),
      h1: num(change.h1),
      h6: num(change.h6),
      h24: num(change.h24)
    },
    volumeUsd: {
      h1: num(volume.h1),
      h24: num(volume.h24)
    },
    txns: {
      h1: txnsOf(transactions.h1),
      h24: txnsOf(transactions.h24)
    },
    partnerListed: null
  }
}

const LIQUIDITY_KINDS = ['add', 'remove']

const liquidityEventOf = (item) => {
  const attributes = item?.attributes ?? {}

  return {
    kind: attributes.kind,
    usd: num(attributes.volume_in_usd),
    at: msOf(attributes.block_timestamp)
  }
}

const isUsableEvent = ({ kind, usd, at }) => {
  return LIQUIDITY_KINDS.includes(kind) && Number.isFinite(usd) && usd >= 0 && at !== null
}

/**
 * The pool's liquidity events, newest first as the call gives them: { kind: 'add'|'remove',
 * usd, at }, `usd` both sides together, `at` Unix ms. An event with a kind, value or time that
 * does not read is left out.
 */
export const parseLiquidityEvents = (body) => {
  const items = Array.isArray(body?.data) ? body.data : []

  return items.map(liquidityEventOf).filter(isUsableEvent)
}

export const sideOf = (pool, address) => {
  if (pool?.baseAddress === address) return 'base'
  if (pool?.quoteAddress === address) return 'quote'

  return null
}

// CoinGecko's token-level total_reserve_in_usd counts only the token's own side of its pools:
// on 2026-12-09 TROLY's said $3,886 with one real pool of $7,679, and BRUV, CAT and MemeLife
// were about half too. A pool's money counts both sides, as the pool list, the health limits
// and the slippage do, so the total is doubled to match.
export const POOL_SIDES = 2

export const bothSidesOf = (total) => {
  return total === null
    ? null
    : total * POOL_SIDES
}

const isShouting = (text) => text === text.toUpperCase() && text !== text.toLowerCase()

const titleWordOf = (word) => `${ word.slice(0, 1).toUpperCase() }${ word.slice(1).toLowerCase() }`

/**
 * A coin name as people read it: one that comes in all caps and is longer than its symbol gets
 * plain title case ('OFFICIAL TRUMP' is Official Trump, 'JITO' is Jito). A name no longer than
 * its symbol ('POPCAT') and any other name stay as they are. Symbols are never changed.
 */
export const plainNameOf = (name, symbol) => {
  if (!name || !isShouting(name)) return name ?? null
  if (name.length <= (symbol ?? '').length) return name

  return name.split(' ').map(titleWordOf).join(' ')
}

const parseToken = (token) => {
  const { attributes } = token
  const poolIds = (token.relationships?.top_pools?.data ?? []).map((pool) => pool.id)

  return {
    address: attributes.address,
    name: attributes.name ?? null,
    symbol: attributes.symbol ?? null,
    imageUrl: imageOf(attributes.image_url),
    coinId: attributes.coingecko_coin_id ?? null,
    priceUsd: num(attributes.price_usd),
    volume24hUsd: num(attributes.volume_usd?.h24),
    liquidityUsd: bothSidesOf(num(attributes.total_reserve_in_usd)),
    marketCapUsd: num(attributes.market_cap_usd),
    fdvUsd: num(attributes.fdv_usd),
    topPoolId: poolIds[0] ?? null,
    poolIds
  }
}

const hasAddress = (token) => Boolean(token?.attributes?.address)

// GeckoTerminal sometimes names a fake top pool, valued with a made-up price for the other
// token: MONERO / USDC at $7.3B while USDC has $295M across all its pools, or MONERO / SOL at
// $1.8B traded by 16 wallets a day. Three checks catch them. A pool holds the token on one
// side, so its reserve can be at most about the token's whole liquidity, both sides (real top
// pools were up to 0.9 times it, the fake ones 10 times and more). A pool this big is never
// traded by only a handful of wallets (the fake ones had 3 to 21 in 24 hours). And real money
// trades: on 2026-12-06 twelve fake pools of $130M to $2B sat on wrapped SOL, each trading
// under 0.5% of its reserve a day, with 326 wallets on the biggest, while the real SOL / USDC
// pool of $14M traded 4.7 times its reserve. Real pools of $10M and more traded 100% and up.
//
// Some fakes trade enough to pass those three: on 2026-12-09 ETCHY / SOL held $127M with 113
// wallets trading 1.2% of it, and IOTA / SOL $12M with 121 wallets, a day old. What every fake
// pool of $10M and more shared is the other side: a copy of a coin that has no CoinGecko page
// (MONERO, STELLAR, Solana, IOTA, ETCHY), while every real one was paired with a listed coin
// (SOL, USDC). So a pool that big also needs a listed coin on the other side, when the answer
// says. And a pool of $1M or more that nobody traded in a day is not money anyone uses.
export const POOL_RESERVE_MAX_RATIO = 1.5
export const BIG_POOL_USD = 10e6
export const BIG_POOL_MIN_TRADERS = 100
export const BIG_POOL_MIN_TURNOVER = 0.01
export const UNTRADED_POOL_USD = 1e6

const tradersOf = (pool) => {
  const day = pool.txns.h24

  return day
    ? day.buyers + day.sellers
    : null
}

const tradesOf = (pool) => {
  const day = pool.txns.h24

  return day
    ? day.buys + day.sells
    : null
}

const isOversized = (pool, token) => {
  const canCompare = token.liquidityUsd !== null && pool.reserveUsd !== null

  return canCompare && pool.reserveUsd > POOL_RESERVE_MAX_RATIO * token.liquidityUsd
}

const isBigButIdle = (pool) => {
  const traders = tradersOf(pool)

  return pool.reserveUsd >= BIG_POOL_USD && traders !== null && traders < BIG_POOL_MIN_TRADERS
}

const isBigButStill = (pool) => {
  const volume = pool.volumeUsd?.h24 ?? null

  return pool.reserveUsd >= BIG_POOL_USD && volume !== null &&
    volume < BIG_POOL_MIN_TURNOVER * pool.reserveUsd
}

const isBigButUntraded = (pool) => pool.reserveUsd >= UNTRADED_POOL_USD && tradesOf(pool) === 0

const isBigWithUnlistedPartner = (pool) => {
  return pool.reserveUsd >= BIG_POOL_USD && pool.partnerListed === false
}

const ODD_POOL_CHECKS = [isBigButIdle, isBigButStill, isBigButUntraded, isBigWithUnlistedPartner]

export const isSanePool = (pool, token) => {
  if (!pool) return false

  const failsCheck = (check) => check(pool)

  return !isOversized(pool, token) && !ODD_POOL_CHECKS.some(failsCheck)
}

// A coin's main market is not a pool made in the last few days while an older sane one exists.
// On 2026-12-08 wrapped SOL's deepest sane pool was KAS / SOL, 15 hours old, $14.56M, with SOL
// only the quote side of somebody's new coin (5 buyers and 118 sellers of KAS), a hair above
// the 221-day-old SOL / USDC pool ($14.28M, 8,140 traders).
export const MAIN_POOL_MIN_AGE_MS = 3 * DAY_MS

// A pool where the coin is the base side tells about the coin itself, so it wins while it holds
// at least this share of the deepest pool's money. USDC shows why not always: its base-side
// pools held $10K, while its real market is SOL / USDC, where it is the quote side.
export const BASE_SIDE_SHARE = 0.25

// A pool with no known date counts as settled: there is nothing to say it is new.
const isSettledAt = (now) => (pool) => {
  return pool.createdAt === null || pool.createdAt <= now - MAIN_POOL_MIN_AGE_MS
}

// A young pool where the coin is only the quote side: somebody's new coin paired with it.
const isBorrowedYoung = (pool, address, now) => {
  return sideOf(pool, address) === 'quote' && !isSettledAt(now)(pool)
}

// tokens/multi?include=top_pools => Map of mint address to { token, pool }. The pool is the
// first sane one the call names, or null when none is. A young pool where the token is only
// the quote side is not taken: the token's pool list picks its main market instead.
export const marketFromMulti = (body, now = Date.now()) => {
  const pools = new Map((body?.included ?? []).map((pool) => [pool.id, parsePool(pool)]))
  const tokens = (body?.data ?? []).filter(hasAddress)

  return new Map(tokens.map((raw) => {
    const token = parseToken(raw)
    const isSane = (pool) => isSanePool(pool, token)
    const isTaken = (pool) => isSane(pool) && !isBorrowedYoung(pool, token.address, now)
    const pool = token.poolIds.map((id) => pools.get(id)).find(isTaken) ?? null

    return [token.address, { token, pool }]
  }))
}

const byReserve = (a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0)

const isPoolOf = (address) => (pool) => sideOf(pool, address) !== null

const hasCreatedAt = (pool) => pool.createdAt !== null

const isTokenEntry = (entry) => entry?.type === 'token' && Boolean(entry.attributes?.address)

// The tokens a pool list names when asked to include them => Map of token address to whether
// CoinGecko lists it (it has a coin page).
const listedTokensOf = (body) => {
  const tokens = (body?.included ?? []).filter(isTokenEntry)

  return new Map(tokens.map(({ attributes }) => {
    return [attributes.address, Boolean(attributes.coingecko_coin_id)]
  }))
}

const partnerOf = (pool, address) => {
  return sideOf(pool, address) === 'base'
    ? pool.quoteAddress
    : pool.baseAddress
}

// Null when the answer does not name the other side: nothing is known about it.
const withPartnerFrom = (listed, address) => (pool) => {
  const partner = partnerOf(pool, address)
  const partnerListed = listed.has(partner) ? listed.get(partner) : null

  return { ...pool, partnerListed }
}

/**
 * The pools that hold `address` in a tokens/{address}/pools answer, each with `partnerListed`:
 * whether CoinGecko lists the coin on its other side, or null when the answer does not say.
 */
export const tokenPoolsOf = (body, address) => {
  const listed = listedTokensOf(body)

  return (body?.data ?? [])
    .map(parsePool)
    .filter(Boolean)
    .filter(isPoolOf(address))
    .map(withPartnerFrom(listed, address))
}

/**
 * The coin's main market among its sane pools, or null: only pools at least
 * MAIN_POOL_MIN_AGE_MS old while there is one (a coin whose pools are all young keeps a young
 * one, which is the truth for a new coin), then the deepest pool where the coin is the base
 * side, while it holds BASE_SIDE_SHARE of the deepest pool's money, else the deepest pool.
 */
export const mainPoolOf = (pools, address, now = Date.now()) => {
  const settled = pools.filter(isSettledAt(now))
  const candidates = [...(settled.length > 0 ? settled : pools)].sort(byReserve)
  const deepest = candidates[0] ?? null
  if (!deepest) return null

  const isBase = (pool) => sideOf(pool, address) === 'base'
  const base = candidates.find(isBase) ?? null
  const baseIsDeepEnough = base !== null &&
    (base.reserveUsd ?? 0) >= BASE_SIDE_SHARE * (deepest.reserveUsd ?? 0)

  return baseIsDeepEnough ? base : deepest
}

const poolLineOf = ({ name, reserveUsd }) => ({ name, reserveUsd })

const reserveSumOf = (pools) => pools.reduce((sum, pool) => sum + (pool.reserveUsd ?? 0), 0)

/**
 * The money in a token's pools we believe, from its pool list: { usd, counted, leftOut }.
 * `usd` adds up the sane pools, or is null when none is. `counted` and `leftOut` list the sane
 * and the odd pools as { name, reserveUsd }, deepest first. Null when the list has no pool.
 */
export const poolLiquidityOf = (sane, odd) => {
  if (sane.length === 0 && odd.length === 0) return null

  return {
    usd: sane.length > 0
      ? reserveSumOf(sane)
      : null,
    counted: [...sane].sort(byReserve).map(poolLineOf),
    leftOut: [...odd].sort(byReserve).map(poolLineOf)
  }
}

/**
 * tokens/{address}/pools => { main, oldestAt, liquidity }. `main` is the coin's main market
 * (mainPoolOf) among the sane pools, or null. `oldestAt` is when the oldest sane pool was
 * created, or null. `liquidity` is poolLiquidityOf the listed pools. `token` is the token's own
 * numbers from tokens/multi, for the sanity checks, or null.
 */
export const poolsOf = (body, address, token = null, now = Date.now()) => {
  const tokenNumbers = token ?? { liquidityUsd: null }
  const isSane = (pool) => isSanePool(pool, tokenNumbers)
  const isOdd = (pool) => !isSane(pool)
  const listed = tokenPoolsOf(body, address)
  const pools = listed.filter(isSane)

  const dates = pools.filter(hasCreatedAt).map((pool) => pool.createdAt)

  return {
    main: mainPoolOf(pools, address, now),
    oldestAt: dates.length > 0
      ? Math.min(...dates)
      : null,
    liquidity: poolLiquidityOf(pools, listed.filter(isOdd))
  }
}

// The fields a token's top pool can tell about that token, seen from the token's side.
export const poolFieldsFor = (pool, address) => {
  const side = sideOf(pool, address)
  if (!side) return null

  const isBase = side === 'base'
  const noChange = { m5: null, h1: null, h6: null, h24: null }
  const ourSideOf = isBase
    ? (txns) => txns
    : flipTxns

  return {
    side,
    change: isBase
      ? pool.change
      : noChange,
    txns: {
      h1: ourSideOf(pool.txns.h1),
      h24: ourSideOf(pool.txns.h24)
    },
    volumeUsd: pool.volumeUsd,
    reserveUsd: pool.reserveUsd,
    topPoolAddress: pool.address,
    poolCreatedAt: pool.createdAt
  }
}

// simple/token_price => Map of mint address to market values
export const pricesFromSimple = (body) => {
  const attributes = body?.data?.attributes ?? {}
  const prices = attributes.token_prices ?? {}

  const read = (field, address) => num(attributes[field]?.[address])

  return new Map(Object.keys(prices).map((address) => [address, {
    priceUsd: num(prices[address]),
    change24h: read('h24_price_change_percentage', address),
    volume24hUsd: read('h24_volume_usd', address),
    marketCapUsd: read('market_cap_usd', address),
    liquidityUsd: bothSidesOf(read('total_reserve_in_usd', address))
  }]))
}

const positive = (value) => {
  const parsed = num(value)

  return parsed !== null && parsed > 0
    ? parsed
    : null
}

const earliestOf = (...times) => {
  const known = times.filter((time) => time !== null)

  return known.length > 0
    ? Math.min(...known)
    : null
}

// /coins/markets?ids=... => Map of coin id to { priceUsd, change1h, change24h, marketCapUsd,
// volume24hUsd, firstSeenAt }. A coin made its all-time high and low after it launched, so the
// earlier of the two is a time it surely existed by. A market cap of 0 means not known.
export const coinMarketsFrom = (body) => {
  const coins = Array.isArray(body) ? body : []

  const entryOf = (coin) => [coin?.id, {
    priceUsd: num(coin?.current_price),
    change1h: num(coin?.price_change_percentage_1h_in_currency),
    change24h: num(coin?.price_change_percentage_24h),
    marketCapUsd: positive(coin?.market_cap),
    volume24hUsd: num(coin?.total_volume),
    firstSeenAt: earliestOf(msOf(coin?.ath_date), msOf(coin?.atl_date))
  }]

  const isUsable = ([id, coin]) => Boolean(id) && coin.priceUsd !== null

  return new Map(coins.map(entryOf).filter(isUsable))
}

// A usual day needs at least this many whole days to go on.
export const USUAL_MIN_DAYS = 7

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

const usualOf = (volumes) => {
  if (volumes.length < USUAL_MIN_DAYS) return null

  return { usualUsd: median(volumes), days: volumes.length }
}

const isNumber = (value) => value !== null

// /coins/{id}/market_chart?interval=daily => { usualUsd, days, lastUsd }, the median 24 hour
// volume of the days before today. Each point is the 24 hours of volume up to its time: one
// at each midnight, and the last one now.
export const usualVolumeFromChart = (body) => {
  const points = (body?.total_volumes ?? [])
    .map(([, volume]) => num(volume))
    .filter(isNumber)

  const usual = usualOf(points.slice(0, -1))
  if (!usual) return null

  return { ...usual, lastUsd: points.at(-1) }
}

// Daily pool candles => { usualUsd, days }, the median volume of the whole days. The newest
// candle is today, still running, so it is left out.
export const usualVolumeFromCandles = (body, now) => {
  const rows = body?.data?.attributes?.ohlcv_list ?? []

  const isWholeDay = (row) => num(row[0]) !== null && num(row[0]) * 1000 + DAY_MS <= now
  const volumes = rows.filter(isWholeDay).map((row) => num(row[5])).filter(isNumber)

  return usualOf(volumes)
}

// Enough of the description to tell what the token is, without keeping essays in memory.
export const DESCRIPTION_MAX = 400

const descriptionOf = (text) => {
  if (typeof text !== 'string') return null

  const trimmed = text.trim()

  return trimmed
    ? trimmed.slice(0, DESCRIPTION_MAX)
    : null
}

const isText = (value) => typeof value === 'string' && value.trim() !== ''

const categoriesOf = (list) => {
  return Array.isArray(list)
    ? list.filter(isText)
    : []
}

export const infoFieldsOf = (body) => {
  const attributes = body?.data?.attributes
  if (!attributes) return null

  const holders = attributes.holders ?? {}

  return {
    name: attributes.name ?? null,
    symbol: attributes.symbol ?? null,
    imageUrl: imageOf(attributes.image_url) ?? imageOf(attributes.image?.large),
    coinId: attributes.coingecko_coin_id ?? null,
    gtScore: num(attributes.gt_score),
    holdersCount: num(holders.count),
    top10Percent: num(holders.distribution_percentage?.top_10),
    hasMintAuthority: authorityOf(attributes.mint_authority),
    hasFreezeAuthority: authorityOf(attributes.freeze_authority),
    description: descriptionOf(attributes.description),
    categories: categoriesOf(attributes.categories)
  }
}

const parseTrade = (trade) => {
  const attributes = trade?.attributes
  if (!attributes) return null

  return {
    at: msOf(attributes.block_timestamp),
    wallet: attributes.tx_from_address ?? null,
    from: attributes.from_token_address,
    to: attributes.to_token_address,
    volumeUsd: num(attributes.volume_in_usd) ?? 0,
    anomalous: attributes.is_anomalous === true
  }
}

const sum = (values) => values.reduce((total, value) => total + value, 0)

const hasWallet = (trade) => Boolean(trade.wallet)

// Sells with no wallet address still count in the totals, but they cannot be ranked: lumped
// together they would look like one big seller.
const topSellersOf = (sells) => {
  const byWallet = new Map()

  for (const trade of sells.filter(hasWallet)) {
    byWallet.set(trade.wallet, (byWallet.get(trade.wallet) ?? 0) + trade.volumeUsd)
  }

  return [...byWallet.values()]
    .sort((a, b) => b - a)
    .slice(0, TOP_SELLERS)
}

// Which side a trade is on comes from the token addresses, not from `kind`, because `kind`
// is relative to the pool's base token and our token may be the quote.
const isUsableTrade = (trade) => Boolean(trade) && trade.at !== null && !trade.anomalous

// Pool trades come as one list of at most TRADES_PER_PAGE. Token trades say in
// meta.next_cursor whether older ones are left.
const hasOlderTrades = (body, rows) => {
  return body?.meta
    ? Boolean(body.meta.next_cursor)
    : rows.length >= TRADES_PER_PAGE
}

// When the list stops short of an hour, `windowMinutes` is the real time it covers, to the
// second: 300 trades of SOL took 2 seconds.
export const sellPressureOf = (body, address, now) => {
  const rows = body?.data ?? []
  const trades = rows.map(parseTrade).filter(isUsableTrade)

  const windowStart = now - SELL_WINDOW_MS
  const oldest = Math.min(...trades.map((trade) => trade.at))
  const listIsCut = hasOlderTrades(body, rows) && oldest > windowStart
  const coveredSeconds = Math.max(1, Math.round((now - oldest) / 1000))

  const windowMinutes = listIsCut
    ? coveredSeconds / 60
    : SELL_WINDOW_MINUTES

  const recent = trades.filter((trade) => trade.at >= windowStart)
  const sells = recent.filter((trade) => trade.from === address)
  const buys = recent.filter((trade) => trade.to === address)

  const sellVolumeUsd = sum(sells.map((trade) => trade.volumeUsd))
  const topSellers = topSellersOf(sells)
  const topSellersVolumeUsd = sum(topSellers)

  return {
    windowMinutes,
    buyCount: buys.length,
    sellCount: sells.length,
    buyVolumeUsd: sum(buys.map((trade) => trade.volumeUsd)),
    sellVolumeUsd,
    topSellersCount: topSellers.length,
    topSellersVolumeUsd,
    topSellersShare: sellVolumeUsd > 0
      ? topSellersVolumeUsd / sellVolumeUsd
      : 0
  }
}

const percentChange = (from, to) => {
  if (from === null || to === null || from === 0) return null

  return (to / from - 1) * 100
}

const isCompleteCandle = (candle) => Number.isFinite(candle.t) && candle.close !== null

const candleOf = (row) => ({
  t: num(row[0]) * 1000,
  close: num(row[4]),
  low: num(row[3]),
  high: num(row[2])
})

// ohlcv_list rows are [seconds, open, high, low, close, volume], newest first. The low and high
// are kept for the chart's Low and High: daily closes miss the dips inside the day, so SOL's 90
// day low from closes was $56.54 while its lowest trade was $52.14.
export const candlesOf = (body) => {
  const rows = body?.data?.attributes?.ohlcv_list ?? []

  return rows
    .map(candleOf)
    .filter(isCompleteCandle)
    .sort((a, b) => a.t - b.t)
}

const isPricePoint = (point) => Number.isFinite(point.t) && point.close !== null

// coins/{id}/market_chart => [{ t, close }] oldest first, from its `prices` rows [ms, price].
export const coinPricePointsOf = (body) => {
  const rows = body?.prices ?? []

  return rows
    .map((row) => ({ t: num(row[0]), close: num(row[1]) }))
    .filter(isPricePoint)
    .sort((a, b) => a.t - b.t)
}

const closeAt = (candles, time) => {
  const before = candles.filter((candle) => candle.t <= time)

  return before.at(-1)?.close ?? null
}

// Changes over 5m, 1h and 6h from 5 minute candles, against the current price.
export const changesFromCandles = (candles, priceNow, now) => {
  const latest = priceNow ?? candles.at(-1)?.close ?? null

  const changeSince = (minutes) => {
    return percentChange(closeAt(candles, now - minutes * MINUTE_MS), latest)
  }

  return {
    m5: changeSince(5),
    h1: changeSince(60),
    h6: changeSince(360)
  }
}

const closestTo = (points, time) => {
  return points.reduce((best, point) => {
    return Math.abs(point.t - time) < Math.abs(best.t - time)
      ? point
      : best
  })
}

// Change in holder count over about 7 days: the newest point against the point closest to
// 7 days before it. Null when the chart does not reach back at least 5 days.
const isCompletePoint = (point) => point.t !== null && point.count !== null

const isRecount = (point, index, points) => {
  const before = points[index - 1]
  if (!before || before.count < HOLDERS_RECOUNT_MIN) return false

  return Math.abs(point.count - before.count) / before.count > HOLDERS_RECOUNT_SHARE
}

export const holdersChangeOf = (body) => {
  const points = (body?.data?.attributes?.token_holders_list ?? [])
    .map(([time, count]) => ({ t: msOf(time), count: num(count) }))
    .filter(isCompletePoint)
    .sort((a, b) => a.t - b.t)

  if (points.length < 2) return null

  const newest = points.at(-1)
  const earlier = closestTo(points.slice(0, -1), newest.t - HOLDERS_SPAN_MS)
  if (newest.t - earlier.t < HOLDERS_MIN_SPAN_MS) return null

  const measured = points.filter((point) => point.t >= earlier.t)
  if (measured.some(isRecount)) return null

  return percentChange(earlier.count, newest.count)
}

export const top10FromTopHolders = (body) => {
  const holders = body?.data?.attributes?.holders ?? []
  const shares = holders.slice(0, TOP_HOLDERS).map((holder) => num(holder.percentage))
  const incomplete = shares.length === 0 || shares.some((share) => share === null)
  if (incomplete) return null

  return sum(shares)
}

const coinIdsOf = (list) => (Array.isArray(list) ? list.filter(isText) : [])

// `coins` are the coin ids Coingecko tagged the item with. They only help filter it, so
// newsAbout leaves them out.
const parseNewsItem = (item) => ({
  title: item?.title ?? null,
  url: item?.url ?? null,
  source: item?.source_name ?? null,
  publishedAt: msOf(item?.posted_at),
  coins: coinIdsOf(item?.related_coin_ids)
})

const isCompleteNews = (item) => Boolean(item.title && item.url && item.publishedAt !== null)

export const newsOf = (body) => {
  const items = Array.isArray(body)
    ? body
    : body?.data ?? []

  return items
    .map(parseNewsItem)
    .filter(isCompleteNews)
    .sort((a, b) => b.publishedAt - a.publishedAt)
}

// Coingecko tags a news item with every coin its text mentions, even in passing: an item about
// Akash was tagged only 'solana', and others carry tags like 'would' or 'gains'. So the tags
// say little, and an item only counts for a token when its title names it. Naming it is not
// enough either: 'Hyperliquid (HYPE) Revenue Hit $748 Million in a Year, Topping Ethereum,
// Solana and BNB Chain Combined' came as SOL news. So an item is left out when another coin it
// is tagged with comes first in the title, or when the token is one of a list of coins.

// What titles call the coins most often tagged along with others. A tag that is not here, like
// 'would', is never looked for in a title.
const KNOWN_COINS = new Map([
  ['bitcoin', { names: ['Bitcoin'], tickers: ['BTC'] }],
  ['ethereum', { names: ['Ethereum', 'Ether'], tickers: ['ETH'] }],
  ['ripple', { names: ['Ripple'], tickers: ['XRP'] }],
  ['binancecoin', { names: ['BNB Chain'], tickers: ['BNB'] }],
  ['solana', { names: ['Solana'], tickers: ['SOL'] }],
  ['hyperliquid', { names: ['Hyperliquid'], tickers: ['HYPE'] }],
  ['dogecoin', { names: ['Dogecoin'], tickers: ['DOGE'] }],
  ['cardano', { names: ['Cardano'], tickers: ['ADA'] }],
  ['tron', { names: ['TRON'], tickers: ['TRX'] }],
  ['zcash', { names: ['Zcash'], tickers: ['ZEC'] }],
  ['monero', { names: ['Monero'], tickers: ['XMR'] }],
  ['litecoin', { names: ['Litecoin'], tickers: ['LTC'] }],
  ['chainlink', { names: ['Chainlink'], tickers: ['LINK'] }],
  ['avalanche-2', { names: ['Avalanche'], tickers: ['AVAX'] }],
  ['sui', { names: ['Sui'], tickers: ['SUI'] }],
  ['toncoin', { names: ['Toncoin'], tickers: ['TON'] }],
  ['polkadot', { names: ['Polkadot'], tickers: ['DOT'] }],
  ['stellar', { names: ['Stellar'], tickers: ['XLM'] }],
  ['near', { names: ['NEAR Protocol'], tickers: ['NEAR'] }],
  ['aptos', { names: ['Aptos'], tickers: ['APT'] }],
  ['starknet', { names: ['Starknet'], tickers: ['STRK'] }],
  ['algorand', { names: ['Algorand'], tickers: ['ALGO'] }],
  ['shiba-inu', { names: ['Shiba Inu'], tickers: ['SHIB'] }],
  ['pepe', { names: ['Pepe'], tickers: ['PEPE'] }],
  ['tether', { names: ['Tether'], tickers: ['USDT'] }],
  ['usd-coin', { names: ['USD Coin'], tickers: ['USDC'] }],
  ['bonk', { names: ['Bonk'], tickers: ['BONK'] }],
  ['dogwifcoin', { names: ['dogwifhat'], tickers: ['WIF'] }],
  ['jupiter-exchange-solana', { names: ['Jupiter'], tickers: ['JUP'] }],
  ['raydium', { names: ['Raydium'], tickers: ['RAY'] }],
  ['aave', { names: ['Aave'], tickers: ['AAVE'] }],
  ['uniswap', { names: ['Uniswap'], tickers: ['UNI'] }],
  ['ondo-finance', { names: ['Ondo'], tickers: ['ONDO'] }]
])

// Tickers shorter than this are common words or letters ('T', 'GM').
const MIN_TERM_LENGTH = 3

// The call asks for English (the API's default), and an item has no language field. The
// English list still carries other languages: Chinese titles, and a Turkish site filed as
// English ('Kripto Para Piyasası Yükseldi: Bitcoin 47 Bin Doları Aştı', 2026-12-07). So a title
// with a letter English does not use is left out. That also costs the odd English title with
// an accent in a name, which is the cheaper mistake.
const NOT_ENGLISH_LETTER = /(?![A-Za-z])\p{L}/u

// Sources filed as English that write in another language. Their titles without a telling
// letter ('Bitcoin 47 Bin Dolar') would still get through. Lower case.
const WRONG_LANGUAGE_SOURCES = new Set(['coin muhendisi', 'coin mühendisi'])

const isEnglish = ({ title, source }) => {
  const wrongSource = WRONG_LANGUAGE_SOURCES.has((source ?? '').trim().toLowerCase())

  return !wrongSource && !NOT_ENGLISH_LETTER.test(title)
}

// Two titles that share this much of their words are the same story from two sources.
const SAME_STORY_FROM = 0.5

// Two titles with the same exact figure ('541,008' or '32.34') are the same story too, however
// the rest is worded. A round number or a year says too little to count.
const FIGURE = /\d[\d,]*(?:\.\d+)?/g
const FIGURE_DIGITS = 4
const YEAR = /^(19|20)\d\d$/

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const wholeWord = (term, flags) => {
  return new RegExp(`(?<![\\p{L}\\p{N}])${ escapeRegExp(term) }(?![\\p{L}\\p{N}])`, flags)
}

const isLongEnough = (term) => typeof term === 'string' && term.length >= MIN_TERM_LENGTH

// Names match in any case. Tickers must match as written ('SOL', 'Bonk'), so a ticker that is
// also a word does not match that word.
const nameTermOf = (name) => name?.trim()

const tickerTermOf = (ticker) => ticker?.trim().replace(/^\$/, '')

const patternsOf = ({ names = [], tickers = [] }) => {
  const nameTerms = names.map(nameTermOf).filter(isLongEnough)
  const tickerTerms = tickers.map(tickerTermOf).filter(isLongEnough)

  return [
    ...nameTerms.map((term) => wholeWord(term, 'iu')),
    ...tickerTerms.map((term) => wholeWord(term, 'u'))
  ]
}

// Where the first of the patterns shows up in the title, or null when none does.
const firstMatchOf = (patterns, title) => {
  const found = patterns
    .map((pattern) => pattern.exec(title))
    .filter(Boolean)
    .sort((a, b) => a.index - b.index)[0]

  return found
    ? { index: found.index, end: found.index + found[0].length }
    : null
}

const otherCoinsOf = (item, ownIds) => {
  const isOther = (id) => !ownIds.includes(id) && KNOWN_COINS.has(id)

  return item.coins.filter(isOther).map((id) => patternsOf(KNOWN_COINS.get(id)))
}

// The token is one of a list when it sits between two joints of that list. A comma alone is
// not enough: 'Tokens Rally Broadly, RAY Up 21%' is about RAY.
const LIST_SHAPES = [
  { before: /,$/, after: /^(,|and\b|or\b|&)/i },
  { before: /^$|[^,]$/, after: /^,[^,]{1,40}?(,|\sand\s|\sor\s|\s&\s)/i },
  { before: /,[^,]{1,40}\s(and|or|&)$/i, after: /^/ }
]

// 'Bitcoin, Solana, XRP', 'Solana, XRP and Cardano' or 'Bitcoin, Ethereum and Solana'.
const isInList = (title, match) => {
  const before = title.slice(0, match.index).trimEnd()
  const after = title.slice(match.end).trimStart()

  const fits = (shape) => shape.before.test(before) && shape.after.test(after)

  return LIST_SHAPES.some(fits)
}

const isLedByOther = (item, match, ownIds) => {
  const indexOf = (patterns) => firstMatchOf(patterns, item.title)?.index ?? Infinity

  return otherCoinsOf(item, ownIds).some((patterns) => indexOf(patterns) < match.index)
}

const withoutTags = ({ title, url, source, publishedAt }) => ({ title, url, source, publishedAt })

const wordsOf = (title) => {
  const words = title.toLowerCase().split(/[^\p{L}\p{N}.]+/u)

  return new Set(words.filter(isLongEnough))
}

const isTelling = (figure) => {
  const digits = figure.replace('.', '').replace(/^0+|0+$/g, '')

  return digits.length >= FIGURE_DIGITS && !YEAR.test(figure)
}

const figuresOf = (title) => {
  const figures = (title.match(FIGURE) ?? []).map((figure) => figure.replaceAll(',', ''))

  return new Set(figures.filter(isTelling))
}

const overlapOf = (a, b) => {
  const shared = [...a].filter((word) => b.has(word)).length
  const all = new Set([...a, ...b]).size

  return all > 0
    ? shared / all
    : 0
}

const isSameStory = (a, b) => {
  const sharesFigure = [...a.figures].some((figure) => b.figures.has(figure))

  return sharesFigure || overlapOf(a.words, b.words) >= SAME_STORY_FROM
}

/**
 * The news items that are really about this token: the title names it before any other coin
 * the item is tagged with, not as one of a list, the title is in English, and the same story
 * is kept once (the newest). Keeps the order given, without the tags.
 * `coinIds` are the token's own coin ids, so their tags never count as another coin.
 * @param {{ title: string, source?: string|null, coins?: string[] }[]} items
 * @param {{ names?: (string|null)[], tickers?: (string|null)[], coinIds?: (string|null)[] }} token
 */
export const newsAbout = (items, token) => {
  const patterns = patternsOf(token)
  const ownIds = (token.coinIds ?? []).filter(Boolean)

  const isAboutToken = (item) => {
    const match = firstMatchOf(patterns, item.title)
    if (!match) return false

    return !isInList(item.title, match) && !isLedByOther(item, match, ownIds)
  }

  const kept = []
  const withTags = items.map((item) => ({ coins: [], ...item }))

  for (const item of withTags.filter(isEnglish).filter(isAboutToken)) {
    const story = { item, words: wordsOf(item.title), figures: figuresOf(item.title) }
    const isRepeat = kept.some((other) => isSameStory(story, other))

    if (!isRepeat) kept.push(story)
  }

  return kept.map(({ item }) => withoutTags(item))
}
