import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  isTransactionMessageWithinSizeLimit,
  pipe,
  setTransactionMessageComputeUnitLimit,
  setTransactionMessageComputeUnitPrice,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash
} from '@solana/kit'
import {
  FEE_LIMITS,
  LAMPORTS_PER_SIGNATURE,
  MICRO_LAMPORTS_PER_LAMPORT
} from '@/app/lib/solana/constants'

const toLookupTables = (addressesByTable) => Object.fromEntries(
  Object.entries(addressesByTable).map(([table, addresses]) => [
    address(table),
    addresses.map((item) => address(item))
  ])
)

/**
 * A v0 message the owner pays for. The server never signs: the wallet adds the only signature.
 * @param {{ feePayer: string, instructions: Object[], blockhash: Object,
 *   computeUnitLimit?: number, computeUnitPrice?: bigint, lookupTables?: Object }} input
 */
export const buildMessage = ({
  feePayer,
  instructions,
  blockhash,
  computeUnitLimit = FEE_LIMITS.maxComputeUnitLimit,
  computeUnitPrice,
  lookupTables
}) => {
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(address(feePayer), m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => setTransactionMessageComputeUnitLimit(computeUnitLimit, m),
    (m) => setTransactionMessageComputeUnitPrice(computeUnitPrice, m),
    (m) => appendTransactionMessageInstructions(instructions, m)
  )

  return lookupTables
    ? compressTransactionMessageUsingAddressLookupTables(message, toLookupTables(lookupTables))
    : message
}

export const fitsInOneTransaction = (message) => isTransactionMessageWithinSizeLimit(message)

export const toBase64 = (message) => getBase64EncodedWireTransaction(compileTransaction(message))

/**
 * Test-runs a transaction against mainnet as if the fee payer had signed it. `watched`
 * accounts come back as they would be after the run (null when closed), in the same order.
 */
export const simulate = async (rpc, base64, watched = []) => {
  const config = {
    encoding: 'base64',
    sigVerify: false,
    replaceRecentBlockhash: true,
    commitment: 'confirmed'
  }

  if (watched.length > 0) {
    config.accounts = { addresses: watched.map((item) => address(item)), encoding: 'jsonParsed' }
  }

  const { value } = await rpc.simulateTransaction(base64, config).send()

  return {
    ok: value.err === null,
    error: value.err,
    logs: value.logs || [],
    unitsConsumed: unitsConsumedOf(value),
    accounts: value.accounts || []
  }
}

// Null when the test run did not say, so the limit is not set from a guess (see below).
export const unitsConsumedOf = (value) => {
  const units = Number(value?.unitsConsumed)
  const known = Number.isFinite(units) && units > 0

  return known
    ? units
    : null
}

export const lamportsIn = (value) => (value ? BigInt(value.lamports) : 0n)

const rawTokenAmountOf = (value) => value?.data?.parsed?.info?.tokenAmount?.amount

export const hasTokenAmount = (value) => rawTokenAmountOf(value) !== undefined

// A closed or missing token account holds nothing.
export const tokenAmountIn = (value) => (hasTokenAmount(value)
  ? BigInt(rawTokenAmountOf(value))
  : 0n)

// An unknown use keeps the highest limit, the one the test run had: a guessed low limit could
// make the real transaction run out and fail. The priority fee is capped either way.
export const computeUnitLimitFor = (unitsConsumed) => {
  if (unitsConsumed === null || unitsConsumed === undefined) return FEE_LIMITS.maxComputeUnitLimit

  const withMargin = Math.ceil(unitsConsumed * FEE_LIMITS.computeUnitMargin)

  return Math.min(
    FEE_LIMITS.maxComputeUnitLimit,
    Math.max(FEE_LIMITS.minComputeUnitLimit, withMargin)
  )
}

// Price is in micro-lamports per compute unit. The cap keeps the priority fee small and known.
export const computeUnitPriceFor = (suggestedPrice, computeUnitLimit) => {
  const floor = FEE_LIMITS.minComputeUnitPrice
  const ceiling = FEE_LIMITS.maxPriorityFeeLamports * MICRO_LAMPORTS_PER_LAMPORT /
    BigInt(computeUnitLimit)

  const wanted = suggestedPrice > floor ? suggestedPrice : floor

  return wanted < ceiling ? wanted : ceiling
}

// Division that rounds up, as the network does for priority fees.
const divideRoundingUp = (amount, divisor) => (amount + divisor - 1n) / divisor

export const networkFeeLamports = ({ computeUnitLimit, computeUnitPrice, signatures = 1 }) => {
  const baseFee = LAMPORTS_PER_SIGNATURE * BigInt(signatures)
  const microLamports = BigInt(computeUnitLimit) * computeUnitPrice
  const priorityFee = divideRoundingUp(microLamports, MICRO_LAMPORTS_PER_LAMPORT)

  return baseFee + priorityFee
}
