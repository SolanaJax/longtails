import { USDC, isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { WSOL } from '@/app/lib/holdings/parse'
import { STAGE } from '@/app/lib/pet/engine/names'
import { CONDITION_LIMITS } from '@/app/lib/pet/engine/thresholds'
import { fetchShareOf } from '@/app/lib/school/slippage'

// Coins a wallet can hold that likely can't be sold: copycats and bags bigger than their pools.
// Pure. They stay out of the wallet's total and the pet places, are listed in the habitat's pen
// and never ask to play.

// Well-known coins and their one real address. A coin with one of these tickers or names at any
// other address is a copycat: anyone can make a coin and call it SOL.
const KNOWN_ADDRESSES = {
  SOL: WSOL,
  USDC,
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  PYUSD: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  BONK: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  WIF: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  JTO: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  PYTH: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  ORCA: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
  POPCAT: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr',
  TRUMP: '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
  PENGU: '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv'
}

// Their names, matched in any case like the tickers.
const KNOWN_NAMES = {
  SOL: ['Solana', 'Wrapped SOL'],
  USDC: ['USD Coin'],
  USDT: ['Tether', 'Tether USD'],
  PYUSD: ['PayPal USD'],
  JUP: ['Jupiter'],
  BONK: ['Bonk'],
  WIF: ['dogwifhat'],
  JTO: ['Jito'],
  PYTH: ['Pyth Network'],
  RAY: ['Raydium'],
  ORCA: ['Orca'],
  POPCAT: ['Popcat'],
  TRUMP: ['Official Trump'],
  PENGU: ['Pudgy Penguins']
}

// The biggest coins of other chains, with no real Solana address. A coin on Solana with one of
// these tickers or names and thin pools is a copycat. A wrapped one with real pools is a pet.
const OTHER_CHAIN_NAMES = {
  BTC: ['Bitcoin'],
  ETH: ['Ethereum', 'Ether'],
  XRP: ['Ripple'],
  BNB: ['Binance Coin'],
  DOGE: ['Dogecoin'],
  ADA: ['Cardano'],
  TRX: ['TRON'],
  AVAX: ['Avalanche'],
  LINK: ['Chainlink'],
  DOT: ['Polkadot'],
  SHIB: ['Shiba Inu'],
  PEPE: ['Pepe'],
  LTC: ['Litecoin'],
  TON: ['Toncoin'],
  SUI: ['Sui'],
  XLM: ['Stellar'],
  HBAR: ['Hedera'],
  BCH: ['Bitcoin Cash'],
  NEAR: ['NEAR Protocol'],
  APT: ['Aptos'],
  UNI: ['Uniswap'],
  ICP: ['Internet Computer'],
  ETC: ['Ethereum Classic'],
  XMR: ['Monero'],
  ATOM: ['Cosmos'],
  FIL: ['Filecoin'],
  ARB: ['Arbitrum'],
  OP: ['Optimism'],
  HYPE: ['Hyperliquid'],
  POL: ['Polygon']
}

export const KNOWN_COINS = [
  ...Object.entries(KNOWN_ADDRESSES).map(([ticker, address]) => {
    return { ticker, address, names: KNOWN_NAMES[ticker] }
  }),
  ...Object.entries(OTHER_CHAIN_NAMES).map(([ticker, names]) => {
    return { ticker, address: null, names }
  })
]

// Real coins that share a known ticker or name: wrapped SOL on the newer token program.
const ALSO_REAL = new Set(['9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP'])

const isReal = (address) => ALSO_REAL.has(address) || isStablecoin(address, null)

const plainOf = (text) => (typeof text === 'string' ? text.trim().toLowerCase() : '')

const isNamedLike = ({ symbol, name }) => (coin) => {
  const sameTicker = plainOf(symbol) === plainOf(coin.ticker)
  const sameName = coin.names.some((known) => plainOf(known) === plainOf(name))

  return sameTicker || sameName
}

// Other real coins share a ticker with a known one (more than one coin is called TRUMP) and
// trade fine. Only a namesake with thin pools, or pools nobody can see, is called a copycat.
// Both sides of the pools, doubled from $100,000 on the token's own side (see thresholds.js).
const COPYCAT_POOLS_BELOW = 200_000

const hasRealPools = ({ liquidityUsd }) => {
  return Number.isFinite(liquidityUsd) && liquidityUsd >= COPYCAT_POOLS_BELOW
}

/**
 * True when a token is named like a well-known coin at another address: whether it is a copycat
 * then depends on its pools, which the quick pass only knows from the token-level total.
 * @param {{ address: string, symbol?: string|null, name?: string|null }} token
 */
export const isNamesake = (token) => {
  const coin = KNOWN_COINS.find(isNamedLike(token))

  return Boolean(coin) && coin.address !== token.address && !isReal(token.address)
}

/**
 * The well-known coin a token pretends to be, or null: same ticker or name as a coin in
 * KNOWN_COINS, at a different address (any address for a coin of another chain), with under
 * $200,000 in its pools (or none known). `of` is the real coin's ticker.
 * @param {{ address: string, symbol?: string|null, name?: string|null,
 *   liquidityUsd?: number|null }} token
 * @returns {{ of: string }|null}
 */
export const copycatOf = (token) => {
  if (!isNamesake(token) || hasRealPools(token)) return null

  return { of: KNOWN_COINS.find(isNamedLike(token)).ticker }
}

const STUCK_LINE = 'Your bag is bigger than its pools. Most of it could not be sold.'

// Over this share of the money in its pools (in %), a bag can't be sold for anything near its
// listed value. Under it, a sale slips but the bag sells.
export const CANT_SELL_SHARE_ABOVE = 100

/**
 * The bag's share of the money in its pools, in % (the check-up's "bag" row), or null.
 * @param {Object} state A PetState
 */
export const bagShareOf = (state) => {
  const row = (state.vitals ?? []).find((vital) => vital.key === 'bag')
  const isKnown = row && row.verdict !== 'unknown' && Number.isFinite(row.value)

  return isKnown ? row.value : null
}

// A ghost's pools are nearly empty, so any bag is bigger than them: it is a ghost, not a stuck
// bag, and its sheet says so.
const isStuckState = (state) => {
  return state.stage !== STAGE.GHOST && (bagShareOf(state) ?? 0) > CANT_SELL_SHARE_ABOVE
}

// Why a pet likely can't be sold, first match wins.
const CANT_SELL_ROWS = [
  {
    kind: 'copycat',
    isMatch: (state) => Boolean(state.copycat),
    line: (state) => `Not the real ${ state.copycat.of }. Same name, different coin.`
  },
  { kind: 'stuck', isMatch: isStuckState, line: () => STUCK_LINE }
]

/**
 * Why a pet likely can't be sold, `{ kind, line }`, or null when nothing says so. A copycat
 * ("Not the real SOL. Same name, different coin.") or a bag over 100% of the money in its pools
 * ("Your bag is bigger than its pools. Most of it could not be sold.").
 * @param {Object} state A PetState, with `copycat` from cardOf
 */
export const cantSellOf = (state) => {
  const row = CANT_SELL_ROWS.find((candidate) => candidate.isMatch(state))

  return row ? { kind: row.kind, line: row.line(state) } : null
}

export const isCantSell = (state) => cantSellOf(state) !== null

// From this share of its pools (in %), the same line as the engine's stuck condition, the sheet
// says what one sale would fetch.
const SALE_LINE_FROM = CONDITION_LIMITS.stuckAbove

/**
 * What one sale of a big bag would fetch, for a bag that can be sold and is from 10% to 100% of
 * the money in its pools: `{ share, fetches, line }`, share and fetches in whole %, line "Sold in
 * one go, this bag would fetch about 78% of its listed value." Null otherwise. Uses the school's
 * usual pool (fetchShareOf), so it says "about".
 * @param {Object} state A PetState, with `copycat` from cardOf
 */
export const bagSaleOf = (state) => {
  const share = bagShareOf(state)
  const isBig = share !== null && share >= SALE_LINE_FROM && share <= CANT_SELL_SHARE_ABOVE
  if (!isBig || isCantSell(state)) return null

  // From the share as it prints, so the school's sums on "30% of its pools" give the same %.
  const shown = Math.round(share)
  const fetches = Math.round(fetchShareOf(shown / 100) * 100)

  return {
    share: shown,
    fetches,
    line: `Sold in one go, this bag would fetch about ${ fetches }% of its listed value.`
  }
}

// "plus 2 you likely can't sell", said beside the wallet's total. Null with none.
export const cantSellLineOf = (count) => {
  if (count === 0) return null

  return `plus ${ count } you likely can't sell`
}
