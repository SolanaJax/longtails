import { createCache } from '@/app/lib/coingecko/cache'
import { orNull } from '@/app/lib/coingecko/client'
import { BALANCES_PER_PAGE } from '@/app/lib/coingecko/config'
import { fetchWalletBalances } from '@/app/lib/coingecko/endpoints'
import { getTokenPrices } from '@/app/lib/coingecko/snapshots'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { acquiredAtIfKnown, acquiredAtOf } from '@/app/lib/holdings/acquired'
import {
  TOKEN_PROGRAMS,
  balancesOf,
  capToLiquidity,
  combineHoldings,
  holdingsFromAccounts,
  holdingsFromBalances,
  withNativeSol
} from '@/app/lib/holdings/parse'
import { rpcCall } from '@/app/lib/holdings/rpc'

// Matches SPEC 1 and 5.2: at most 20 living pets per wallet, by value.
export const MAX_LIVING_PETS = 20

// Spam-heavy wallets can hold hundreds of tokens. Pricing stops here so one wallet cannot
// use up the keyless rate limit.
const MAX_PRICED = 300

// How sure we are of a holding's purchase date. 'loading' means the lookup has not finished.
export const ACQUIRED = {
  known: 'known',
  loading: 'loading',
  unknown: 'unknown'
}

// A wallet's token accounts change rarely, so the habitat re-reads them every few minutes, or
// right away when the page asks for it (after a sell or a lay to rest).
const HOLDINGS_TTL_MS = 3 * 60_000
const MAX_WALLETS = 100

// The balances endpoint lists 100 holdings a page, those with a value first, most valuable
// first. Holdings whose bag is bigger than the token's pools come after them with no value but
// with a price, spread over every page to the end (pages 5 to 12 of a wallet with 1,112).
// So all pages are read, up to this many, and the same kind of token always gets the same
// treatment.
const BALANCE_PAGES = 15

const WALLET_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export const isWalletAddress = (value) => typeof value === 'string' && WALLET_PATTERN.test(value)

const tokenAccountsOf = async (wallet, tokenProgram) => {
  const result = await rpcCall('getTokenAccountsByOwner', [
    wallet,
    { programId: TOKEN_PROGRAMS[tokenProgram] },
    { encoding: 'jsonParsed' }
  ])

  return holdingsFromAccounts(result?.value, tokenProgram)
}

const fromRpc = async (wallet) => {
  const [classic, token2022, balance] = await Promise.all([
    tokenAccountsOf(wallet, 'token'),
    tokenAccountsOf(wallet, 'token-2022'),
    rpcCall('getBalance', [wallet])
  ])

  return withNativeSol(combineHoldings([...classic, ...token2022]), balance?.value)
}

const pageCountOf = (body) => {
  const total = Number(body?.data?.attributes?.total_holdings)
  const rows = balancesOf(body).length
  if (rows < BALANCES_PER_PAGE) return 1

  const pages = Number.isFinite(total)
    ? Math.ceil(total / BALANCES_PER_PAGE)
    : BALANCE_PAGES

  return Math.min(BALANCE_PAGES, pages)
}

// [2, 3, ... count]: the pages after the first.
const laterPages = (count) => {
  return Array.from({ length: Math.max(0, count - 1) }, (_, index) => index + 2)
}

// Analyst only. The first page says how many holdings there are; the other pages go out
// together. A page that fails is left out.
const fromCoingecko = async (wallet) => {
  const first = await fetchWalletBalances(wallet, { page: 1 })
  const pages = laterPages(pageCountOf(first.body))
  const rest = await Promise.all(pages.map((page) => orNull(fetchWalletBalances(wallet, { page }))))
  const answered = [first, ...rest].filter(Boolean)

  return combineHoldings(answered.flatMap((response) => holdingsFromBalances(response.body)))
}

// `market` is anything with priceUsd and liquidityUsd: a price lookup or a snapshot.
// `valueUsd` is capped at the other side of the token's pools, about half their money, since a
// sale cannot take out more.
// `listedValueUsd` is amount times the listed price, before that cap.
const withValue = (holding, market) => {
  const priceUsd = market?.priceUsd
  if (priceUsd === null || priceUsd === undefined) return holding

  const listedValueUsd = holding.amount * priceUsd

  return {
    ...holding,
    valueUsd: capToLiquidity(listedValueUsd, market.liquidityUsd),
    listedValueUsd
  }
}

// The RPC knows every token account and the freshest amounts. Coingecko knows the price.
// Use both when we can.
const merge = (rpcHoldings, coingeckoHoldings) => {
  const byMint = new Map(rpcHoldings.map((holding) => [holding.address, holding]))

  for (const { market, ...holding } of coingeckoHoldings) {
    const base = byMint.get(holding.address) ?? holding
    byMint.set(holding.address, withValue(base, market))
  }

  return [...byMint.values()]
}

const needsPrice = (holding) => holding.valueUsd === null && holding.amount > 0

// Empty accounts are worth 0 without asking anyone. The rest get one batched price lookup.
const fillMissingValues = async (holdings) => {
  const toPrice = holdings
    .filter(needsPrice)
    .slice(0, MAX_PRICED)
    .map((holding) => holding.address)

  const prices = await orNull(getTokenPrices(toPrice)) ?? new Map()

  return holdings.map((holding) => {
    if (holding.amount === 0) return { ...holding, valueUsd: 0 }
    if (!needsPrice(holding)) return holding

    return withValue(holding, prices.get(holding.address))
  })
}

const byValue = (a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1)

const readFromSources = async (walletAddress) => {
  const [rpcHoldings, coingeckoHoldings] = await Promise.all([
    orNull(fromRpc(walletAddress)),
    orNull(fromCoingecko(walletAddress))
  ])

  if (!rpcHoldings && !coingeckoHoldings) throw new Error('Could not load this wallet')

  return merge(rpcHoldings ?? [], coingeckoHoldings ?? []).sort(byValue)
}

const recentReads = createCache({ maxEntries: MAX_WALLETS })

const readAndStamp = async (walletAddress) => {
  const holdings = await readFromSources(walletAddress)

  return { holdings, readAt: Date.now() }
}

/**
 * Every fungible token in the wallet with its amount, most valuable first where a value is
 * known. Only the Analyst plan knows values here (from Coingecko balances); otherwise
 * valueUsd is null and the habitat prices tokens itself, in waves. Kept for a few minutes per
 * wallet. `fresh: true` reads again. A read that fails is not kept.
 * Throws only when the address is not valid or no source answered.
 * @param {string} walletAddress
 * @param {{ fresh?: boolean }} [options]
 * @returns {Promise<{ holdings: import('@/app/lib/pet/contract').Holding[], readAt: number }>}
 */
export const readHoldings = (walletAddress, { fresh = false } = {}) => {
  if (!isWalletAddress(walletAddress)) {
    return Promise.reject(new Error('Not a Solana wallet address'))
  }

  return recentReads.remember(
    walletAddress,
    HOLDINGS_TTL_MS,
    () => readAndStamp(walletAddress),
    { fresh }
  )
}

// For tests: forget every wallet read.
export const resetHoldings = () => recentReads.clear()

const hasValue = (holding) => (holding.valueUsd ?? 0) > 0

const addAcquiredAt = async (wallet, holdings) => {
  const living = holdings.filter(hasValue).slice(0, MAX_LIVING_PETS)
  const dates = await Promise.all(living.map((holding) => acquiredAtOf(wallet, holding)))
  const byMint = new Map(living.map((holding, index) => [holding.address, dates[index]]))

  return holdings.map((holding) => ({
    ...holding,
    acquiredAt: byMint.get(holding.address) ?? null
  }))
}

/**
 * Every fungible token in the wallet, most valuable first, including empty and dead ones.
 * Native SOL is listed under the wrapped SOL mint. NFTs (0 decimals) are left out.
 * Always reads the wallet again (and refreshes what readHoldings keeps), so it suits
 * anything that moves tokens. Prices up to MAX_PRICED tokens.
 * `acquiredAt` is filled for the MAX_LIVING_PETS most valuable holdings only. Pass
 * `withAcquiredAt: false` to skip that walk and answer sooner; acquiredAt is then null and
 * acquiredAtOf() can fill it later, from the same cache.
 * Throws only when the address is not valid or no source answered.
 * @param {string} walletAddress
 * @param {{ withAcquiredAt?: boolean }} [options]
 * @returns {Promise<import('@/app/lib/pet/contract').Holding[]>}
 */
export const getHoldings = async (walletAddress, { withAcquiredAt = true } = {}) => {
  const { holdings } = await readHoldings(walletAddress, { fresh: true })
  const valued = await fillMissingValues(holdings)
  const sorted = [...valued].sort(byValue)
  if (!withAcquiredAt) return sorted

  return addAcquiredAt(walletAddress, sorted)
}

/**
 * Sets valueUsd from the snapshot price where there is one, capped at the other side of the
 * token's pools (capToLiquidity). Pure.
 * @param {import('@/app/lib/pet/contract').Holding[]} holdings
 * @param {import('@/app/lib/pet/contract').TokenSnapshot[]} snapshots
 */
export const fillValues = (holdings, snapshots) => {
  const byMint = new Map((snapshots ?? []).map((snapshot) => [snapshot.address, snapshot]))

  return holdings.map((holding) => withValue(holding, byMint.get(holding.address)))
}

const isUsdc = (holding) => holding.address === USDC

/**
 * The food bowl: the wallet's USDC in dollars, one USDC to the dollar, since a feed spends USDC.
 * 0 when the wallet holds none, null when its amount is not a number. Pure.
 * @param {import('@/app/lib/pet/contract').Holding[]} holdings
 * @returns {number|null}
 */
export const bowlUsdOf = (holdings) => {
  const usdc = (holdings ?? []).filter(isUsdc)
  if (usdc.length === 0) return 0

  const amounts = usdc.map((holding) => holding.amount)
  if (!amounts.every(Number.isFinite)) return null

  return amounts.reduce((total, amount) => total + amount, 0)
}

export { acquiredAtIfKnown, acquiredAtOf, capToLiquidity }
