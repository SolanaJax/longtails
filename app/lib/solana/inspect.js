import {
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder
} from '@solana/kit'
import { associatedTokenAddress } from '@/app/lib/solana/accounts'
import { centsText, toUiAmount, USDC_PER_CENT, usdCentsOf } from '@/app/lib/solana/amounts'
import {
  COMPUTE_BUDGET_ACTION,
  FEE_LIMITS,
  FEED_LIMITS,
  MICRO_LAMPORTS_PER_LAMPORT,
  MINTS,
  PROGRAMS,
  SELL_LIMITS,
  TOKEN_PROGRAM_BY_NAME,
  USDC_DECIMALS
} from '@/app/lib/solana/constants'
import { baseUnitsOf, decodeJupiterSwap, swapProblemsOf } from '@/app/lib/solana/jupiterSwap'
import { firstProblem } from '@/app/lib/solana/rules'

// Browser safe. Before the wallet sees a transaction, the page decodes it and checks it only
// does what the screen says. A mistake or a tampered answer stops here, before any signature.

const SWAP_PROGRAMS = [
  PROGRAMS.computeBudget,
  PROGRAMS.associatedToken,
  PROGRAMS.jupiter
]

const LAY_TO_REST_PROGRAMS = [
  PROGRAMS.computeBudget,
  PROGRAMS.token,
  PROGRAMS.token2022
]

const TOKEN_ACTION = {
  close: 9,
  burnChecked: 15
}

const DEFAULT_UNITS_PER_INSTRUCTION = 200_000n

const decode = (base64) => {
  try {
    const { messageBytes, signatures } = getTransactionDecoder()
      .decode(getBase64Encoder().encode(base64))

    return {
      message: getCompiledTransactionMessageDecoder().decode(messageBytes),
      signers: Object.keys(signatures)
    }
  } catch {
    return null
  }
}

const programOf = (message, instruction) => message.staticAccounts[instruction.programAddressIndex]

const accountsOf = (message, instruction) => (instruction.accountIndices || [])
  .map((index) => message.staticAccounts[index] ?? null)

const dataOf = (instruction) => instruction.data ?? new Uint8Array()

const readU32 = (bytes, offset) => new DataView(bytes.buffer, bytes.byteOffset).getUint32(
  offset,
  true
)

const readU64 = (bytes, offset) => new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(
  offset,
  true
)

const computeInstructionsOf = (message) => message.instructions
  .filter((instruction) => programOf(message, instruction) === PROGRAMS.computeBudget)
  .map(dataOf)

const isKnownComputeInstruction = (bytes) => {
  const isLimit = bytes[0] === COMPUTE_BUDGET_ACTION.setLimit && bytes.length === 5
  const isPrice = bytes[0] === COMPUTE_BUDGET_ACTION.setPrice && bytes.length === 9

  return isLimit || isPrice
}

// The most this transaction can spend on priority fees, in lamports.
const priorityFeeOf = (message) => {
  const budget = computeInstructionsOf(message)
  const limitBytes = budget.find((bytes) => bytes[0] === COMPUTE_BUDGET_ACTION.setLimit)
  const priceBytes = budget.find((bytes) => bytes[0] === COMPUTE_BUDGET_ACTION.setPrice)
  const limit = limitBytes
    ? BigInt(readU32(limitBytes, 1))
    : DEFAULT_UNITS_PER_INSTRUCTION * BigInt(message.instructions.length)

  const price = priceBytes ? readU64(priceBytes, 1) : 0n

  return limit * price / MICRO_LAMPORTS_PER_LAMPORT
}

const COMMON_CHECKS = [
  {
    problem: 'it is not for the connected wallet',
    fails: ({ message }, { owner }) => message.staticAccounts[0] !== owner
  },
  {
    problem: 'it needs another signature',
    fails: ({ message, signers }) => signers.length !== 1 ||
      message.header.numSignerAccounts !== 1
  },
  {
    problem: 'it calls a program we did not expect',
    fails: ({ message }, { programs }) => !message.instructions
      .every((instruction) => programs.includes(programOf(message, instruction)))
  },
  {
    problem: 'it sets the network fee in a way we did not expect',
    fails: ({ message }) => !computeInstructionsOf(message).every(isKnownComputeInstruction)
  },
  {
    problem: 'its network fee is too high',
    fails: ({ message }) => priorityFeeOf(message) > FEE_LIMITS.maxPriorityFeeLamports
  }
]

const problemOf = (base64, expected, extraChecks = []) => {
  const decoded = decode(base64)
  if (!decoded) return 'it could not be read'

  return firstProblem([...COMMON_CHECKS, ...extraChecks], decoded, expected)
}

const CREATE_IDEMPOTENT = 1

const instructionsOf = (message, program) => message.instructions
  .filter((instruction) => programOf(message, instruction) === program)

// Accounts of create idempotent: payer, new account, wallet, mint, system, token program.
const isOwnAccountSetup = (message, instruction, owner) => {
  const [payer, , wallet] = accountsOf(message, instruction)
  const data = dataOf(instruction)

  return data.length === 1 &&
    data[0] === CREATE_IDEMPOTENT &&
    payer === owner &&
    wallet === owner
}

// Accounts held in a lookup table are not in the bytes, so they read as null and never match.
const swapOf = (message) => {
  const [swap] = instructionsOf(message, PROGRAMS.jupiter)

  return swap
    ? decodeJupiterSwap(dataOf(swap), accountsOf(message, swap))
    : null
}

const usdcText = (raw) => (baseUnitsOf(raw) === null ? null : toUiAmount(raw, USDC_DECIMALS))

const showsTheBytes = ({ quote }) => {
  return usdcText(quote.outAmount) === quote.outUiAmount &&
    usdcText(quote.minimumReceived) === quote.minimumReceivedUi
}

// The accounts the sale opens must be the number the quote shows, each one only once.
const opensAsShown = (message, { quote }) => {
  const opened = instructionsOf(message, PROGRAMS.associatedToken)
    .map((instruction) => accountsOf(message, instruction)[1] ?? null)

  const known = opened.every(Boolean) && new Set(opened).size === opened.length
  const shown = quote.newAccounts

  return known &&
    Number.isInteger(shown) &&
    opened.length === shown &&
    shown <= SELL_LIMITS.maxNewAccounts
}

// What every swap the page signs must pass, a sale or a feed.
const SWAP_SHAPE_CHECKS = [
  {
    problem: 'it does not call Jupiter exactly once',
    fails: ({ message }) => instructionsOf(message, PROGRAMS.jupiter).length !== 1
  },
  {
    problem: 'it opens an account we did not expect',
    fails: ({ message }, { owner }) => !instructionsOf(message, PROGRAMS.associatedToken)
      .every((instruction) => isOwnAccountSetup(message, instruction, owner))
  },
  {
    problem: 'it opens a different number of accounts than shown',
    fails: ({ message }, expected) => !opensAsShown(message, expected)
  }
]

const SELL_CHECKS = [
  ...SWAP_SHAPE_CHECKS,
  {
    problem: 'its swap does not match the sale shown',
    fails: ({ message }, expected) => swapProblemsOf(swapOf(message), expected).length > 0
  },
  {
    problem: 'the USDC amounts shown do not match it',
    fails: (decoded, expected) => !showsTheBytes(expected)
  }
]

// The owner's own token accounts the sale may spend from and pay into, worked out here from
// the wallet and the token, not taken from the server.
const ownAccountsOf = async (owner, mint) => {
  const [classic, extended, target] = await Promise.all([
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token2022 }),
    associatedTokenAddress({ owner, mint: MINTS.usdc, program: PROGRAMS.token })
  ])

  return { sources: [classic, extended], target }
}

/**
 * Why a sale transaction from /api/sell must not go to the wallet, or null when it looks
 * right: it calls Jupiter once, to swap exactly the amount in the quote from the owner's own
 * account for this token into the owner's own USDC account, with the quote's minimum and the
 * app's slippage written into the swap itself and no fee taken.
 * @param {string} base64
 * @param {{ owner: string, mint: string, quote: Object }} expected the quote sent with it
 * @returns {Promise<string|null>}
 */
export const sellTransactionProblem = async (base64, { owner, mint, quote }) => {
  let accounts = null

  try {
    accounts = await ownAccountsOf(owner, mint)
  } catch {
    return 'its token accounts could not be worked out'
  }

  if (!quote) return 'it came without a quote'

  const expected = {
    owner,
    ...accounts,
    quote,
    programs: SWAP_PROGRAMS,
    amount: baseUnitsOf(quote.inAmount),
    outAmount: baseUnitsOf(quote.outAmount),
    minimumOut: baseUnitsOf(quote.minimumReceived),
    slippageBps: SELL_LIMITS.defaultSlippageBps
  }

  return problemOf(base64, expected, SELL_CHECKS)
}

// The token may use either token program, so the feed may pay into either of the owner's own
// accounts for it. Both are worked out here from the wallet and the token.
const feedAccountsOf = async (owner, mint) => {
  const [bowl, classic, extended] = await Promise.all([
    associatedTokenAddress({ owner, mint: MINTS.usdc, program: PROGRAMS.token }),
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token }),
    associatedTokenAddress({ owner, mint, program: PROGRAMS.token2022 })
  ])

  return { sources: [bowl], targets: [classic, extended] }
}

const feedSwapProblemsOf = (message, expected) => {
  const swap = swapOf(message)
  const target = expected.targets.find((item) => item === swap?.destination) ?? expected.targets[0]

  return swapProblemsOf(swap, { ...expected, target })
}

const RATIO_TOLERANCE = 1e-6

// The token amounts on screen keep the same ratio as the raw ones in the swap. The browser does
// not know the token's decimals, so this is as far as it can check the words against the bytes.
const keepsTheRatio = (quote) => {
  const shown = Number(quote.minimumReceivedUi) / Number(quote.outUiAmount)
  const raw = Number(quote.minimumReceived) / Number(quote.outAmount)

  return Number.isFinite(shown) && Number.isFinite(raw) && Math.abs(shown - raw) <= RATIO_TOLERANCE
}

const showsTheFeed = ({ quote, usdCents }) => {
  return usdcText(quote.inAmount) === quote.inUiAmount &&
    quote.usd === centsText(usdCents) &&
    keepsTheRatio(quote)
}

const FEED_CHECKS = [
  ...SWAP_SHAPE_CHECKS,
  {
    problem: 'it spends a different amount than you picked',
    fails: (decoded, { amount, usdCents }) => amount !== usdCents * USDC_PER_CENT
  },
  {
    problem: 'its swap does not match the feed shown',
    fails: ({ message }, expected) => feedSwapProblemsOf(message, expected).length > 0
  },
  {
    problem: 'the amounts shown do not match it',
    fails: (decoded, expected) => !showsTheFeed(expected)
  }
]

/**
 * Why a feed transaction from /api/feed must not go to the wallet, or null when it looks right:
 * it calls Jupiter once, to swap exactly the dollars the person picked from the owner's own
 * USDC account into the owner's own account for this token, with the quote's minimum and the
 * app's slippage written into the swap itself, no fee taken, and only the new accounts shown.
 * @param {string} base64
 * @param {{ owner: string, mint: string, usd: string|number, quote: Object }} expected `usd` is
 *   what the person picked, the quote is the one sent with the transaction
 * @returns {Promise<string|null>}
 */
export const feedTransactionProblem = async (base64, { owner, mint, usd, quote }) => {
  let accounts = null

  try {
    accounts = await feedAccountsOf(owner, mint)
  } catch {
    return 'its token accounts could not be worked out'
  }

  if (!quote) return 'it came without a quote'

  const usdCents = usdCentsOf(usd)
  if (usdCents === null) return 'it came without the amount you picked'

  const expected = {
    owner,
    ...accounts,
    quote,
    usdCents,
    programs: SWAP_PROGRAMS,
    amount: baseUnitsOf(quote.inAmount),
    outAmount: baseUnitsOf(quote.outAmount),
    minimumOut: baseUnitsOf(quote.minimumReceived),
    slippageBps: FEED_LIMITS.slippageBps
  }

  return problemOf(base64, expected, FEED_CHECKS)
}

const tokenInstructionsOf = (message) => message.instructions
  .filter((instruction) => programOf(message, instruction) !== PROGRAMS.computeBudget)
  .map((instruction) => ({
    program: programOf(message, instruction),
    accounts: accountsOf(message, instruction),
    data: dataOf(instruction)
  }))

const listedOf = (holdings) => new Map(holdings.map((item) => [item.tokenAccount, item]))

const isListedBurn = ({ program, accounts, data }, listed, owner) => {
  const [account, mint, authority] = accounts
  const item = listed.get(account)

  return Boolean(item) &&
    data.length === 10 &&
    program === TOKEN_PROGRAM_BY_NAME[item.tokenProgram] &&
    mint === item.mint &&
    authority === owner &&
    readU64(data, 1) === BigInt(item.burnAmount)
}

const isListedClose = ({ program, accounts, data }, listed, owner) => {
  const [account, destination, authority] = accounts
  const item = listed.get(account)

  return Boolean(item) &&
    data.length === 1 &&
    program === TOKEN_PROGRAM_BY_NAME[item.tokenProgram] &&
    destination === owner &&
    authority === owner
}

const CHECK_BY_ACTION = new Map([
  [TOKEN_ACTION.burnChecked, isListedBurn],
  [TOKEN_ACTION.close, isListedClose]
])

// Only a burn or a close of a listed account passes. Any other token action fails.
const isListedAction = (instruction, listed, owner) => {
  const check = CHECK_BY_ACTION.get(instruction.data[0])

  return check
    ? check(instruction, listed, owner)
    : false
}

const closedAccountsOf = (message) => tokenInstructionsOf(message)
  .filter((instruction) => instruction.data[0] === TOKEN_ACTION.close)
  .map((instruction) => instruction.accounts[0])

const closesExactlyTheList = (message, holdings) => {
  const closed = closedAccountsOf(message)
  const listed = holdings.map((item) => item.tokenAccount)
  const once = new Set(closed).size === closed.length

  return once &&
    closed.length === listed.length &&
    listed.every((account) => closed.includes(account))
}

const LAY_TO_REST_CHECKS = [
  {
    problem: 'it uses address lookup tables',
    fails: ({ message }) => (message.addressTableLookups || []).length > 0
  },
  {
    problem: 'it touches a token account that is not on the list',
    fails: ({ message }, { holdings, owner }) => {
      const listed = listedOf(holdings)
      const isListed = (instruction) => isListedAction(instruction, listed, owner)

      return !tokenInstructionsOf(message).every(isListed)
    }
  },
  {
    problem: 'it does not close exactly the listed accounts',
    fails: ({ message }, { holdings }) => !closesExactlyTheList(message, holdings)
  }
]

/**
 * Why a lay to rest transaction must not go to the wallet, or null when it burns and closes
 * exactly the listed accounts, for the listed amounts, with the deposits going to the owner.
 * @param {string} base64
 * @param {{ owner: string, holdings: { mint: string, tokenAccount: string,
 *   tokenProgram: string, burnAmount: string }[] }} expected the `holdings` sent with it
 */
export const layToRestTransactionProblem = (base64, { owner, holdings }) => {
  return problemOf(base64, { owner, holdings, programs: LAY_TO_REST_PROGRAMS }, LAY_TO_REST_CHECKS)
}
