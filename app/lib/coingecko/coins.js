import { tokenCacheOf } from '@/app/lib/coingecko/client'
import { fetchCoinMarkets } from '@/app/lib/coingecko/endpoints'
import { coinMarketsFrom } from '@/app/lib/coingecko/parse'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'

const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'

// Coins that are another coin wrapped or bridged to Solana. Coingecko lists each as a coin of
// its own, with its own small volume and no link to the real one: wrapped SOL's coin had
// news months old and $350M of volume against SOL's $4.6B. So their price, changes, volume,
// age and news come from the coin they stand for.
const WRAPPED_COINS = new Map([
  ['wrapped-solana', { coinId: 'solana', symbol: 'SOL' }],
  ['coinbase-wrapped-btc', { coinId: 'bitcoin', symbol: 'BTC' }],
  ['wrapped-btc-wormhole', { coinId: 'bitcoin', symbol: 'BTC' }],
  ['zeus-netwok-zbtc', { coinId: 'bitcoin', symbol: 'BTC' }],
  ['tbtc', { coinId: 'bitcoin', symbol: 'BTC' }],
  ['ethereum-wormhole', { coinId: 'ethereum', symbol: 'ETH' }],
  ['wormhole-bridged-hype', { coinId: 'hyperliquid', symbol: 'HYPE' }],
  ['omnibridge-bridged-zcash-solana', { coinId: 'zcash', symbol: 'ZEC' }]
])

const BRIDGED_LIT = 'EicWvteVi2fWepEzS3FYWsnuPoP6caZfjnKqNvydLjCH'

// Tokens known by their mint. Wrapped SOL is SOL even when tokens/multi left out its coin.
// Lighter's LIT lives on Ethereum and its Solana token has no Coingecko coin at all, so it
// looked like a $1.8M token; it trades at the same price as the real one ($2.13 on 2026-12-07).
const WRAPPED_MINTS = new Map([
  [WRAPPED_SOL, WRAPPED_COINS.get('wrapped-solana')],
  [BRIDGED_LIT, { coinId: 'lighter', symbol: 'LIT' }]
])

// The /coins/markets call takes up to 250 ids, and its answer is kept a minute per coin.
const COINS_PER_CALL = 250
const COIN_MARKETS_TTL_MS = 60_000

// A failed call is not cached like an answer, so it waits this long before the next try.
const RETRY_AFTER_MS = 60_000

const state = { skipUntil: 0 }

// A wallet's own SOL is counted under the wrapped SOL mint (holdings/parse.js withNativeSol),
// and one wrapped SOL is one SOL. So that mint's pet is SOL itself: named Solana, the 'solana'
// coin, never "a wrapped copy" of a coin "it tracks". Its numbers still come from that coin.
export const SOL_ITSELF = { name: 'Solana', coinId: 'solana' }

export const isSolItself = (address) => address === WRAPPED_SOL

/**
 * The coin a wrapped or bridged token stands for, as { coinId, symbol }, or null when the token
 * is its own coin.
 * @param {string} address
 * @param {string|null} coinId
 */
export const assetOf = (address, coinId) => {
  return WRAPPED_MINTS.get(address) ?? WRAPPED_COINS.get(coinId) ?? null
}

// The coin a pet says it tracks: assetOf, except for SOL itself (isSolItself).
export const shownAssetOf = (address, coinId) => {
  return isSolItself(address)
    ? null
    : assetOf(address, coinId)
}

// The coin whose numbers stand for the token: the coin it wraps, else its own.
export const marketCoinIdOf = (address, coinId) => assetOf(address, coinId)?.coinId ?? coinId

// A wrapped token's price is the real coin's. So is a stablecoin's: GeckoTerminal had USDC at
// $0.9882 and SOL stuck at one price for over half an hour. Any other token keeps its onchain
// price, the one its pools trade at.
export const takesCoinPrice = (address, coinId) => {
  return Boolean(assetOf(address, coinId)) || isStablecoin(address, coinId)
}

const loadCoinBatch = async (ids) => {
  try {
    const response = await fetchCoinMarkets(ids)
    const source = { endpoint: response.endpoint, fetchedAt: response.fetchedAt }
    const byId = coinMarketsFrom(response.body)

    return new Map([...byId].map(([id, coin]) => [id, { ...coin, source }]))
  } catch (error) {
    state.skipUntil = Date.now() + RETRY_AFTER_MS

    throw error
  }
}

/**
 * Coingecko's own coin numbers for tokens it lists as coins, in one batched call per 250 coins.
 * Takes [{ address, coinId }] and returns a Map of address to { coinId, priceUsd, change1h,
 * change24h, marketCapUsd, volume24hUsd, firstSeenAt, takesPrice, source }. A wrapped token
 * gets the coin it stands for. Empty when the call fails, and then the onchain numbers stand.
 * @param {{ address: string, coinId: string|null }[]} tokens
 */
export const loadCoinPrices = async (tokens) => {
  const wanted = tokens
    .map(({ address, coinId }) => ({ address, coinId, id: marketCoinIdOf(address, coinId) }))
    .filter((token) => token.id)

  if (wanted.length === 0) return new Map()
  if (Date.now() < state.skipUntil) return new Map()

  const ids = [...new Set(wanted.map((token) => token.id))]
  const coins = await tokenCacheOf('coins').getMany(ids, {
    batchSize: COINS_PER_CALL,
    ttlMs: COIN_MARKETS_TTL_MS,
    loadBatch: loadCoinBatch
  })

  const entryOf = ({ address, coinId, id }) => {
    const coin = coins.get(id)
    if (!coin) return null

    return [address, { ...coin, coinId: id, takesPrice: takesCoinPrice(address, coinId) }]
  }

  return new Map(wanted.map(entryOf).filter(Boolean))
}

// For tests: forget a failed call.
export const resetCoinPrices = () => {
  state.skipUntil = 0
}
