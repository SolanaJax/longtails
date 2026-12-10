import { bothSidesOf, num } from '@/app/lib/coingecko/parse'

export const WSOL = 'So11111111111111111111111111111111111111112'

export const TOKEN_PROGRAMS = {
  token: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'token-2022': 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
}

const LAMPORTS_PER_SOL = 1_000_000_000
const SOL_DECIMALS = 9

const isKnown = (value) => value !== null && value !== undefined

// A sale into a pool can take out at most the other side of it: about half the money in the
// token's pools. So a bag's value is capped there. Without this, a spam token with a $300 pool
// and a made-up price tops the wallet.
export const SALE_SIDE_OF_POOLS = 0.5

export const capToLiquidity = (valueUsd, liquidityUsd) => {
  if (!isKnown(valueUsd) || !isKnown(liquidityUsd)) return valueUsd ?? null

  return Math.min(valueUsd, liquidityUsd * SALE_SIDE_OF_POOLS)
}

// Tokens with 0 decimals are NFTs, or close enough that a pet makes no sense.
const isFungible = (holding) => holding.decimals > 0

const accountOf = (entry, tokenProgram) => {
  const info = entry?.account?.data?.parsed?.info
  const tokenAmount = info?.tokenAmount
  if (!info?.mint || !tokenAmount) return null

  return {
    address: info.mint,
    amount: num(tokenAmount.uiAmountString) ?? 0,
    decimals: num(tokenAmount.decimals) ?? 0,
    valueUsd: null,
    listedValueUsd: null,
    acquiredAt: null,
    tokenAccount: entry.pubkey,
    tokenProgram
  }
}

const sumOrNull = (a, b) => {
  if (a === null && b === null) return null

  return (a ?? 0) + (b ?? 0)
}

// A wallet can hold one mint in several accounts. Amounts add up and the biggest
// account is the one named on the holding.
export const combineHoldings = (holdings) => {
  const byMint = new Map()

  for (const holding of holdings) {
    const current = byMint.get(holding.address)

    if (!current) {
      byMint.set(holding.address, { ...holding })
      continue
    }

    const bigger = holding.amount > current.amount
      ? holding
      : current

    byMint.set(holding.address, {
      ...bigger,
      amount: current.amount + holding.amount,
      valueUsd: sumOrNull(current.valueUsd, holding.valueUsd),
      listedValueUsd: sumOrNull(current.listedValueUsd ?? null, holding.listedValueUsd ?? null)
    })
  }

  return [...byMint.values()]
}

/**
 * getTokenAccountsByOwner (jsonParsed) results for one token program => holdings.
 * @param {object[]} accounts
 * @param {'token'|'token-2022'} tokenProgram
 */
export const holdingsFromAccounts = (accounts, tokenProgram) => {
  return (accounts ?? [])
    .map((entry) => accountOf(entry, tokenProgram))
    .filter(Boolean)
    .filter(isFungible)
}

const isWrappedSol = (holding) => holding.address === WSOL

const isNotWrappedSol = (holding) => !isWrappedSol(holding)

// Native SOL is listed under the wrapped SOL mint, merged with any wrapped SOL accounts.
// The merged holding has no single token account, so tokenAccount and tokenProgram are null.
export const withNativeSol = (holdings, lamports) => {
  const sol = num(lamports) ?? 0
  const wrapped = holdings.filter(isWrappedSol)
  const others = holdings.filter(isNotWrappedSol)
  const wrappedAmount = wrapped.reduce((total, holding) => total + holding.amount, 0)
  const amount = sol / LAMPORTS_PER_SOL + wrappedAmount

  if (amount === 0 && wrapped.length === 0) return others

  const native = {
    address: WSOL,
    amount,
    decimals: SOL_DECIMALS,
    valueUsd: null,
    listedValueUsd: null,
    acquiredAt: null,
    tokenAccount: null,
    tokenProgram: null
  }

  return [native, ...others]
}

const balanceAmount = (balance) => {
  const amount = num(balance.balance)
  if (amount !== null) return amount

  const raw = num(balance.balance_raw)
  const decimals = num(balance.decimals)
  if (raw === null || decimals === null) return 0

  return raw / 10 ** decimals
}

const balanceOf = (balance) => {
  const isNative = balance.token_type === 'native'
  const liquidityUsd = bothSidesOf(num(balance.total_reserve_in_usd))

  return {
    address: isNative
      ? WSOL
      : balance.address,
    amount: balanceAmount(balance),
    decimals: isNative
      ? SOL_DECIMALS
      : num(balance.decimals) ?? 0,
    valueUsd: capToLiquidity(num(balance.value_usd), liquidityUsd),
    listedValueUsd: num(balance.value_usd),
    acquiredAt: null,
    tokenAccount: null,
    tokenProgram: null,
    market: {
      priceUsd: num(balance.price_usd),
      liquidityUsd
    }
  }
}

const isSolanaBalance = (balance) => {
  const hasAddress = Boolean(balance?.address) || balance?.token_type === 'native'

  return balance?.network === 'solana' && hasAddress
}

/**
 * Coingecko /onchain/wallets/{address}/balances => holdings on Solana. Each one also carries
 * `market` (price and liquidity), which getHoldings uses and then drops.
 * @param {object} body
 */
// The raw balance rows of a wallet balances answer.
export const balancesOf = (body) => body?.data?.attributes?.balances ?? []

export const holdingsFromBalances = (body) => {
  const balances = balancesOf(body)
    .filter(isSolanaBalance)
    .map(balanceOf)
    .filter(isFungible)

  return combineHoldings(balances)
}
