import { address } from '@solana/kit'
import {
  associatedTokenAddress,
  fetchParsedAccounts,
  mintOf,
  tokenAccountOf
} from '@/app/lib/solana/accounts'
import { isSolanaAddress } from '@/app/lib/solana/address'
import {
  fractionOf,
  isSellFraction,
  lamportsToSol,
  toUiAmount,
  trimZeros
} from '@/app/lib/solana/amounts'
import {
  MINTS,
  NEVER_TOUCH_MINTS,
  PROGRAMS,
  SELL_LIMITS,
  USDC_DECIMALS
} from '@/app/lib/solana/constants'
import { plainError } from '@/app/lib/solana/errors'
import {
  fetchJupiterBuild,
  priceImpactPercentOf,
  problemsOfBuild,
  routeLabelsOf
} from '@/app/lib/solana/jupiter'
import { getRpc } from '@/app/lib/solana/rpc'
import { firstProblem } from '@/app/lib/solana/rules'
import { runSwap, swapEffectProblemsOf } from '@/app/lib/solana/swapRun'
import { lamportsIn, toBase64, tokenAmountIn } from '@/app/lib/solana/transaction'

export { newAccountsRentOf, otherSolCostOf } from '@/app/lib/solana/swapRun'

const isWholeNumber = (value) => Number.isInteger(value)

const REQUEST_CHECKS = [
  {
    problem: 'That wallet address does not look right.',
    fails: ({ owner }) => !isSolanaAddress(owner)
  },
  {
    problem: 'That token address does not look right.',
    fails: ({ mint }) => !isSolanaAddress(mint)
  },
  {
    problem: 'SOL itself is never sold here.',
    fails: ({ mint }) => NEVER_TOUCH_MINTS.includes(mint)
  },
  {
    problem: 'USDC is the food bowl, so it is never sold here.',
    fails: ({ mint }) => mint === MINTS.usdc
  },
  {
    problem: 'You can sell 25%, 50% or all of a token.',
    fails: ({ fraction }) => !isSellFraction(fraction)
  },
  {
    problem: `Slippage must be a whole number from 1 to ${ SELL_LIMITS.maxSlippageBps } bps.`,
    fails: ({ slippageBps }) => !isWholeNumber(slippageBps) ||
      slippageBps < 1 ||
      slippageBps > SELL_LIMITS.maxSlippageBps
  }
]

export const sellRequestProblem = (request) => firstProblem(REQUEST_CHECKS, request)

const SOURCE_CHECKS = [
  {
    problem: 'This wallet has no main token account for this token.',
    fails: (account) => !account
  },
  {
    problem: 'This token account belongs to another wallet.',
    fails: (account, { owner }) => account.owner !== owner
  },
  {
    problem: 'This token account holds a different token.',
    fails: (account, { mint }) => account.mint !== mint
  },
  {
    problem: 'This account is frozen, so it cannot be sold.',
    fails: (account) => account.state === 'frozen'
  },
  {
    problem: 'This wallet holds none of this token.',
    fails: (account) => account.amount === 0n
  }
]

export const sourceAccountProblem = (account, request) => {
  return firstProblem(SOURCE_CHECKS, account, request)
}

// Some Token-2022 tokens (tokenized stocks, for example) show a scaled amount in wallets. The
// RPC already gives the scaled balance, so a share of it matches what the wallet shows.
export const displayAmountOf = (rawAmount, source) => {
  const raw = BigInt(rawAmount)
  const plain = toUiAmount(source.amount, source.decimals)
  const scaled = source.uiAmountString
  const isScaled = Boolean(scaled) && scaled !== plain

  if (!isScaled) return toUiAmount(raw, source.decimals)
  if (raw === source.amount) return scaled

  const share = Number(scaled) * Number(raw) / Number(source.amount)

  return trimZeros(share.toFixed(source.decimals))
}

/**
 * Everything the UI shows before the user signs. Raw amounts are strings in base units, the
 * Ui amounts are decimal strings for people.
 */
export const quoteOf = ({
  build,
  mint,
  fraction,
  source,
  fee,
  createsUsdcAccount,
  newAccounts = 0,
  newAccountsRent = 0n,
  otherSolCost = 0n,
  elsewhere = null
}) => {
  const priceImpactPct = priceImpactPercentOf(build)

  return {
    mint,
    fraction,
    outputMint: MINTS.usdc,
    outputSymbol: 'USDC',
    inAmount: build.inAmount,
    inUiAmount: displayAmountOf(build.inAmount, source),
    outAmount: build.outAmount,
    outUiAmount: toUiAmount(build.outAmount, USDC_DECIMALS),
    minimumReceived: build.otherAmountThreshold,
    minimumReceivedUi: toUiAmount(build.otherAmountThreshold, USDC_DECIMALS),
    priceImpactPct,
    priceImpactWarning: priceImpactPct >= SELL_LIMITS.warnPriceImpactPct,
    slippageBps: Number(build.slippageBps),
    route: routeLabelsOf(build),
    createsUsdcAccount,
    newAccounts,
    newAccountsRentLamports: newAccountsRent.toString(),
    newAccountsRentSol: lamportsToSol(newAccountsRent),
    otherSolCostLamports: otherSolCost.toString(),
    otherSolCostSol: lamportsToSol(otherSolCost),
    networkFeeLamports: fee.toString(),
    networkFeeSol: lamportsToSol(fee),
    elsewhereAmount: elsewhere === null ? null : elsewhere.toString(),
    elsewhereUiAmount: elsewhere === null ? null : displayAmountOf(elsewhere, source)
  }
}

// What the owner holds of this token outside the main account that is sold from. Null when
// the RPC did not answer, so the screen never says "all of it" on a guess.
const elsewhereAmountOf = async (rpc, { owner, mint, source }) => {
  try {
    const { value } = await rpc
      .getTokenAccountsByOwner(address(owner), { mint: address(mint) }, { encoding: 'jsonParsed' })
      .send()

    const others = value
      .filter((item) => item.pubkey !== source.address)
      .map((item) => tokenAmountIn(item.account))

    return others.reduce((total, amount) => total + amount, 0n)
  } catch {
    return null
  }
}

// Jupiter spends from the owner's associated token account, so that is the balance that counts.
// Both possible addresses are read in one call because the mint's program is not known yet.
// The owner's SOL and USDC are read too, to compare with the final test run.
const readAccounts = async (rpc, { owner, mint, target }) => {
  const [classicAddress, extendedAddress] = await Promise.all([
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token2022 })
  ])

  const [
    mintValue,
    classicValue,
    extendedValue,
    targetValue,
    ownerValue
  ] = await fetchParsedAccounts(rpc, [
    mint,
    classicAddress,
    extendedAddress,
    target,
    owner
  ])

  const mintInfo = mintOf(mint, mintValue)
  if (!mintInfo) throw plainError('That address is not a token.')

  const usesToken2022 = mintInfo.program === PROGRAMS.token2022
  const source = usesToken2022
    ? tokenAccountOf(extendedAddress, extendedValue)
    : tokenAccountOf(classicAddress, classicValue)

  return {
    source,
    hasUsdcAccount: Boolean(targetValue),
    before: {
      source: source?.amount ?? 0n,
      target: tokenAmountIn(targetValue),
      ownerLamports: lamportsIn(ownerValue)
    }
  }
}

const SALE_WORDS = {
  spent: 'tokens sold do not match the quote',
  received: 'USDC received is below the minimum',
  tooManyAccounts: `This sale would open more than ${ SELL_LIMITS.maxNewAccounts } new token ` +
    'accounts in your wallet, so it was not prepared. Try another amount.'
}

/**
 * What the final test run must show before a sale reaches the wallet, see swapEffectProblemsOf.
 * @returns {string[]} problems, empty when the run matches the quote
 */
export const saleEffectProblemsOf = (effect) => swapEffectProblemsOf(effect, SALE_WORDS)

const NO_PRICE_IMPACT = 'Jupiter did not say how much this sale would move the price, so ' +
  'nothing was sent to your wallet. Please try again.'

// Why the price impact stops this sale, or null when it is known and small enough.
export const priceImpactProblemOf = (build) => {
  const impact = priceImpactPercentOf(build)
  if (impact === null) return NO_PRICE_IMPACT

  return impact > SELL_LIMITS.maxPriceImpactPct
    ? `Selling this much would move the price by ${ impact.toFixed(1) }%. Try a smaller trim.`
    : null
}

const routeOf = async (request) => {
  const build = await fetchJupiterBuild(request)
  const problems = problemsOfBuild(build, request)

  if (problems.length > 0) {
    throw plainError(
      'Jupiter sent back a route this app does not trust, so nothing was sent to your wallet.',
      { problems }
    )
  }

  const impactProblem = priceImpactProblemOf(build)
  if (impactProblem) throw plainError(impactProblem)

  return build
}

/**
 * Builds an unsigned sale of part or all of the owner's main token account into USDC.
 * The transaction was test-run against mainnet before it is returned.
 * @param {{ owner: string, mint: string, fraction: 0.25|0.5|1, slippageBps?: number }} input
 * @returns {Promise<{ transaction: string, lastValidBlockHeight: string, quote: Object }>}
 */
export const buildSellTransaction = async ({
  owner,
  mint,
  fraction,
  slippageBps = SELL_LIMITS.defaultSlippageBps
}) => {
  const problem = sellRequestProblem({ owner, mint, fraction, slippageBps })
  if (problem) throw plainError(problem)

  const rpc = getRpc()
  const target = await associatedTokenAddress({
    owner,
    mint: MINTS.usdc,
    program: PROGRAMS.token
  })

  const { source, hasUsdcAccount, before } = await readAccounts(rpc, { owner, mint, target })
  const sourceProblem = sourceAccountProblem(source, { owner, mint })
  if (sourceProblem) throw plainError(sourceProblem)

  // Read while Jupiter and the test runs work. It never fails the sale, see elsewhereAmountOf.
  const elsewhere = elsewhereAmountOf(rpc, { owner, mint, source })

  const amount = fractionOf(source.amount, fraction)
  if (amount === 0n) throw plainError('That share of this token is too small to sell.')

  const build = await routeOf({
    owner,
    taker: owner,
    inputMint: mint,
    outputMint: MINTS.usdc,
    amount,
    slippageBps,
    source: source.address,
    target
  })

  const run = await runSwap({
    rpc,
    owner,
    build,
    source: source.address,
    target,
    before,
    amount,
    words: SALE_WORDS
  })

  const { message, blockhash, fee } = run

  return {
    transaction: toBase64(message),
    lastValidBlockHeight: blockhash.lastValidBlockHeight.toString(),
    quote: quoteOf({
      build,
      mint,
      fraction,
      source,
      fee,
      createsUsdcAccount: !hasUsdcAccount,
      newAccountsRent: run.newAccountsRent,
      newAccounts: run.newAccounts,
      otherSolCost: run.otherSolCost,
      elsewhere: await elsewhere
    })
  }
}
