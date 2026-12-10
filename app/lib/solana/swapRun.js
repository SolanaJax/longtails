import { fetchParsedAccounts } from '@/app/lib/solana/accounts'
import { SELL_LIMITS } from '@/app/lib/solana/constants'
import { plainError, simulationMessageOf } from '@/app/lib/solana/errors'
import {
  isAccountSetup,
  openedAccountOf,
  routeInstructionsOf,
  suggestedComputeUnitPriceOf,
  toKitInstruction,
  withoutIdleSetups
} from '@/app/lib/solana/jupiter'
import { allProblems } from '@/app/lib/solana/rules'
import {
  buildMessage,
  computeUnitLimitFor,
  computeUnitPriceFor,
  fitsInOneTransaction,
  hasTokenAmount,
  lamportsIn,
  networkFeeLamports,
  simulate,
  toBase64,
  tokenAmountIn
} from '@/app/lib/solana/transaction'

// The part a sale and a feed share: one Jupiter swap from one of the owner's token accounts
// into another, built on the server and test-run on the exact bytes the wallet gets.

// The deposit each new token account holds, capped, so a route cannot pass off a SOL transfer as
// the cost of opening an account.
export const newAccountsRentOf = (lamports) => lamports.reduce((total, value) => {
  const cap = SELL_LIMITS.maxRentPerNewAccountLamports

  return total + (value < cap ? value : cap)
}, 0n)

/**
 * SOL the test run spent past the network fee and the new token accounts, never below 0.
 * @param {{ before: { ownerLamports: bigint },
 *   after: { ownerLamports: bigint, newAccounts?: bigint[] },
 *   expected: { networkFee: bigint } }} effect
 */
export const otherSolCostOf = ({ before, after, expected }) => {
  const spent = before.ownerLamports - after.ownerLamports
  const other = spent - expected.networkFee - newAccountsRentOf(after.newAccounts ?? [])

  return other > 0n ? other : 0n
}

const effectChecksOf = (words) => [
  {
    problem: words.spent,
    fails: ({ before, after, expected }) => before.source - after.source !== expected.amount
  },
  {
    problem: words.received,
    fails: ({ before, after, expected }) => after.target - before.target < expected.minimumOut
  },
  {
    problem: 'costs more SOL than the fee, the new token accounts and the allowed extra',
    fails: (effect) => otherSolCostOf(effect) > SELL_LIMITS.maxOtherSolLamports
  }
]

const isMissing = (value) => value === null || value === undefined

const isNotOpened = (lamports) => isMissing(lamports) || lamports === 0n

/**
 * What the final test run must show before a swap reaches the wallet: the source account went
 * down by exactly the amount, the target went up by at least the minimum, every new token
 * account the route opens is really there, and SOL went down by no more than the fee, the
 * deposits of those new accounts and SELL_LIMITS.maxOtherSolLamports. Amounts are bigint base
 * units.
 * @param {{ before: { source: bigint, target: bigint, ownerLamports: bigint },
 *   after: { source: bigint, target: bigint, ownerLamports: bigint, newAccounts: bigint[] },
 *   expected: { amount: bigint, minimumOut: bigint, networkFee: bigint } }} effect
 * @param {{ spent: string, received: string }} words the problem for each amount
 * @returns {string[]} problems, empty when the run matches the quote
 */
export const swapEffectProblemsOf = (effect, words) => {
  const { newAccounts = [], ...balances } = effect.after
  const missing = Object.values(balances).some(isMissing) || newAccounts.some(isNotOpened)
  if (missing) return ['an account is missing after the test run']

  return allProblems(effectChecksOf(words), effect)
}

export const MISMATCH = 'The test run did not match the price we found, so nothing was sent ' +
  'to your wallet. Please try again.'

// `watched` accounts come back as they would be after the run, in the same order.
export const testRun = async (rpc, message, watched = []) => {
  if (!fitsInOneTransaction(message)) {
    throw plainError('This route is too big for one transaction. Please try again.')
  }

  const result = await simulate(rpc, toBase64(message), watched)
  if (!result.ok) throw plainError(simulationMessageOf(result), result)

  return result
}

// After the run, a missing account is never read as empty: for a full sale, zero tokens left is
// exactly what the quote expects, so a closed or unreadable account could pass for a sale.
const tokenAmountAfter = (value) => (hasTokenAmount(value) ? tokenAmountIn(value) : null)

const lamportsAfter = (value) => (value ? lamportsIn(value) : null)

const finalRun = async (rpc, message, { watched, before, expected, words }) => {
  const result = await testRun(rpc, message, watched)
  const [sourceAfter, targetAfter, ownerAfter, ...openedAfter] = result.accounts
  const after = {
    source: tokenAmountAfter(sourceAfter),
    target: tokenAmountAfter(targetAfter),
    ownerLamports: lamportsAfter(ownerAfter),
    newAccounts: expected.opened.map((_, index) => lamportsAfter(openedAfter[index]))
  }

  const problems = swapEffectProblemsOf({ before, after, expected }, words)
  if (problems.length > 0) throw plainError(MISMATCH, { problems })

  return { after, targetAfter }
}

// The route's account setups that really open something. Existing accounts are read first, so
// setups that would do nothing are left out and never counted as a cost.
const usefulRouteOf = async (rpc, build) => {
  const instructions = routeInstructionsOf(build)
  const accounts = [...new Set(instructions.filter(isAccountSetup).map(openedAccountOf))]
  const values = accounts.length > 0 ? await fetchParsedAccounts(rpc, accounts) : []
  const existing = new Set(accounts.filter((_, index) => values[index]))

  return withoutIdleSetups(instructions, existing)
}

/**
 * Turns a checked Jupiter build into the exact transaction the wallet gets, and test-runs it
 * twice: once to size the compute limit, once on the final bytes with the balances checked.
 * @param {{ rpc: Object, owner: string, build: Object, source: string, target: string,
 *   before: { source: bigint, target: bigint, ownerLamports: bigint }, amount: bigint,
 *   words: { spent: string, received: string, tooManyAccounts: string } }} input
 * @returns {Promise<{ message: Object, blockhash: Object, fee: bigint, newAccounts: number,
 *   newAccountsRent: bigint, otherSolCost: bigint, received: bigint, targetAfter: Object }>}
 *   `received` is what reached the target in the run, `targetAfter` the target account as the
 *   run left it, from the RPC
 */
export const runSwap = async ({ rpc, owner, build, source, target, before, amount, words }) => {
  const route = await usefulRouteOf(rpc, build)
  if (route.opened.length > SELL_LIMITS.maxNewAccounts) throw plainError(words.tooManyAccounts)

  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const parts = {
    feePayer: owner,
    instructions: route.instructions.map(toKitInstruction),
    blockhash,
    lookupTables: build.addressesByLookupTableAddress
  }

  const suggestedPrice = suggestedComputeUnitPriceOf(build)
  const trial = await testRun(rpc, buildMessage({ ...parts, computeUnitPrice: suggestedPrice }))

  const computeUnitLimit = computeUnitLimitFor(trial.unitsConsumed)
  const computeUnitPrice = computeUnitPriceFor(suggestedPrice, computeUnitLimit)
  const message = buildMessage({ ...parts, computeUnitLimit, computeUnitPrice })
  const fee = networkFeeLamports({ computeUnitLimit, computeUnitPrice })

  const expected = {
    amount,
    minimumOut: BigInt(build.otherAmountThreshold),
    networkFee: fee,
    opened: route.opened
  }

  // The exact bytes the wallet gets are test-run again, and the balances after the run must
  // match the quote. Jupiter's lookup tables are only hints, so this is the real check.
  const watched = [source, target, owner, ...route.opened]
  const { after, targetAfter } = await finalRun(rpc, message, { watched, before, expected, words })

  return {
    message,
    blockhash,
    fee,
    newAccounts: route.opened.length,
    newAccountsRent: newAccountsRentOf(after.newAccounts),
    otherSolCost: otherSolCostOf({ before, after, expected }),
    received: after.target - before.target,
    targetAfter
  }
}
