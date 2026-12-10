export const CHAIN = 'solana:mainnet'

// The code on errors the wallet hook throws before the wallet is asked anything
export const WALLET_NOT_ASKED = 'WALLET_NOT_ASKED'

export const PROGRAMS = {
  token: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  token2022: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
  associatedToken: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
  computeBudget: 'ComputeBudget111111111111111111111111111111',
  system: '11111111111111111111111111111111',
  jupiter: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'
}

// Holding.tokenProgram uses these names
export const TOKEN_PROGRAM_BY_NAME = {
  'token': PROGRAMS.token,
  'token-2022': PROGRAMS.token2022
}

export const programNameOf = (program) => (program === PROGRAMS.token2022 ? 'token-2022' : 'token')

export const MINTS = {
  usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  wrappedSol: 'So11111111111111111111111111111111111111112',
  wrappedSol2022: '9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP'
}

export const USDC_DECIMALS = 6

export const NEVER_TOUCH_MINTS = [
  MINTS.wrappedSol,
  MINTS.wrappedSol2022
]

export const NEVER_BURN_MINTS = [
  ...NEVER_TOUCH_MINTS,
  MINTS.usdc
]

// A signed transaction from the server builders is only offered for this long. Blockhashes
// last about 60 to 90 seconds, and the wallet still needs time to show and send it.
export const QUOTE_LIFETIME_MS = 45_000

// The one table of sale sizes. The API takes a percent, the builders a fraction.
export const SELL_SHARES = [
  { percent: 25, fraction: 0.25 },
  { percent: 50, fraction: 0.5 },
  { percent: 100, fraction: 1 }
]

export const SELL_FRACTIONS = SELL_SHARES.map((share) => share.fraction)

export const SELL_LIMITS = {
  defaultSlippageBps: 100,
  maxSlippageBps: 500,
  warnPriceImpactPct: 5,
  maxPriceImpactPct: 30,

  // SOL a sale may spend past the network fee and new token accounts, for example an account an
  // exchange opens for the wallet on its first sale there. Shown on the quote above the second.
  maxOtherSolLamports: 2_000_000n,
  showOtherSolAboveLamports: 100_000n,
  maxNewAccounts: 4,
  maxRentPerNewAccountLamports: 2_500_000n
}

// A feed buys a pet's token with USDC from the wallet, one signed swap at a time. Price impact
// and SOL use the same limits as a sale, see SELL_LIMITS.
export const FEED_LIMITS = {
  minUsdCents: 50n,
  maxUsdCents: 50_000n,
  slippageBps: 100,
  choicesUsd: [1, 5, 20]
}

// Stablecoins a feed does not buy: buying a dollar with a dollar is not feeding a pet. Checked by
// address, from Jupiter's verified list.
export const STABLE_MINTS = [
  MINTS.usdc,
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  'USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA',
  '2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH',
  'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB',
  'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr'
]

export const JUPITER_LIMITS = {
  gapMsKeyless: 2_100,
  gapMsWithKey: 200,
  maxWaitMs: 20_000,
  timeoutMs: 15_000,
  pricesPerCall: 50
}

// First byte of the compute budget instructions this app reads or writes
export const COMPUTE_BUDGET_ACTION = {
  setLimit: 2,
  setPrice: 3
}

export const LAMPORTS_PER_SIGNATURE = 5_000n

// Compute unit prices are in micro-lamports
export const MICRO_LAMPORTS_PER_LAMPORT = 1_000_000n

export const FEE_LIMITS = {
  minComputeUnitPrice: 10_000n,
  maxPriorityFeeLamports: 1_000_000n,
  layToRestComputeUnitPrice: 50_000n,
  maxComputeUnitLimit: 1_400_000,
  computeUnitMargin: 1.2,
  minComputeUnitLimit: 20_000
}

// maxLiquidityUsd is the line for Jupiter's liquidity number. It stays at the engine's old ghost
// line ($500) after that doubled to $1,000 to count both sides of a pool: a lower line here only
// makes burning stricter, and burning is final.
export const LAY_TO_REST_LIMITS = {
  maxHoldings: 40,
  maxHoldingsPerTransaction: 10,
  maxValueUsd: 1,
  maxLiquidityUsd: 500,
  maxSupplyPercent: 10,
  deadCheckMs: 15_000
}
