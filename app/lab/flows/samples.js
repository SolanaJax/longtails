// Sample results of /api/sell and /api/lay-to-rest, shaped like the real ones, so the money
// screens can be checked without a wallet. Not real accounts.

export const SAMPLE_QUOTE = {
  mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  fraction: 0.5,
  outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  outputSymbol: 'USDC',
  inUiAmount: '198793485.27668',
  outUiAmount: '388.388227',
  minimumReceivedUi: '384.504345',
  priceImpactPct: 0.3873,
  priceImpactWarning: false,
  slippageBps: 100,
  route: ['Whirlpool', 'Meteora DLMM'],
  createsUsdcAccount: false,
  newAccounts: 0,
  newAccountsRentLamports: '0',
  newAccountsRentSol: '0',
  otherSolCostLamports: '0',
  otherSolCostSol: '0',
  networkFeeSol: '0.000006886',
  elsewhereAmount: '0',
  elsewhereUiAmount: '0'
}

export const SAMPLE_WARNING_QUOTE = {
  ...SAMPLE_QUOTE,
  fraction: 1,
  inUiAmount: '9200000',
  outUiAmount: '41.2',
  minimumReceivedUi: '40.79',
  priceImpactPct: 6.4,
  priceImpactWarning: true,
  route: ['Raydium CPMM'],
  createsUsdcAccount: true,
  newAccounts: 3,
  newAccountsRentLamports: '6117840',
  newAccountsRentSol: '0.00611784',
  elsewhereAmount: '25000000000',
  elsewhereUiAmount: '250000'
}

// A first sale on PumpSwap, which opens an account for the wallet, as seen in a live test run.
export const SAMPLE_EXCHANGE_ACCOUNT_QUOTE = {
  ...SAMPLE_QUOTE,
  fraction: 1,
  route: ['Pump.fun Amm'],
  otherSolCostLamports: '1346200',
  otherSolCostSol: '0.0013462'
}

// A $1 feed of BONK into an account the wallet already has, from a live test run.
export const SAMPLE_FEED_QUOTE = {
  mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  usd: '1.00',
  inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  inputSymbol: 'USDC',
  inAmount: '1000000',
  inUiAmount: '1',
  outAmount: '57348300810',
  outUiAmount: '573483.0081',
  minimumReceived: '56774817802',
  minimumReceivedUi: '567748.17802',
  outputDecimals: 5,
  pricePerTokenUsd: 0.0000017437308270267477,
  priceImpactPct: 0,
  priceImpactWarning: false,
  slippageBps: 100,
  route: ['Hadron', 'Raydium CLMM', 'Whirlpool'],
  transferFeeBps: 0,
  opensTokenAccount: false,
  newAccounts: 0,
  newAccountsRentLamports: '0',
  newAccountsRentSol: '0',
  otherSolCostLamports: '0',
  otherSolCostSol: '0',
  networkFeeLamports: '6569',
  networkFeeSol: '0.000006569',
  testRunReceived: '57348300810'
}

// A first feed of a Token-2022 token with a transfer fee and a thin pool: every warning at once.
export const SAMPLE_FEED_WARNING_QUOTE = {
  ...SAMPLE_FEED_QUOTE,
  mint: 'CKfatsPMUf8SkiURsDXs7eK6GWb4Jsd6UDbs7twMCWxo',
  usd: '5.00',
  inAmount: '5000000',
  inUiAmount: '5',
  outAmount: '700000000',
  outUiAmount: '7000',
  minimumReceived: '693000000',
  minimumReceivedUi: '6930',
  pricePerTokenUsd: 5 / 7000,
  priceImpactPct: 11.8,
  priceImpactWarning: true,
  route: ['BisonFi', 'FluxBeam'],
  transferFeeBps: 420,
  opensTokenAccount: true,
  newAccounts: 1,
  newAccountsRentLamports: '2074080',
  newAccountsRentSol: '0.00207408',
  otherSolCostLamports: '1346200',
  otherSolCostSol: '0.0013462',
  testRunReceived: '700000000'
}

export const SAMPLE_SIGNATURE = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnb' +
  'JLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW'

export const SELL_OUTCOMES = [
  'confirmed',
  'failed',
  'expired',
  'unknown'
]

const RENT_LAMPORTS = '2039280'

// Sample tokens have 6 decimals, so the raw amount is the shown amount times 1,000,000.
const burnOf = (mint, tokenAccount, burnUiAmount) => ({
  mint,
  tokenAccount,
  tokenProgram: 'token',
  burnAmount: String(Math.round(Number(burnUiAmount) * 1e6)),
  burnUiAmount,
  rentLamports: RENT_LAMPORTS
})

const skippedOf = (mint, tokenAccount, reason) => ({ mint, tokenAccount, reason })

const TOKENS = {
  SampleGhost1: { name: 'Dusty Dog', symbol: 'DUSTY' },
  SampleGhost2: { name: 'Gone Fishing', symbol: 'GONE' },
  SampleGhost3: { name: null, symbol: null },
  SampleGhost4: { name: 'Faded Frog', symbol: 'FADED' },
  SampleGhost5: { name: 'Frozen Pond', symbol: 'FROZE' },
  SampleGhost6: { name: 'Last Light', symbol: 'LAST' },
  SampleGhost7: { name: 'Empty Nest', symbol: 'NEST' },
  SampleGhost8: { name: 'Still Kicking', symbol: 'KICK' },
  SampleGhost9: { name: 'Pool Share', symbol: 'LP' }
}

// The reasons are the words the server sends.
export const SAMPLE_PLAN = {
  transactions: [
    {
      holdings: [
        burnOf('SampleGhost1', 'SampleAccount1', '66'),
        burnOf('SampleGhost2', 'SampleAccount2', '1250000'),
        burnOf('SampleGhost3', 'SampleAccount3', '0.0042'),
        burnOf('SampleGhost7', 'SampleAccount7', '0')
      ],
      rentLamports: '8157120',
      networkFeeLamports: '6000'
    }
  ],
  skipped: [
    skippedOf(
      'SampleGhost4',
      'SampleAccount4',
      'Jupiter still finds a market for this token, so it is not burned. Try selling it instead.'
    ),
    skippedOf(
      'SampleGhost5',
      'SampleAccount5',
      'This account is frozen, so it cannot be burned or closed.'
    ),
    skippedOf(
      'SampleGhost8',
      'SampleAccount8',
      'This token is still worth more than $1. Sell it instead of burning it.'
    ),
    skippedOf(
      'SampleGhost9',
      'SampleAccount9',
      'A program controls this token, like a pool share, a vault receipt or a bridged token, ' +
        'so it may still be worth something. It is left alone.'
    )
  ],
  rentLamports: '8157120',
  rentSol: '0.00815712',
  networkFeeLamports: '6000',
  networkFeeSol: '0.000006',
  lastValidBlockHeight: '300000000',
  tokens: TOKENS,
  perRun: 40,
  more: true
}

// Two wallet asks: the first went through, the person said no to the second.
export const SAMPLE_RESULTS = [
  {
    holdings: SAMPLE_PLAN.transactions[0].holdings,
    tokens: TOKENS,
    outcome: 'confirmed',
    signature: SAMPLE_SIGNATURE
  },
  {
    holdings: [burnOf('SampleGhost6', 'SampleAccount6', '12')],
    tokens: TOKENS,
    outcome: 'notSent',
    message: 'You said no in your wallet, so nothing was sent.'
  }
]
