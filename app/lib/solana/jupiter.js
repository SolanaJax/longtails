import { AccountRole, address, getBase64Encoder } from '@solana/kit'
import {
  COMPUTE_BUDGET_ACTION,
  JUPITER_LIMITS,
  PROGRAMS
} from '@/app/lib/solana/constants'
import { plainError } from '@/app/lib/solana/errors'
import { baseUnitsOf, decodeJupiterSwap, swapProblemsOf } from '@/app/lib/solana/jupiterSwap'
import { createPacer } from '@/app/lib/solana/pace'
import { fetchWithRetry } from '@/app/lib/solana/rpc'
import { allProblems, isNumber } from '@/app/lib/solana/rules'

// Swap API v2 /build: a Metis route as raw instructions, so the user's own wallet can sign and
// send it. /order transactions are meant for Jupiter's /execute and may need other signers.
const BUILD_URL = 'https://api.jup.ag/swap/v2/build'
const PRICE_URL = 'https://api.jup.ag/price/v3'

const BUSY = 'Jupiter is busy right now. Please try again in a minute.'
const NO_ANSWER = 'Jupiter did not answer. Please try again in a minute.'
const PRICE_CHECK_FAILED = 'We could not double check these tokens with Jupiter, so nothing ' +
  'was prepared. Please try again in a minute.'

const apiKey = () => process.env.JUPITER_API_KEY

// Keyless Jupiter allows about one call every 2 seconds for the whole server, not per user.
const jupiterTurn = createPacer({
  gapMs: () => (apiKey() ? JUPITER_LIMITS.gapMsWithKey : JUPITER_LIMITS.gapMsKeyless),
  maxWaitMs: JUPITER_LIMITS.maxWaitMs
})

const fetchJupiter = async (url) => {
  const hasTurn = await jupiterTurn()
  if (!hasTurn) throw plainError(BUSY)

  const key = apiKey()
  const init = {
    headers: key ? { 'x-api-key': key } : {},
    signal: AbortSignal.timeout(JUPITER_LIMITS.timeoutMs)
  }

  try {
    return await fetchWithRetry(url, init)
  } catch {
    throw plainError(NO_ANSWER)
  }
}

// Next to the one Jupiter swap, a route may only open the owner's own token accounts. Jupiter's
// compute budget instructions are left out of the route: the builder sets its own.
const OTHER_PROGRAMS = [PROGRAMS.associatedToken]

const CREATE_IDEMPOTENT_DATA = 'AQ=='

// Room under the 1232 byte limit for the compute budget instructions this app adds
const MAX_ROUTE_BYTES = 1150

export const buildUrlOf = ({ inputMint, outputMint, amount, taker, slippageBps }) => {
  const params = new URLSearchParams({
    inputMint,
    outputMint,
    amount: amount.toString(),
    taker,
    slippageBps: String(slippageBps),
    wrapAndUnwrapSol: 'false',
    computeUnitPricePercentile: 'medium',
    maxBytes: String(MAX_ROUTE_BYTES)
  })

  return `${ BUILD_URL }?${ params }`
}

const NO_SALE_ROUTE = 'Jupiter found no way to sell this token right now.'

export const fetchJupiterBuild = async (request, { noRoute = NO_SALE_ROUTE } = {}) => {
  const response = await fetchJupiter(buildUrlOf(request))
  const body = await response.json().catch(() => null)

  if (response.status === 429) throw plainError(BUSY)

  if (!response.ok || !body) {
    throw plainError(noRoute, {
      status: response.status,
      error: body?.error
    })
  }

  return body
}

// A token Jupiter lists without both numbers counts as priced with deep liquidity, so it is
// never burned on a guess.
const priceEntryOf = (entry) => ({
  usdPrice: isNumber(entry?.usdPrice) ? entry.usdPrice : Infinity,
  liquidity: isNumber(entry?.liquidity) ? entry.liquidity : Infinity
})

/**
 * Jupiter's own prices, as a second opinion before a burn. Tokens Jupiter cannot price are
 * left out of the map. Any failure throws, because an unknown price is not proof of death.
 * @param {string[]} mints at most JUPITER_LIMITS.pricesPerCall
 * @returns {Promise<Map<string, { usdPrice: number, liquidity: number }>>}
 */
export const fetchJupiterPrices = async (mints) => {
  if (mints.length === 0) return new Map()
  if (mints.length > JUPITER_LIMITS.pricesPerCall) throw plainError(PRICE_CHECK_FAILED)

  const response = await fetchJupiter(`${ PRICE_URL }?ids=${ mints.join(',') }`)
  const body = await response.json().catch(() => null)
  const isAnswer = response.ok && body !== null && typeof body === 'object' && !Array.isArray(body)
  if (!isAnswer) throw plainError(PRICE_CHECK_FAILED, { status: response.status })

  const isPriced = (mint) => Object.hasOwn(body, mint) && body[mint] !== null
  const known = mints.filter(isPriced)

  return new Map(known.map((mint) => [mint, priceEntryOf(body[mint])]))
}

const roleOf = ({ isSigner, isWritable }) => {
  if (isSigner && isWritable) return AccountRole.WRITABLE_SIGNER
  if (isSigner) return AccountRole.READONLY_SIGNER
  if (isWritable) return AccountRole.WRITABLE

  return AccountRole.READONLY
}

export const toKitInstruction = ({ programId, accounts, data }) => ({
  programAddress: address(programId),
  accounts: accounts.map((account) => ({
    address: address(account.pubkey),
    role: roleOf(account)
  })),
  data: getBase64Encoder().encode(data)
})

// Jupiter's own compute budget instructions are left out: the builder sets its own limit and price.
// A route instruction that opens one of the owner's token accounts. The build checks make sure
// every one of these is create idempotent, paid by the owner, for the owner's own wallet.
export const isAccountSetup = (ix) => ix?.programId === PROGRAMS.associatedToken

// Accounts of create idempotent: payer, new account, wallet, mint, system, token program.
export const openedAccountOf = (ix) => ix.accounts[1]?.pubkey ?? null

/**
 * The route without account setups that would do nothing: an account that already exists, or
 * one opened twice. Opening an existing account again costs nothing, so it is not counted.
 * @param {Object[]} instructions from routeInstructionsOf
 * @param {Set<string>} existing token accounts that already exist
 * @returns {{ instructions: Object[], opened: string[] }} `opened` are the new accounts
 */
export const withoutIdleSetups = (instructions, existing) => {
  const opened = []

  const isUseful = (ix) => {
    if (!isAccountSetup(ix)) return true

    const account = openedAccountOf(ix)
    const idle = existing.has(account) || opened.includes(account)
    if (!idle) opened.push(account)

    return !idle
  }

  return { instructions: instructions.filter(isUseful), opened }
}

export const routeInstructionsOf = (build) => [
  ...(build.setupInstructions || []),
  build.swapInstruction,
  build.cleanupInstruction,
  ...(build.otherInstructions || []),
  build.tipInstruction
].filter(Boolean)

const isWritableIn = (instruction, account) => instruction?.accounts.some(
  (item) => item.pubkey === account && item.isWritable
)

const isOtherAllowed = (ix) => OTHER_PROGRAMS.includes(ix.programId)

const isJupiter = (ix) => ix.programId === PROGRAMS.jupiter

// Everything in the route except the swap itself
const notSwapInstructionsOf = (build) => routeInstructionsOf(build)
  .filter((ix) => ix !== build.swapInstruction)

// Accounts of create idempotent: payer, new account, wallet, mint, system, token program.
// Both payer and wallet must be the owner, so the owner never pays rent for someone else.
const isOwnAccountSetup = (ix, owner) => {
  if (ix.programId !== PROGRAMS.associatedToken) return true

  const [payer, , wallet] = ix.accounts

  return ix.data === CREATE_IDEMPOTENT_DATA &&
    payer?.pubkey === owner &&
    wallet?.pubkey === owner
}

const signersOf = (instructions) => instructions
  .flatMap((ix) => ix.accounts)
  .filter((account) => account.isSigner)
  .map((account) => account.pubkey)

const BPS = 10_000n

const minimumOutOf = (build) => baseUnitsOf(build.otherAmountThreshold) ?? 0n

// The minimum output must keep the slippage that was asked for, and no more.
const ignoresSlippage = (build, request) => {
  const out = baseUnitsOf(build.outAmount) ?? 0n
  const minimum = minimumOutOf(build)
  const floor = out * (BPS - BigInt(request.slippageBps)) / BPS

  return out === 0n || minimum < floor || minimum > out
}

const BUILD_CHECKS = [
  {
    problem: 'input mint changed',
    fails: (build, request) => build.inputMint !== request.inputMint
  },
  {
    problem: 'output mint changed',
    fails: (build, request) => build.outputMint !== request.outputMint
  },
  {
    problem: 'input amount changed',
    fails: (build, request) => build.inAmount !== request.amount.toString()
  },
  {
    problem: 'swap mode is not ExactIn',
    fails: (build) => build.swapMode !== 'ExactIn'
  },
  {
    problem: 'no minimum output',
    fails: (build) => minimumOutOf(build) <= 0n
  },
  {
    problem: 'minimum output ignores the slippage limit',
    fails: ignoresSlippage
  },
  {
    problem: 'unexpected tip instruction',
    fails: (build) => Boolean(build.tipInstruction)
  },
  {
    problem: 'Jupiter is called outside the swap',
    fails: (build) => notSwapInstructionsOf(build).some(isJupiter)
  },
  {
    problem: 'unexpected program in route',
    fails: (build) => !notSwapInstructionsOf(build).every(isOtherAllowed)
  },
  {
    problem: 'route needs another signer',
    fails: (build, request) => signersOf(routeInstructionsOf(build))
      .some((signer) => signer !== request.owner)
  },
  {
    problem: 'unexpected account setup',
    fails: (build, request) => !routeInstructionsOf(build)
      .every((ix) => isOwnAccountSetup(ix, request.owner))
  },
  {
    problem: 'swap is not Jupiter',
    fails: (build) => build.swapInstruction?.programId !== PROGRAMS.jupiter
  },
  {
    problem: 'swap does not spend the owner account',
    fails: (build, request) => !isWritableIn(build.swapInstruction, request.source)
  },
  {
    problem: 'swap does not pay the owner account',
    fails: (build, request) => !isWritableIn(build.swapInstruction, request.target)
  }
]

const bytesOf = (base64) => {
  try {
    return getBase64Encoder().encode(base64)
  } catch {
    return null
  }
}

// The swap's own bytes must say the same as the request and the JSON: the program enforces the
// bytes. A swap that is not Jupiter at all is already named by the table above.
const swapArgumentProblemsOf = (build, request) => {
  const swap = build.swapInstruction
  if (!swap || !isJupiter(swap)) return []

  const decoded = decodeJupiterSwap(bytesOf(swap.data), swap.accounts.map((item) => item.pubkey))

  return swapProblemsOf(decoded, {
    owner: request.owner,
    sources: [request.source],
    target: request.target,
    amount: request.amount,
    slippageBps: request.slippageBps,
    outAmount: baseUnitsOf(build.outAmount),
    minimumOut: baseUnitsOf(build.otherAmountThreshold),
    inputMint: request.inputMint,
    outputMint: request.outputMint
  })
}

/**
 * Checks Jupiter's answer before it reaches the user's wallet. Returns a list of problems,
 * empty when the route only does what was asked.
 * @param {Object} build Jupiter /build response
 * @param {{ owner: string, inputMint: string, outputMint: string, amount: bigint,
 *   slippageBps: number, source: string, target: string }} request source and target are the
 *   owner's token accounts
 */
export const problemsOfBuild = (build, request) => [
  ...allProblems(BUILD_CHECKS, build, request),
  ...swapArgumentProblemsOf(build, request)
]

const isNumberText = (value) => typeof value === 'string' && value.trim() !== ''

// Null when Jupiter left the price impact out or sent something that is not a number. A missing
// answer must never read as 0%, or the price impact limits would pass without a check.
export const priceImpactPercentOf = (build) => {
  const raw = build.priceImpactPct
  const readable = isNumber(raw) || isNumberText(raw)
  const percent = readable ? Number(raw) * 100 : NaN

  return Number.isFinite(percent)
    ? percent
    : null
}

export const routeLabelsOf = (build) => {
  const labels = (build.routePlan || [])
    .map((step) => step.swapInfo?.label)
    .filter(Boolean)

  return [...new Set(labels)]
}

export const suggestedComputeUnitPriceOf = (build) => {
  const priceInstruction = (build.computeBudgetInstructions || [])
    .find((ix) => ix.programId === PROGRAMS.computeBudget)

  if (!priceInstruction) return 0n

  const bytes = getBase64Encoder().encode(priceInstruction.data)
  const isSetPrice = bytes[0] === COMPUTE_BUDGET_ACTION.setPrice && bytes.length === 9
  if (!isSetPrice) return 0n

  return new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(1, true)
}
