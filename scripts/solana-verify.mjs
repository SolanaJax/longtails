// Hand-run check of the Solana builders against mainnet. Nothing is signed or sent: every
// transaction is only simulated with sigVerify off, as if the public wallet had signed it.
//
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./scripts/data-alias.mjs \
//     scripts/solana-verify.mjs
//
// Uses Helius when HELIUS_RPC_KEY is set, otherwise the public mainnet RPC (slow, rate limited).
// Calls go one at a time on purpose where they hit the public RPC or Jupiter's keyless limit.

import { address } from '@solana/kit'
import { associatedTokenAddress, tokenAccountOf } from '@/app/lib/solana/accounts'
import { usdCentsOf } from '@/app/lib/solana/amounts'
import { JUPITER_LIMITS, MINTS, PROGRAMS, programNameOf } from '@/app/lib/solana/constants'
import { buildFeedTransaction } from '@/app/lib/solana/feed'
import {
  feedTransactionProblem,
  layToRestTransactionProblem,
  sellTransactionProblem
} from '@/app/lib/solana/inspect'
import { buildUrlOf, fetchJupiterPrices } from '@/app/lib/solana/jupiter'
import { buildLayToRestTransaction } from '@/app/lib/solana/layToRest'
import { getRpc, sleep } from '@/app/lib/solana/rpc'
import { buildSellTransaction } from '@/app/lib/solana/sell'
import { checkSignatures } from '@/app/lib/solana/status'
import { simulate } from '@/app/lib/solana/transaction'

// A well-known public wallet with liquid tokens, spam tokens, frozen accounts and
// Token-2022 accounts holding withheld fees
const OWNER = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'

// Feeds: one the wallet holds, a Token-2022 token with a transfer fee, and one it does not hold
// yet, so the feed opens its account
const FEEDS = [
  { label: 'BONK', mint: BONK, usd: '1' },
  { label: 'BERN (Token-2022, transfer fee)', mint: 'CKfatsPMUf8SkiURsDXs7eK6GWb4Jsd6UDbs7twMCWxo', usd: '5' },
  { label: 'WIF (no account yet)', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', usd: '20' }
]

// Tokens this script knows are alive, so they never count as dead or unpriced
const KNOWN_LIVE = [BONK, MINTS.usdc]

// A valid signature that was never sent
const NEVER_SENT = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3' +
  'ZpRzrFmBV6UjKdiSZkQUW'

const DEAD_PER_PROGRAM = 2
const MAX_CHECKS = 25
const BATCH_CHECK_SIZE = 14
const CLASSIC_IN_BATCH = 8

const rpc = getRpc()

const heading = (text) => console.log(`\n=== ${ text } ===`)

const printLogs = (logs) => {
  const tail = (logs || []).slice(-12)
  tail.forEach((line) => console.log(`  | ${ line }`))
}

const isClosed = (value) => value === null || BigInt(value.lamports) === 0n

const amountAfter = (value) => value?.data?.parsed?.info?.tokenAmount?.uiAmountString ?? 'closed'

const verifySell = async ({ mint, fraction, label }) => {
  heading(`Sell ${ fraction * 100 }% of ${ label } into USDC`)

  const { transaction, quote } = await buildSellTransaction({ owner: OWNER, mint, fraction })
  console.log('quote', quote)
  const browserProblem = await sellTransactionProblem(transaction, { owner: OWNER, mint, quote })
  console.log('browser check:', browserProblem ?? 'passes')

  const [classic, extended, usdc] = await Promise.all([
    associatedTokenAddress({ owner: OWNER, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner: OWNER, mint, program: PROGRAMS.token2022 }),
    associatedTokenAddress({ owner: OWNER, mint: MINTS.usdc, program: PROGRAMS.token })
  ])

  const watched = [classic, extended, usdc]
  const before = await rpc
    .getMultipleAccounts(watched.map((item) => address(item)), { encoding: 'jsonParsed' })
    .send()

  const [classicBefore, extendedBefore, usdcBefore] = before.value
  const result = await simulate(rpc, transaction, watched)
  const [classicAfter, extendedAfter, usdcAfter] = result.accounts
  const usesClassic = Boolean(classicBefore)

  console.log('simulation error:', result.error ?? 'none')
  console.log('compute units:', result.unitsConsumed)
  console.log(
    `${ label } before -> after:`,
    amountAfter(usesClassic ? classicBefore : extendedBefore),
    '->',
    amountAfter(usesClassic ? classicAfter : extendedAfter)
  )

  console.log(
    'USDC before -> after:',
    amountAfter(usdcBefore),
    '->',
    amountAfter(usdcAfter)
  )

  printLogs(result.logs)
}

// A feed is checked the same way as the app does it: the builder's own test run, then the
// browser check, then one more simulation here that prints the balances it moved.
const verifyFeed = async ({ mint, usd, label }) => {
  heading(`Feed $${ usd } of ${ label }`)

  const { transaction, quote } = await buildFeedTransaction({
    owner: OWNER,
    mint,
    usdCents: usdCentsOf(usd)
  })

  console.log('quote', quote)
  const browserProblem = await feedTransactionProblem(transaction, {
    owner: OWNER,
    mint,
    usd,
    quote
  })

  console.log('browser check:', browserProblem ?? 'passes')

  const [classic, extended, usdc] = await Promise.all([
    associatedTokenAddress({ owner: OWNER, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner: OWNER, mint, program: PROGRAMS.token2022 }),
    associatedTokenAddress({ owner: OWNER, mint: MINTS.usdc, program: PROGRAMS.token })
  ])

  const watched = [classic, extended, usdc]
  const result = await simulate(rpc, transaction, watched)
  const [classicAfter, extendedAfter, usdcAfter] = result.accounts

  console.log('simulation error:', result.error ?? 'none')
  console.log(`${ label } after:`, amountAfter(classicAfter ?? extendedAfter))
  console.log('USDC after:', amountAfter(usdcAfter))
}

// Every feed refusal must be a plain sentence too.
const verifyFeedRefusals = async () => {
  heading('Feed refusals')

  const cases = [
    { label: 'wrapped SOL', mint: MINTS.wrappedSol, usd: '1' },
    { label: 'USDC', mint: MINTS.usdc, usd: '1' },
    { label: '$0.49', mint: BONK, usd: '0.49' },
    { label: '$500.01', mint: BONK, usd: '500.01' },
    { label: 'a wallet address as the token', mint: OWNER, usd: '1' }
  ]

  for (const item of cases) {
    const request = { owner: OWNER, mint: item.mint, usdCents: usdCentsOf(item.usd) }
    const answer = await buildFeedTransaction(request)
      .then(() => 'built (unexpected)')
      .catch((error) => `${ error.plain ? 'plain' : 'NOT PLAIN' }: ${ error.message }`)

    console.log(`${ item.label } -> ${ answer }`)
  }
}

const scanWallet = async () => {
  const programs = [PROGRAMS.token, PROGRAMS.token2022]
  const accounts = []

  for (const program of programs) {
    const { value } = await rpc
      .getTokenAccountsByOwner(
        address(OWNER),
        { programId: address(program) },
        { encoding: 'jsonParsed' }
      )
      .send()

    accounts.push(...value.map((item) => tokenAccountOf(item.pubkey, item.account)))
  }

  return accounts.filter(Boolean)
}

const routeOf = async (account) => {
  const url = buildUrlOf({
    inputMint: account.mint,
    outputMint: MINTS.usdc,
    amount: account.amount,
    taker: OWNER,
    slippageBps: 100
  })

  const response = await fetch(url)
  const body = await response.json().catch(() => ({}))
  await sleep(JUPITER_LIMITS.gapMsKeyless)

  return response.ok && body.swapInstruction ? body : null
}

const isPlainCandidate = (account) => account.state === 'initialized' &&
  account.amount > 0n &&
  account.withheldFees === 0n &&
  !account.isNative

const isOrdinary = (account) => isPlainCandidate(account) && !KNOWN_LIVE.includes(account.mint)

const candidatesOf = (accounts, program) => accounts
  .filter((account) => account.program === program)
  .filter(isPlainCandidate)
  .slice(0, MAX_CHECKS)

// Dead for this script means Jupiter cannot price it at all. One batched call, and no
// Coingecko calls, so this script does not eat into the keyless Coingecko limit.
const findDead = async (accounts, program) => {
  const candidates = candidatesOf(accounts, program)
  const prices = await fetchJupiterPrices(candidates.map((account) => account.mint))

  return candidates
    .filter((account) => !prices.has(account.mint))
    .slice(0, DEAD_PER_PROGRAM)
}

const findSellable = async (accounts, program) => {
  for (const account of candidatesOf(accounts, program)) {
    const route = await routeOf(account)
    const lowImpact = route && Number(route.priceImpactPct) < 0.1
    if (lowImpact) return account
  }

  return null
}

// valueUsd 0 stands for "the route proved this one dead". The builder still checks Jupiter.
const holdingOf = (account) => ({
  address: account.mint,
  amount: 0,
  valueUsd: 0,
  acquiredAt: null,
  tokenAccount: account.address,
  tokenProgram: programNameOf(account.program)
})

const verifyLayToRest = async (accounts) => {
  heading('Lay to rest: find dead tokens (Jupiter cannot price them)')

  const deadClassic = await findDead(accounts, PROGRAMS.token)
  const deadExtended = await findDead(accounts, PROGRAMS.token2022)
  const dead = [...deadClassic, ...deadExtended]

  dead.forEach((account) => {
    const program = account.program === PROGRAMS.token2022 ? 'Token-2022' : 'Token'
    console.log(`dead ${ program } mint ${ account.mint } account ${ account.address }`)
  })

  const isUnpriced = (account) => isOrdinary(account) && !dead.includes(account)
  const frozen = accounts.find((account) => account.state === 'frozen')
  const withheld = accounts.find((account) => account.withheldFees > 0n)
  const liquid = accounts.find((account) => account.mint === BONK)
  const usdc = accounts.find((account) => account.mint === MINTS.usdc)
  const unpriced = accounts.find(isUnpriced)

  const shouldSkip = [frozen, withheld, usdc].filter(Boolean)

  // Expected: dead ones burned; frozen, withheld fees, USDC, a $7000 value, an unknown value
  // and BONK passed off as worthless (Jupiter still prices it) all left alone.
  const holdings = [
    ...[...dead, ...shouldSkip].map(holdingOf),
    { ...holdingOf(liquid), valueUsd: 7000 },
    ...(unpriced ? [{ ...holdingOf(unpriced), valueUsd: null }] : [])
  ]

  const lyingHoldings = [{ ...holdingOf(liquid), valueUsd: 0 }]

  heading('Lay to rest: build and simulate')

  const result = await buildLayToRestTransaction({ owner: OWNER, holdings })
  console.log('rent back:', result.rentSol, 'SOL, network fees:', result.networkFeeSol, 'SOL')
  console.log('skipped:', result.skipped)

  const lying = await buildLayToRestTransaction({ owner: OWNER, holdings: lyingHoldings })
  console.log('\nBONK passed off as worthless:', lying.transactions.length, 'transactions,')
  console.log('skipped:', lying.skipped.map((item) => item.reason))

  for (const [index, item] of result.transactions.entries()) {
    const closed = item.holdings.map((holding) => holding.tokenAccount)
    const simulated = await simulate(rpc, item.transaction, [...closed, OWNER])
    const ownerAfter = simulated.accounts.at(-1)
    const browserCheck = layToRestTransactionProblem(item.transaction, {
      owner: OWNER,
      holdings: item.holdings
    })

    console.log(`\ntransaction ${ index + 1 }:`, item.holdings)
    console.log('browser check:', browserCheck ?? 'passes')
    console.log('simulation error:', simulated.error ?? 'none')
    console.log('compute units:', simulated.unitsConsumed)
    console.log('token accounts after:', simulated.accounts.slice(0, -1).map(amountAfter))
    console.log('owner lamports after:', ownerAfter?.lamports?.toString())
    printLogs(simulated.logs)
  }
}

// Many accounts at once, to see the builder split them over several transactions. Simulation
// only, so these tokens are not checked for value.
const verifyBatching = async (accounts) => {
  heading(`Lay to rest batching: ${ BATCH_CHECK_SIZE } accounts at once`)

  const picked = accounts.filter(isOrdinary)
  const mixed = [
    ...picked
      .filter((account) => account.program === PROGRAMS.token)
      .slice(0, CLASSIC_IN_BATCH),
    ...picked
      .filter((account) => account.program === PROGRAMS.token2022)
      .slice(0, BATCH_CHECK_SIZE - CLASSIC_IN_BATCH)
  ]

  const result = await buildLayToRestTransaction({ owner: OWNER, holdings: mixed.map(holdingOf) })
  console.log('transactions:', result.transactions.length, 'skipped:', result.skipped.length)

  for (const [index, item] of result.transactions.entries()) {
    const closed = item.holdings.map((holding) => holding.tokenAccount)
    const simulated = await simulate(rpc, item.transaction, closed)
    const bytes = Buffer.from(item.transaction, 'base64').length
    const allClosed = simulated.accounts.every(isClosed)

    console.log(
      `transaction ${ index + 1 }: ${ item.holdings.length } accounts, ${ bytes } bytes,`,
      `error ${ JSON.stringify(simulated.error) }, all closed ${ allClosed }`
    )
  }
}

// Every refusal must be a plain sentence, never a crash or an upstream message.
const verifyRefusals = async (accounts) => {
  heading('Sell refusals')

  const frozen = accounts.find((account) => account.state === 'frozen')
  const cases = [
    { label: 'USDC', mint: MINTS.usdc, fraction: 1 },
    { label: 'wrapped SOL', mint: MINTS.wrappedSol, fraction: 1 },
    { label: 'a dust balance (1 base unit of JUP)', mint: JUP, fraction: 1 },
    { label: 'a wallet address as the token', mint: OWNER, fraction: 1 },
    { label: '30%', mint: BONK, fraction: 0.3 },
    ...(frozen ? [{ label: 'a frozen account', mint: frozen.mint, fraction: 1 }] : [])
  ]

  for (const item of cases) {
    const request = { owner: OWNER, mint: item.mint, fraction: item.fraction }
    const answer = await buildSellTransaction(request)
      .then(() => 'built (unexpected)')
      .catch((error) => `${ error.plain ? 'plain' : 'NOT PLAIN' }: ${ error.message }`)

    console.log(`${ item.label } -> ${ answer }`)
  }
}

const outcomeOf = async (signature, lastValidBlockHeight) => {
  const [result] = await checkSignatures({ signatures: [signature], lastValidBlockHeight })

  return result.outcome
}

const verifyStatus = async () => {
  heading('Transaction status')

  const [[recent], blockHeight] = await Promise.all([
    rpc.getSignaturesForAddress(address(OWNER), { limit: 1 }).send(),
    rpc.getBlockHeight({ commitment: 'confirmed' }).send()
  ])

  const landed = await outcomeOf(recent.signature, null)
  const old = await outcomeOf(NEVER_SENT, blockHeight - 200n)
  const fresh = await outcomeOf(NEVER_SENT, blockHeight + 150n)

  console.log('a real past transaction:', landed, recent.err ? '(it failed on chain)' : '')
  console.log('never sent, blockhash ran out:', old)
  console.log('never sent, blockhash still valid:', fresh)
}

const main = async () => {
  const { value: ownerBefore } = await rpc.getBalance(address(OWNER)).send()
  console.log('owner lamports before:', ownerBefore.toString())

  await verifySell({ mint: BONK, fraction: 0.25, label: 'BONK' })

  const printRefusal = (error) => console.log('refused:', error.message, error.details ?? '')

  for (const feed of FEEDS) {
    await verifyFeed(feed).catch(printRefusal)
  }

  await verifyFeedRefusals()
  await verifyStatus()

  const accounts = await scanWallet()
  console.log(`\ntoken accounts found: ${ accounts.length }`)

  // A live route can be refused by the safety checks. Print why and go on with the rest.
  const sellable2022 = await findSellable(accounts, PROGRAMS.token2022)
  if (sellable2022) {
    await verifySell({ mint: sellable2022.mint, fraction: 1, label: 'a Token-2022 token' })
      .catch((error) => console.log('refused:', error.message, error.details ?? ''))
  }

  await verifyRefusals(accounts)
  await verifyLayToRest(accounts)
  await verifyBatching(accounts)
}

main().catch((error) => {
  console.error('FAILED', error.message, error.details ?? '')
  process.exitCode = 1
})
