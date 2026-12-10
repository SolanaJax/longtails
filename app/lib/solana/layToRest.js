import { address, createNoopSigner, isOffCurveAddress } from '@solana/kit'
import { getBurnCheckedInstruction, getCloseAccountInstruction } from '@solana-program/token'
import { fetchParsedAccounts, mintOf, tokenAccountOf } from '@/app/lib/solana/accounts'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { lamportsToSol, toUiAmount } from '@/app/lib/solana/amounts'
import {
  FEE_LIMITS,
  LAY_TO_REST_LIMITS,
  NEVER_BURN_MINTS,
  NEVER_TOUCH_MINTS,
  TOKEN_PROGRAM_BY_NAME,
  programNameOf
} from '@/app/lib/solana/constants'
import { plainError } from '@/app/lib/solana/errors'
import { fetchJupiterPrices } from '@/app/lib/solana/jupiter'
import { getRpc } from '@/app/lib/solana/rpc'
import {
  allProblems,
  firstProblem,
  isNumber,
  splitBy
} from '@/app/lib/solana/rules'
import {
  buildMessage,
  computeUnitLimitFor,
  fitsInOneTransaction,
  lamportsIn,
  networkFeeLamports,
  simulate,
  toBase64
} from '@/app/lib/solana/transaction'

const MAX_ACCOUNTS_PER_CALL = 100

const isOptionalAddress = (value) => value === null ||
  value === undefined ||
  isSolanaAddress(value)

const isKnownProgramName = (name) => name === null ||
  name === undefined ||
  Boolean(TOKEN_PROGRAM_BY_NAME[name])

const hasDuplicateMints = (holdings) => {
  const mints = new Set(holdings.map((h) => h.address))

  return mints.size !== holdings.length
}

const REQUEST_CHECKS = [
  {
    problem: 'That wallet address does not look right.',
    fails: ({ owner }) => !isSolanaAddress(owner)
  },
  {
    problem: 'Pick at least one token to lay to rest.',
    fails: ({ holdings }) => !Array.isArray(holdings) || holdings.length === 0
  },
  {
    problem: `Lay at most ${ LAY_TO_REST_LIMITS.maxHoldings } tokens to rest at a time.`,
    fails: ({ holdings }) => holdings.length > LAY_TO_REST_LIMITS.maxHoldings
  },
  {
    problem: 'One of the token addresses does not look right.',
    fails: ({ holdings }) => !holdings.every((h) => isSolanaAddress(h?.address))
  },
  {
    problem: 'One of the token account addresses does not look right.',
    fails: ({ holdings }) => !holdings.every((h) => isOptionalAddress(h.tokenAccount))
  },
  {
    problem: 'One of the tokens has an unknown token program.',
    fails: ({ holdings }) => !holdings.every((h) => isKnownProgramName(h.tokenProgram))
  },
  {
    problem: 'The same token was passed twice.',
    fails: ({ holdings }) => hasDuplicateMints(holdings)
  }
]

export const layToRestRequestProblem = (request) => firstProblem(REQUEST_CHECKS, request)

const hasBalance = ({ account }) => account.amount > 0n

const hasMintDetails = ({ mintInfo }) => {
  return mintInfo.mintAuthority !== undefined && typeof mintInfo.supply === 'bigint'
}

// A mint whose authority is a program address belongs to a program: pool shares, lending and
// vault receipts, staked SOL, bridged tokens. Those can be worth a lot with no market at all.
const isProgramControlled = ({ mintInfo }) => {
  const authority = mintInfo.mintAuthority

  return isSolanaAddress(authority) && isOffCurveAddress(authority)
}

// Holding a big share of all of a token is unusual for an airdropped or abandoned coin.
const holdsLargeShare = ({ account, mintInfo }) => {
  const percent = BigInt(LAY_TO_REST_LIMITS.maxSupplyPercent)

  return account.amount * 100n >= mintInfo.supply * percent
}

// First matching row wins. Each row is a reason the account cannot be burned and closed safely.
const SKIP_RULES = [
  {
    problem: 'This token account is already closed.',
    fails: ({ account }) => !account
  },
  {
    problem: 'Wrapped SOL is never burned here. Unwrap it in your wallet instead.',
    fails: ({ holding, account }) => account.isNative ||
      NEVER_TOUCH_MINTS.includes(holding.address) ||
      NEVER_TOUCH_MINTS.includes(account.mint)
  },
  {
    problem: 'USDC is never burned here.',
    fails: ({ holding, account }) => NEVER_BURN_MINTS.includes(holding.address) ||
      NEVER_BURN_MINTS.includes(account.mint)
  },
  {
    problem: 'This token account belongs to another wallet.',
    fails: ({ account }, owner) => account.owner !== owner
  },
  {
    problem: 'This token account holds a different token.',
    fails: ({ holding, account }) => account.mint !== holding.address
  },
  {
    problem: 'This token account uses a different token program than expected.',
    fails: ({ holding, account }) => Boolean(holding.tokenProgram) &&
      TOKEN_PROGRAM_BY_NAME[holding.tokenProgram] !== account.program
  },
  {
    problem: 'This account is frozen, so it cannot be burned or closed.',
    fails: ({ account }) => account.state !== 'initialized'
  },
  {
    problem: 'Another wallet controls closing this account.',
    fails: ({ account }, owner) => Boolean(account.closeAuthority) &&
      account.closeAuthority !== owner
  },
  {
    problem: 'This account still holds transfer fees owed to the token creator, so it cannot ' +
      'be closed yet.',
    fails: ({ account }) => account.withheldFees > 0n
  },
  {
    problem: 'We could not read the transfer fees this account holds, so it is left alone.',
    fails: ({ account }) => account.withheldFees !== 0n
  },
  {
    problem: 'This account uses confidential transfers, which this app cannot close.',
    fails: ({ account }) => account.hasConfidentialTransfers
  },
  {
    problem: 'The token no longer exists, so its balance cannot be burned.',
    fails: (candidate) => hasBalance(candidate) && !candidate.mintInfo
  },
  {
    problem: 'The token creator paused this token, so it cannot be burned right now.',
    fails: (candidate) => hasBalance(candidate) && candidate.mintInfo.paused
  },
  {
    problem: 'We could not read who controls this token or how much of it exists, so it is ' +
      'left alone.',
    fails: (candidate) => hasBalance(candidate) && !hasMintDetails(candidate)
  },
  {
    problem: 'A program controls this token, like a pool share, a vault receipt or a bridged ' +
      'token, so it may still be worth something. It is left alone.',
    fails: (candidate) => hasBalance(candidate) && isProgramControlled(candidate)
  },
  {
    problem: `You hold ${ LAY_TO_REST_LIMITS.maxSupplyPercent }% or more of all of this token, ` +
      'so it may be worth more than its price shows. It is left alone.',
    fails: (candidate) => hasBalance(candidate) && holdsLargeShare(candidate)
  },
  {
    problem: 'This looks like an NFT or a collectible, so it is left alone.',
    fails: ({ account }) => account.decimals === 0
  },
  {
    problem: 'We could not check what this token is worth, so it is left alone.',
    fails: ({ holding }) => !isNumber(holding.valueUsd)
  },
  {
    problem: `This token is still worth more than $${ LAY_TO_REST_LIMITS.maxValueUsd }. ` +
      'Sell it instead of burning it.',
    fails: ({ holding }) => holding.valueUsd > LAY_TO_REST_LIMITS.maxValueUsd
  }
]

export const skipReasonOf = (candidate, owner) => firstProblem(SKIP_RULES, candidate, owner)

const skippedOf = ({ holding, tokenAccount }, reason) => ({
  mint: holding.address,
  tokenAccount,
  reason
})

const STILL_TRADES = 'Jupiter still finds a market for this token, so it is not burned. Try ' +
  'selling it instead.'

// Coingecko may not index every pool. Jupiter's price is a second opinion from another source:
// a token it prices with real liquidity, or at more than the cap for this balance, is alive.
export const marketSkipReasonOf = ({ account }, prices) => {
  const price = prices.get(account.mint)
  if (!price) return null

  const tokens = Number(toUiAmount(account.amount, account.decimals))
  const valueUsd = tokens * price.usdPrice
  const liquid = price.liquidity >= LAY_TO_REST_LIMITS.maxLiquidityUsd
  const worthSelling = valueUsd > LAY_TO_REST_LIMITS.maxValueUsd

  return liquid || worthSelling
    ? STILL_TRADES
    : null
}

const withMarketCheck = async ({ ready, skipped }) => {
  if (ready.length === 0) return { ready, skipped }

  const mints = [...new Set(ready.map((candidate) => candidate.account.mint))]
  const prices = await fetchJupiterPrices(mints)
  const reasonOf = (candidate) => marketSkipReasonOf(candidate, prices)
  const checked = splitBy(ready, reasonOf, skippedOf)

  return { ready: checked.ready, skipped: [...skipped, ...checked.skipped] }
}

export const sortCandidates = (candidates, owner) => {
  const reasonOf = (candidate) => skipReasonOf(candidate, owner)

  return splitBy(candidates, reasonOf, skippedOf)
}

/**
 * Burn the whole balance, then close the account so its rent goes back to the owner.
 * An empty account only needs the close.
 */
export const layToRestInstructions = ({ account }, owner) => {
  const config = { programAddress: address(account.program) }
  const authority = createNoopSigner(address(owner))
  const burn = getBurnCheckedInstruction(
    {
      account: address(account.address),
      mint: address(account.mint),
      authority,
      amount: account.amount,
      decimals: account.decimals
    },
    config
  )

  const close = getCloseAccountInstruction(
    {
      account: address(account.address),
      destination: address(owner),
      owner: authority
    },
    config
  )

  return account.amount > 0n
    ? [burn, close]
    : [close]
}

// Greedy packing in the given order. `fits` says whether a group still makes one transaction.
export const batchCandidates = (candidates, fits, maxPerBatch) => {
  const batches = []
  let current = []

  candidates.forEach((candidate) => {
    const next = [...current, candidate]
    const room = next.length <= maxPerBatch && fits(next)

    if (room) {
      current = next
      return
    }

    if (current.length > 0) batches.push(current)
    current = [candidate]
  })

  if (current.length > 0) batches.push(current)

  return batches
}

const holdingSummaryOf = ({ holding, account }) => ({
  mint: holding.address,
  tokenAccount: account.address,
  tokenProgram: programNameOf(account.program),
  burnAmount: account.amount.toString(),
  burnUiAmount: toUiAmount(account.amount, account.decimals),
  rentLamports: account.lamports.toString()
})

const sumOf = (values) => values.reduce((total, value) => total + value, 0n)

const chunksOf = (items, size) => Array.from(
  { length: Math.ceil(items.length / size) },
  (_, index) => items.slice(index * size, index * size + size)
)

// The loops that call the network go one call at a time on purpose: the public RPC limits how
// many requests a visitor may send at once.
const fetchManyParsed = async (rpc, addresses) => {
  const chunks = chunksOf(addresses, MAX_ACCOUNTS_PER_CALL)
  const results = []

  for (const chunk of chunks) {
    results.push(...await fetchParsedAccounts(rpc, chunk))
  }

  return new Map(addresses.map((item, index) => [item, results[index]]))
}

const hasTokenAccount = (holding) => Boolean(holding.tokenAccount)

// Only the one named token account of each holding. A holding without one came from a wallet
// read that did not see the accounts, so it is never widened to every account of its token.
const resolveTargets = (holdings) => {
  const targets = holdings
    .filter(hasTokenAccount)
    .map((holding) => ({ holding, tokenAccount: holding.tokenAccount }))

  const unique = new Map(targets.map((target) => [target.tokenAccount, target]))

  return [...unique.values()]
}

const NO_TOKEN_ACCOUNT = 'We could not read this wallet\'s token account for this token, so it ' +
  'is left alone.'

const readCandidates = async (rpc, targets) => {
  const tokenAccounts = targets.map((target) => target.tokenAccount)
  const mints = [...new Set(targets.map((target) => target.holding.address))]
  const values = await fetchManyParsed(rpc, [...tokenAccounts, ...mints])

  return targets.map((target) => ({
    ...target,
    account: tokenAccountOf(target.tokenAccount, values.get(target.tokenAccount)),
    mintInfo: mintOf(target.holding.address, values.get(target.holding.address))
  }))
}

const messageFor = (batch, owner, blockhash, computeUnitLimit) => buildMessage({
  feePayer: owner,
  instructions: batch.flatMap((candidate) => layToRestInstructions(candidate, owner)),
  blockhash,
  computeUnitLimit,
  computeUnitPrice: FEE_LIMITS.layToRestComputeUnitPrice
})

// Test runs and size checks only need a blockhash of the right size: the network swaps in its
// own when it test-runs (replaceRecentBlockhash). These bytes are never handed out.
const SIZING_BLOCKHASH = {
  blockhash: '11111111111111111111111111111111',
  lastValidBlockHeight: 0n
}

// Used both when the network says no and when the run's effect is not what we planned.
const TEST_RUN_REFUSED = 'A test run of burning and closing this account did not go as ' +
  'planned, so it is left alone.'

// A failing batch is split up so one bad account does not block the others. Accounts that pass
// on their own after a split each get their own transaction.
export const testBatches = async (rpc, batches, owner, blockhash) => {
  const passed = []
  const skipped = []

  for (const batch of batches) {
    const result = await simulate(rpc, toBase64(messageFor(batch, owner, blockhash)))

    if (result.ok) {
      passed.push({ batch, unitsConsumed: result.unitsConsumed })
      continue
    }

    if (batch.length === 1) {
      skipped.push(skippedOf(batch[0], TEST_RUN_REFUSED))
      continue
    }

    const singles = await testBatches(rpc, batch.map((candidate) => [candidate]), owner, blockhash)
    passed.push(...singles.passed)
    skipped.push(...singles.skipped)
  }

  return { passed, skipped }
}

const isOpen = (value) => value !== null && value !== undefined && lamportsIn(value) > 0n

// A closed account comes back as null. One left out of the answer is not proof it closed.
const showsEveryAccount = ({ tokenAccountsAfter, tokenAccountCount }) => {
  return tokenAccountsAfter.length === tokenAccountCount && !tokenAccountsAfter.includes(undefined)
}

const CLOSE_EFFECT_CHECKS = [
  {
    problem: 'the test run did not show every account',
    fails: (effect) => !showsEveryAccount(effect)
  },
  {
    problem: 'a token account is still open',
    fails: ({ tokenAccountsAfter }) => tokenAccountsAfter.some(isOpen)
  },
  {
    problem: 'the deposit does not come back to the owner',
    fails: ({ ownerBefore, ownerAfter, rentLamports, feeLamports }) => {
      const received = ownerAfter - ownerBefore
      const expected = rentLamports - feeLamports

      return received < expected
    }
  }
]

/**
 * What the final test run must show before a burn reaches the wallet: every listed token
 * account is closed and the owner got the deposits back, less the fee. Lamports are bigint.
 * @returns {string[]} problems, empty when the run matches the plan
 */
export const closeEffectProblemsOf = (effect) => allProblems(CLOSE_EFFECT_CHECKS, effect)

// The exact bytes the wallet gets are test-run once more and their effect is checked. A batch
// that fails here is left out, never handed out unchecked.
const transactionOf = async (rpc, { batch, unitsConsumed }, { owner, blockhash, ownerBefore }) => {
  const computeUnitLimit = computeUnitLimitFor(unitsConsumed)
  const message = messageFor(batch, owner, blockhash, computeUnitLimit)
  const transaction = toBase64(message)
  const tokenAccounts = batch.map((candidate) => candidate.account.address)
  const rentLamports = sumOf(batch.map((candidate) => candidate.account.lamports))
  const fee = networkFeeLamports({
    computeUnitLimit,
    computeUnitPrice: FEE_LIMITS.layToRestComputeUnitPrice
  })

  const result = await simulate(rpc, transaction, [owner, ...tokenAccounts])
  const [ownerAfter, ...tokenAccountsAfter] = result.accounts
  const problems = result.ok
    ? closeEffectProblemsOf({
        ownerBefore,
        ownerAfter: lamportsIn(ownerAfter),
        tokenAccountsAfter,
        tokenAccountCount: tokenAccounts.length,
        rentLamports,
        feeLamports: fee
      })
    : ['test run failed']

  if (problems.length > 0) {
    return { skipped: batch.map((candidate) => skippedOf(candidate, TEST_RUN_REFUSED)) }
  }

  return {
    transaction,
    holdings: batch.map(holdingSummaryOf),
    rentLamports: rentLamports.toString(),
    networkFeeLamports: fee.toString()
  }
}

const finalTransactions = async (rpc, passed, context) => {
  const transactions = []
  const skipped = []

  for (const item of passed) {
    const built = await transactionOf(rpc, item, context)

    if (built.skipped) skipped.push(...built.skipped)
    else transactions.push(built)
  }

  return { transactions, skipped }
}

const resultOf = ({ transactions, skipped, lastValidBlockHeight = null }) => {
  const rent = sumOf(transactions.map((item) => BigInt(item.rentLamports)))
  const fees = sumOf(transactions.map((item) => BigInt(item.networkFeeLamports)))

  return {
    transactions,
    skipped,
    rentLamports: rent.toString(),
    rentSol: lamportsToSol(rent),
    networkFeeLamports: fees.toString(),
    networkFeeSol: lamportsToSol(fees),
    lastValidBlockHeight
  }
}

// A plan with nothing to burn, for when every ghost was ruled out before building.
export const emptyPlanOf = (skipped) => resultOf({ transactions: [], skipped })

/**
 * Builds unsigned transactions that burn each holding's full balance and close its token
 * account, so the rent SOL goes back to the owner. Only the holdings passed in are touched.
 * Each holding needs a known `valueUsd`. Jupiter's prices are checked as a second opinion, and
 * each transaction is test-run against mainnet, with its effect checked, before it is returned.
 * @param {{ owner: string, holdings: import('@/app/lib/pet/contract').Holding[] }} input
 */
export const buildLayToRestTransaction = async ({ owner, holdings }) => {
  const problem = layToRestRequestProblem({ owner, holdings })
  if (problem) throw plainError(problem)

  const rpc = getRpc()
  const targets = resolveTargets(holdings)
  const candidates = await readCandidates(rpc, targets)
  const { ready, skipped } = await withMarketCheck(sortCandidates(candidates, owner))

  const hasNoAccount = (holding) => !targets.some((target) => target.holding === holding)
  const holdingsWithoutAccounts = holdings
    .filter(hasNoAccount)
    .map((holding) => ({ mint: holding.address, tokenAccount: null, reason: NO_TOKEN_ACCOUNT }))

  const allSkipped = [...holdingsWithoutAccounts, ...skipped]
  if (ready.length === 0) return emptyPlanOf(allSkipped)

  const fits = (batch) => fitsInOneTransaction(messageFor(batch, owner, SIZING_BLOCKHASH))
  const batches = batchCandidates(ready, fits, LAY_TO_REST_LIMITS.maxHoldingsPerTransaction)
  const tested = await testBatches(rpc, batches, owner, SIZING_BLOCKHASH)

  // The real blockhash is read only now, after the slow test runs, so the plan has as much of
  // its minute left as possible. The final run tests the exact bytes that are returned.
  const [{ value: blockhash }, { value: ownerBefore }] = await Promise.all([
    rpc.getLatestBlockhash({ commitment: 'confirmed' }).send(),
    rpc.getBalance(address(owner), { commitment: 'confirmed' }).send()
  ])

  const final = await finalTransactions(rpc, tested.passed, { owner, blockhash, ownerBefore })

  return resultOf({
    transactions: final.transactions,
    skipped: [...allSkipped, ...tested.skipped, ...final.skipped],
    lastValidBlockHeight: blockhash.lastValidBlockHeight.toString()
  })
}
