import { POPULAR_WALLET } from '@/app/lib/habitat/paths'
import { DAY } from '@/app/lib/format'

// The popular coins habitat: well-known Solana coins with live Coingecko data, so people see
// coins they know. The bags are pretend, sized like a small holder's, and given as token
// amounts so their worth moves with the live price. It is nobody's wallet: the list below takes
// the place of the wallet read, and everything after that is the same as for a real wallet.
// Every mint is the one Coingecko lists for the coin (its Solana platform entry, checked against
// the onchain token's coin id), pinned by coingecko/fixtures/popular-coins-dec9.json.

export { POPULAR_WALLET }

// What the screens say where the sample says "Sample habitat", and under the worth line.
export const POPULAR_TITLE = 'Popular coins: pretend bags, live prices'

export const POPULAR_WORTH_NOTE = 'The bags are pretend. The prices are live.'

// The bowl's badge: the USDC that pays for feeds is pretend too.
export const POPULAR_BOWL_LINE = 'Pretend USDC in the bowl'

// `heldDays` is how long the pretend bag has been held, counted back from today, so each pet
// keeps its age on any day: a baby, kids, adults and elders (pet/engine/thresholds.js).
// `hasMintAuthority` and `hasFreezeAuthority` were read from each mint account on Solana at
// POPULAR_AUTHORITIES_AT, pinned by coingecko/fixtures/popular-authorities-dec9.json. They are
// set when a token is made and rarely change, so the popular page has them even when token info
// and the mint check both fail (habitat/build.js).
export const POPULAR_COINS = [
  {
    symbol: 'SOL',
    coinId: 'wrapped-solana',
    mint: 'So11111111111111111111111111111111111111112',
    decimals: 9,
    amount: 12,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 400
  },
  {
    symbol: 'USDC',
    coinId: 'usd-coin',
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    decimals: 6,
    amount: 150,
    hasMintAuthority: true,
    hasFreezeAuthority: true,
    heldDays: 90
  },
  {
    symbol: 'JitoSOL',
    coinId: 'jito-staked-sol',
    mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
    decimals: 9,
    amount: 3,
    hasMintAuthority: true,
    hasFreezeAuthority: false,
    heldDays: 220
  },
  {
    symbol: 'JUP',
    coinId: 'jupiter-exchange-solana',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    amount: 2_500,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 120
  },
  {
    symbol: 'JTO',
    coinId: 'jito-governance-token',
    mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
    decimals: 9,
    amount: 800,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 20
  },
  {
    symbol: 'PYTH',
    coinId: 'pyth-network',
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    decimals: 6,
    amount: 5_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 60
  },
  {
    symbol: 'RAY',
    coinId: 'raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    amount: 150,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 300
  },
  {
    symbol: 'ORCA',
    coinId: 'orca',
    mint: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
    decimals: 6,
    amount: 60,
    hasMintAuthority: true,
    hasFreezeAuthority: false,
    heldDays: 45
  },
  {
    symbol: 'BONK',
    coinId: 'bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    amount: 60_000_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 365
  },
  {
    symbol: 'WIF',
    coinId: 'dogwifcoin',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    decimals: 6,
    amount: 1_500,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 150
  },
  {
    symbol: 'TRUMP',
    coinId: 'official-trump',
    mint: '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
    decimals: 6,
    amount: 400,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 12
  },
  {
    symbol: 'PENGU',
    coinId: 'pudgy-penguins',
    mint: '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv',
    decimals: 6,
    amount: 40_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 3
  },
  {
    symbol: 'FARTCOIN',
    coinId: 'fartcoin',
    mint: '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump',
    decimals: 6,
    amount: 3_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 25
  },
  {
    symbol: 'POPCAT',
    coinId: 'popcat',
    mint: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr',
    decimals: 9,
    amount: 2_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 75
  },
  {
    symbol: 'PUMP',
    coinId: 'pump-fun',
    mint: 'pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn',
    decimals: 6,
    amount: 120_000,
    hasMintAuthority: false,
    hasFreezeAuthority: false,
    heldDays: 2
  }
]

export const POPULAR_AUTHORITIES_AT = Date.parse('2026-12-09T18:59:24.653Z')

export const isPopularWallet = (wallet) => wallet === POPULAR_WALLET

const dayStartOf = (now) => Math.floor(now / DAY) * DAY

const holdingOf = (now) => ({ mint, decimals, amount, heldDays }) => ({
  address: mint,
  amount,
  decimals,
  valueUsd: null,
  listedValueUsd: null,
  acquiredAt: dayStartOf(now) - heldDays * DAY,
  tokenAccount: null,
  tokenProgram: null,
  pretend: true
})

/**
 * The pretend bags as wallet holdings, in place of the wallet read: no values yet (the habitat
 * prices them like any wallet's), and each purchase date `heldDays` before today's UTC start.
 * @param {number} now Unix ms
 */
export const popularHoldingsOf = (now) => POPULAR_COINS.map(holdingOf(now))

/**
 * The purchase dates by mint, in place of the purchase date lookups.
 * @param {number} now Unix ms
 * @returns {Map<string, number>}
 */
export const popularDatesOf = (now) => {
  return new Map(popularHoldingsOf(now).map((holding) => [holding.address, holding.acquiredAt]))
}
