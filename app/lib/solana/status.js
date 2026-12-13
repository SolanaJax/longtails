import { signature as toSignature } from '@solana/kit'
import { getRpc } from '@/app/lib/solana/rpc'

// A wallet may give a one-signer transaction a newer blockhash before it sends it, which keeps
// it alive for up to about 150 blocks past ours. So a missing transaction is only called expired
// once that much more has passed, plus a few blocks for one that landed on the last valid block.
const EXPIRY_MARGIN_BLOCKS = 160n

const SETTLED = ['confirmed', 'finalized']

const isSettled = (status) => SETTLED.includes(status?.confirmationStatus)

// An error seen only at 'processed' can still be rolled back with its block, so it waits.
const hasSettledError = (status) => Boolean(status?.err) && isSettled(status)

const isPastExpiry = ({ blockHeight, lastValidBlockHeight }) => lastValidBlockHeight !== null &&
  blockHeight > lastValidBlockHeight + EXPIRY_MARGIN_BLOCKS

// First match wins. 'expired' means it never showed up and most likely never will.
const OUTCOME_ROWS = [
  { outcome: 'failed', isMatch: ({ status }) => hasSettledError(status) },
  { outcome: 'confirmed', isMatch: ({ status }) => isSettled(status) },
  { outcome: 'pending', isMatch: ({ status }) => Boolean(status) },
  { outcome: 'expired', isMatch: isPastExpiry }
]

/**
 * @param {{ status: Object|null, blockHeight: ?bigint, lastValidBlockHeight: ?bigint }} input
 * @returns {'failed'|'confirmed'|'pending'|'expired'}
 */
export const outcomeOf = (input) => {
  const row = OUTCOME_ROWS.find((item) => item.isMatch(input))

  return row ? row.outcome : 'pending'
}

/**
 * Where each sent transaction stands. Searches history too, because a phone can come back
 * from the wallet app minutes later.
 * @param {{ signatures: string[], lastValidBlockHeight: bigint|null }} input
 */
export const checkSignatures = async ({ signatures, lastValidBlockHeight }) => {
  const rpc = getRpc()
  const { value: statuses } = await rpc
    .getSignatureStatuses(signatures.map(toSignature), { searchTransactionHistory: true })
    .send()

  // Height only decides expiry for a missing signature. An unrelated height failure
  // must not hide an already confirmed result.
  const checkExpiry = lastValidBlockHeight !== null && statuses.includes(null)
  const blockHeight = checkExpiry
    ? await rpc.getBlockHeight({ commitment: 'confirmed' }).send()
    : null

  return signatures.map((signature, index) => ({
    signature,
    outcome: outcomeOf({ status: statuses[index], blockHeight, lastValidBlockHeight })
  }))
}
