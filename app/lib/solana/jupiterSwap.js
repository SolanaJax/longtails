import { PROGRAMS } from '@/app/lib/solana/constants'
import { allProblems } from '@/app/lib/solana/rules'

// Browser safe. Reads the arguments of Jupiter's swap instruction itself, so the checks do not
// rest on Jupiter's JSON alone: the program enforces what is in these bytes, not the JSON.

// The two exact-in swaps /swap/v2/build sends back, from the Anchor IDL Jupiter publishes
// on-chain for its program. Any other Jupiter instruction is refused. `accounts` are positions
// in the instruction's account list. `otherDestination` is an optional account: when it is set
// to anything but the Jupiter program itself, the output goes there instead.
const SWAP_KINDS = [
  {
    name: 'shared_accounts_route_v2',
    discriminator: 'd19853937cfed8e9',
    argsAt: 9,
    accounts: { authority: 1, source: 2, destination: 5, sourceMint: 6, destinationMint: 7 }
  },
  {
    name: 'route_v2',
    discriminator: 'bb64facc31c4af14',
    argsAt: 8,
    accounts: {
      authority: 0,
      source: 1,
      destination: 2,
      sourceMint: 3,
      destinationMint: 4,
      otherDestination: 7
    }
  }
]

// in_amount u64, quoted_out_amount u64, slippage_bps u16, platform_fee_bps u16,
// positive_slippage_bps u16, then the length of the route plan, u32
const ARGS_BYTES = 8 + 8 + 2 + 2 + 2 + 4

const BPS = 10_000n

const hexOf = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

const kindOf = (data) => {
  const discriminator = hexOf(data.subarray(0, 8))

  return SWAP_KINDS.find((kind) => kind.discriminator === discriminator) ?? null
}

const namedAccountsOf = (kind, accounts) => Object.fromEntries(
  Object.entries(kind.accounts).map(([name, index]) => [name, accounts[index] ?? null])
)

/**
 * The swap's arguments and the accounts that matter, or null for any instruction this app
 * cannot read.
 * @param {Uint8Array} data the instruction data
 * @param {(string|null)[]} accounts the instruction's accounts in order, null when unknown
 */
export const decodeJupiterSwap = (data, accounts) => {
  const kind = data ? kindOf(data) : null
  if (!kind) return null

  const accountsNeeded = Math.max(...Object.values(kind.accounts)) + 1
  const tooShort = data.length < kind.argsAt + ARGS_BYTES || accounts.length < accountsNeeded
  if (tooShort) return null

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const at = kind.argsAt

  return {
    kind: kind.name,
    inAmount: view.getBigUint64(at, true),
    quotedOutAmount: view.getBigUint64(at + 8, true),
    slippageBps: view.getUint16(at + 16, true),
    platformFeeBps: view.getUint16(at + 18, true),
    positiveSlippageBps: view.getUint16(at + 20, true),
    ...namedAccountsOf(kind, accounts)
  }
}

// The floor the program enforces is the quoted output less the slippage. Jupiter rounds its
// JSON minimum up, so either rounding counts as a match.
const matchesFloor = ({ quotedOutAmount, slippageBps }, minimumOut) => {
  if (typeof minimumOut !== 'bigint') return false

  const scaled = quotedOutAmount * (BPS - BigInt(slippageBps))
  const lowest = scaled / BPS
  const highest = (scaled + BPS - 1n) / BPS

  return minimumOut >= lowest && minimumOut <= highest
}

const sendsOutputElsewhere = ({ otherDestination }, { target }) => {
  if (otherDestination === undefined) return false

  return otherDestination !== PROGRAMS.jupiter && otherDestination !== target
}

const isOtherPair = (swap, { inputMint, outputMint }) => {
  if (!inputMint) return false

  return swap.sourceMint !== inputMint || swap.destinationMint !== outputMint
}

const SWAP_CHECKS = [
  {
    problem: 'swap amount is not the amount asked for',
    fails: (swap, expected) => swap.inAmount !== expected.amount
  },
  {
    problem: 'swap slippage is not the slippage asked for',
    fails: (swap, expected) => swap.slippageBps !== expected.slippageBps
  },
  {
    problem: 'swap takes a fee',
    fails: (swap) => swap.platformFeeBps !== 0 || swap.positiveSlippageBps !== 0
  },
  {
    problem: 'swap quote is not the quote shown',
    fails: (swap, expected) => swap.quotedOutAmount !== expected.outAmount
  },
  {
    problem: 'swap minimum is not the minimum shown',
    fails: (swap, expected) => !matchesFloor(swap, expected.minimumOut)
  },
  {
    problem: 'swap is not signed by the owner',
    fails: (swap, expected) => swap.authority !== expected.owner
  },
  {
    problem: 'swap spends from another token account',
    fails: (swap, expected) => !expected.sources.includes(swap.source)
  },
  {
    problem: 'swap pays into another token account',
    fails: (swap, expected) => swap.destination !== expected.target
  },
  {
    problem: 'swap sends the output somewhere else',
    fails: sendsOutputElsewhere
  },
  {
    problem: 'swap is for other tokens',
    fails: isOtherPair
  }
]

/**
 * Every way the decoded swap differs from what was asked and shown. Empty when it matches.
 * @param {Object|null} swap from decodeJupiterSwap
 * @param {{ owner: string, sources: string[], target: string, amount: bigint,
 *   slippageBps: number, outAmount: bigint, minimumOut: bigint, inputMint?: string,
 *   outputMint?: string }} expected the mints are optional, the browser cannot always see them
 */
export const swapProblemsOf = (swap, expected) => {
  if (!swap) return ['swap is a Jupiter instruction this app cannot read']

  return allProblems(SWAP_CHECKS, swap, expected)
}

// A whole number in base units from untrusted text, or null.
export const baseUnitsOf = (value) => {
  const isDigits = (typeof value === 'string' && /^\d+$/.test(value)) || typeof value === 'bigint'

  return isDigits
    ? BigInt(value)
    : null
}
