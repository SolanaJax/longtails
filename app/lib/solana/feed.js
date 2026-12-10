import {
  associatedTokenAddress,
  fetchParsedAccounts,
  mintOf,
  tokenAccountOf
} from '@/app/lib/solana/accounts'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { centsText, lamportsToSol, toUiAmount, USDC_PER_CENT } from '@/app/lib/solana/amounts'
import {
  FEED_LIMITS,
  MINTS,
  NEVER_TOUCH_MINTS,
  PROGRAMS,
  SELL_LIMITS,
  STABLE_MINTS,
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
import { displayAmountOf } from '@/app/lib/solana/sell'
import { runSwap, swapEffectProblemsOf } from '@/app/lib/solana/swapRun'
import { lamportsIn, toBase64 } from '@/app/lib/solana/transaction'

// Feeding a pet: one swap from the owner's USDC (the "food bowl") into the pet's token, built
// and test-run here, signed in the owner's own wallet. The mirror of sell.js.

const { minUsdCents, maxUsdCents } = FEED_LIMITS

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
    problem: 'SOL cannot be bought here. A feed buys the pet\'s own token.',
    fails: ({ mint }) => NEVER_TOUCH_MINTS.includes(mint)
  },
  {
    problem: 'Stablecoins are what the bowl holds, so a feed cannot buy them.',
    fails: ({ mint }) => STABLE_MINTS.includes(mint)
  },
  {
    problem: 'A feed needs an amount in dollars, like 5 or 2.50.',
    fails: ({ usdCents }) => typeof usdCents !== 'bigint'
  },
  {
    problem: `A feed is at least $${ centsText(minUsdCents) }.`,
    fails: ({ usdCents }) => usdCents < minUsdCents
  },
  {
    problem: `A feed is at most $${ centsText(maxUsdCents) }.`,
    fails: ({ usdCents }) => usdCents > maxUsdCents
  }
]

export const feedRequestProblem = (request) => firstProblem(REQUEST_CHECKS, request)

const MINT_CHECKS = [
  {
    problem: 'That address is not a token.',
    fails: (mint) => !mint
  },
  {
    problem: 'This token is paused by its issuer, so it cannot be bought right now.',
    fails: (mint) => mint.paused
  },
  {
    problem: 'New accounts for this token start frozen, so it cannot be bought here.',
    fails: (mint) => mint.startsFrozen
  },
  {
    problem: 'This token cannot be moved between wallets, so it cannot be bought here.',
    fails: (mint) => mint.nonTransferable
  }
]

export const feedMintProblem = (mint) => firstProblem(MINT_CHECKS, mint)

// Rounded down to the cent, so the bowl never reads as fuller than it is.
const bowlText = (usdcAmount) => centsText(usdcAmount / USDC_PER_CENT)

const BOWL_CHECKS = [
  {
    problem: () => 'Your bowl is empty. Trim a pet or add USDC to your wallet to fill it.',
    fails: (bowl) => !bowl || bowl.amount === 0n
  },
  {
    problem: () => 'Your USDC account is frozen, so it cannot pay for a feed.',
    fails: (bowl) => bowl.state === 'frozen'
  },
  {
    problem: (bowl) => `Your bowl only has $${ bowlText(bowl.amount) }.`,
    fails: (bowl, { amount }) => bowl.amount < amount
  }
]

/**
 * Why the owner's USDC account cannot pay for this feed, or null when it can.
 * @param {Object|null} bowl from tokenAccountOf, the owner's USDC account
 * @param {{ amount: bigint }} request the USDC base units to spend
 */
export const bowlProblem = (bowl, request) => {
  const failing = BOWL_CHECKS.find((check) => check.fails(bowl, request))

  return failing
    ? failing.problem(bowl)
    : null
}

const TARGET_CHECKS = [
  {
    problem: 'This token account belongs to another wallet.',
    fails: (account, { owner }) => account.owner !== owner
  },
  {
    problem: 'This token account holds a different token.',
    fails: (account, { mint }) => account.mint !== mint
  },
  {
    problem: 'Your account for this token is frozen, so it cannot take more.',
    fails: (account) => account.state === 'frozen'
  }
]

// A wallet that does not hold the token yet is fine: the feed opens its account.
export const feedTargetProblem = (account, request) => {
  if (!account) return null

  return firstProblem(TARGET_CHECKS, account, request)
}

const NO_PRICE_IMPACT = 'Jupiter did not say how much this buy would move the price, so ' +
  'nothing was sent to your wallet. Please try again.'

export const feedPriceImpactProblemOf = (build) => {
  const impact = priceImpactPercentOf(build)
  if (impact === null) return NO_PRICE_IMPACT

  return impact > SELL_LIMITS.maxPriceImpactPct
    ? `This buy would push the price up by ${ impact.toFixed(1) }%. Try a smaller feed.`
    : null
}

const FEED_WORDS = {
  spent: 'USDC spent does not match the quote',
  received: 'tokens received are below the minimum',
  tooManyAccounts: `This feed would open more than ${ SELL_LIMITS.maxNewAccounts } new token ` +
    'accounts in your wallet, so it was not prepared. Try another amount.'
}

/**
 * What the final test run must show before a feed reaches the wallet, see swapEffectProblemsOf.
 * @returns {string[]} problems, empty when the run matches the quote
 */
export const feedEffectProblemsOf = (effect) => swapEffectProblemsOf(effect, FEED_WORDS)

// The bowl, the mint and both possible token accounts in one call, since the mint's program is
// not known yet. The owner's SOL is read too, to compare with the final test run.
const readAccounts = async (rpc, { owner, mint, bowl }) => {
  const [classicAddress, extendedAddress] = await Promise.all([
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token2022 })
  ])

  const [
    mintValue,
    bowlValue,
    classicValue,
    extendedValue,
    ownerValue
  ] = await fetchParsedAccounts(rpc, [
    mint,
    bowl,
    classicAddress,
    extendedAddress,
    owner
  ])

  const mintInfo = mintOf(mint, mintValue)
  const usesToken2022 = mintInfo?.program === PROGRAMS.token2022

  return {
    mintInfo,
    bowl: tokenAccountOf(bowl, bowlValue),
    target: usesToken2022
      ? { address: extendedAddress, account: tokenAccountOf(extendedAddress, extendedValue) }
      : { address: classicAddress, account: tokenAccountOf(classicAddress, classicValue) },
    ownerLamports: lamportsIn(ownerValue)
  }
}

const routeOf = async (request) => {
  const build = await fetchJupiterBuild(request, {
    noRoute: 'Jupiter found no way to buy this token right now.'
  })

  const problems = problemsOfBuild(build, request)

  if (problems.length > 0) {
    throw plainError(
      'Jupiter sent back a route this app does not trust, so nothing was sent to your wallet.',
      { problems }
    )
  }

  const impactProblem = feedPriceImpactProblemOf(build)
  if (impactProblem) throw plainError(impactProblem)

  return build
}

// Token amounts as the wallet shows them. For tokens with a display multiplier (some Token-2022
// tokens), the run's own after-balance gives the scale.
const tokenTextOf = (raw, { decimals, targetAfter }) => {
  return targetAfter
    ? displayAmountOf(raw, targetAfter)
    : toUiAmount(raw, decimals)
}

/**
 * Everything the screen shows before the user signs. Raw amounts are strings in base units,
 * Ui amounts are decimal strings for people. `pricePerTokenUsd` is the price the quoted fill
 * works out to, in dollars per token as the wallet shows it.
 */
export const feedQuoteOf = ({
  build,
  mint,
  usdCents,
  decimals,
  fee,
  run,
  transferFeeBps = 0,
  opensTokenAccount = false
}) => {
  const priceImpactPct = priceImpactPercentOf(build)
  const scale = { decimals, targetAfter: run.targetAfter }
  const outUiAmount = tokenTextOf(build.outAmount, scale)

  return {
    mint,
    usd: centsText(usdCents),
    inputMint: MINTS.usdc,
    inputSymbol: 'USDC',
    inAmount: build.inAmount,
    inUiAmount: toUiAmount(build.inAmount, USDC_DECIMALS),
    outAmount: build.outAmount,
    outUiAmount,
    minimumReceived: build.otherAmountThreshold,
    minimumReceivedUi: tokenTextOf(build.otherAmountThreshold, scale),
    outputDecimals: decimals,
    pricePerTokenUsd: Number(centsText(usdCents)) / Number(outUiAmount),
    priceImpactPct,
    priceImpactWarning: priceImpactPct >= SELL_LIMITS.warnPriceImpactPct,
    slippageBps: Number(build.slippageBps),
    route: routeLabelsOf(build),
    transferFeeBps,
    opensTokenAccount,
    newAccounts: run.newAccounts,
    newAccountsRentLamports: run.newAccountsRent.toString(),
    newAccountsRentSol: lamportsToSol(run.newAccountsRent),
    otherSolCostLamports: run.otherSolCost.toString(),
    otherSolCostSol: lamportsToSol(run.otherSolCost),
    networkFeeLamports: fee.toString(),
    networkFeeSol: lamportsToSol(fee),
    testRunReceived: run.received.toString()
  }
}

const throwIf = (problem) => {
  if (problem) throw plainError(problem)
}

/**
 * Builds an unsigned feed: `usdCents` of the owner's USDC swapped into the token, into the
 * owner's own token account for it, opened by the same transaction when there is none yet.
 * The transaction was test-run against mainnet before it is returned.
 * @param {{ owner: string, mint: string, usdCents: bigint }} input
 * @returns {Promise<{ transaction: string, lastValidBlockHeight: string, quote: Object }>}
 */
export const buildFeedTransaction = async ({ owner, mint, usdCents }) => {
  throwIf(feedRequestProblem({ owner, mint, usdCents }))

  const rpc = getRpc()
  const bowlAddress = await associatedTokenAddress({
    owner,
    mint: MINTS.usdc,
    program: PROGRAMS.token
  })

  const amount = usdCents * USDC_PER_CENT
  const accounts = await readAccounts(rpc, { owner, mint, bowl: bowlAddress })
  const { mintInfo, bowl, target } = accounts

  throwIf(feedMintProblem(mintInfo))
  throwIf(bowlProblem(bowl, { amount }))
  throwIf(feedTargetProblem(target.account, { owner, mint }))

  const build = await routeOf({
    owner,
    taker: owner,
    inputMint: MINTS.usdc,
    outputMint: mint,
    amount,
    slippageBps: FEED_LIMITS.slippageBps,
    source: bowlAddress,
    target: target.address
  })

  const before = {
    source: bowl.amount,
    target: target.account?.amount ?? 0n,
    ownerLamports: accounts.ownerLamports
  }

  const run = await runSwap({
    rpc,
    owner,
    build,
    source: bowlAddress,
    target: target.address,
    before,
    amount,
    words: FEED_WORDS
  })

  return {
    transaction: toBase64(run.message),
    lastValidBlockHeight: run.blockhash.lastValidBlockHeight.toString(),
    quote: feedQuoteOf({
      build,
      mint,
      usdCents,
      decimals: mintInfo.decimals,
      fee: run.fee,
      run: { ...run, targetAfter: tokenAccountOf(target.address, run.targetAfter) },
      transferFeeBps: mintInfo.transferFeeBps,
      opensTokenAccount: !target.account
    })
  }
}
