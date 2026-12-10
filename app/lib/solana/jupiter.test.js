import { describe, expect, it } from 'vitest'
import { AccountRole } from '@solana/kit'
import { MINTS, PROGRAMS } from '@/app/lib/solana/constants'
import {
  buildUrlOf,
  priceImpactPercentOf,
  problemsOfBuild,
  routeInstructionsOf,
  routeLabelsOf,
  suggestedComputeUnitPriceOf,
  toKitInstruction,
  withoutIdleSetups
} from '@/app/lib/solana/jupiter'
import { fakeAddress } from '@/app/lib/solana/testAddresses'
import { swapDataOf } from '@/app/lib/solana/testSwaps'

const OWNER = fakeAddress(1)
const SOURCE = fakeAddress(2)
const TARGET = fakeAddress(3)
const MINT = fakeAddress(4)
const POOL = fakeAddress(5)
const JUPITER_AUTHORITY = fakeAddress(6)
const STRANGER = fakeAddress(7)

const IN_AMOUNT = '9939674263834'
const OUT_AMOUNT = '196132300'

const account = (pubkey, isWritable = false, isSigner = false) => ({ pubkey, isWritable, isSigner })

// shared_accounts_route_v2: program authority, owner, source, two Jupiter accounts, target,
// both mints, both token programs, event authority, Jupiter
const swapOf = ({ data = {}, accounts = {} } = {}) => ({
  programId: PROGRAMS.jupiter,
  accounts: [
    account(JUPITER_AUTHORITY),
    account(OWNER, false, true),
    account(accounts.source ?? SOURCE, true),
    account(POOL, true),
    account(POOL, true),
    account(accounts.target ?? TARGET, true),
    account(MINT),
    account(MINTS.usdc),
    account(PROGRAMS.token),
    account(PROGRAMS.token),
    account(POOL),
    account(PROGRAMS.jupiter)
  ],
  data: swapDataOf({ inAmount: IN_AMOUNT, quotedOutAmount: OUT_AMOUNT, ...data })
})

// Same shape as a real /swap/v2/build answer, trimmed to what the checks read
const buildOf = (changes = {}) => ({
  inputMint: MINT,
  outputMint: MINTS.usdc,
  inAmount: IN_AMOUNT,
  outAmount: OUT_AMOUNT,
  otherAmountThreshold: '194170977',
  swapMode: 'ExactIn',
  slippageBps: 100,
  priceImpactPct: '0.0089571753015285074875751504',
  routePlan: [
    { swapInfo: { label: 'Whirlpool' } },
    { swapInfo: { label: 'Scorch' } },
    { swapInfo: { label: 'Whirlpool' } }
  ],
  computeBudgetInstructions: [
    { programId: PROGRAMS.computeBudget, accounts: [], data: 'A6CGAQAAAAAA' }
  ],
  setupInstructions: [
    {
      programId: PROGRAMS.associatedToken,
      accounts: [
        account(OWNER, true, true),
        account(TARGET, true),
        account(OWNER),
        account(MINTS.usdc),
        account(PROGRAMS.system),
        account(PROGRAMS.token)
      ],
      data: 'AQ=='
    }
  ],
  swapInstruction: swapOf(),
  cleanupInstruction: null,
  otherInstructions: [],
  tipInstruction: null,
  addressesByLookupTableAddress: {},
  ...changes
})

const REQUEST = {
  owner: OWNER,
  inputMint: MINT,
  outputMint: MINTS.usdc,
  amount: 9939674263834n,
  slippageBps: 100,
  source: SOURCE,
  target: TARGET
}

describe('problemsOfBuild', () => {
  it('trusts a route that only does what was asked', () => {
    expect(problemsOfBuild(buildOf(), REQUEST)).toEqual([])
  })

  it('names each way a route can go wrong', () => {
    const swap = buildOf().swapInstruction
    const swapWithout = (pubkey) => ({
      ...swap,
      accounts: swap.accounts.filter((item) => item.pubkey !== pubkey)
    })

    const setup = buildOf().setupInstructions[0]

    // A USDC account created for someone else, with the owner paying its rent
    const setupFor = (wallet) => ({
      ...setup,
      accounts: setup.accounts.map((item, index) => (index === 2 ? account(wallet) : item))
    })

    const cases = [
      [{ inputMint: fakeAddress(9) }, 'input mint changed'],
      [{ outputMint: MINTS.wrappedSol }, 'output mint changed'],
      [{ inAmount: '1' }, 'input amount changed'],
      [{ swapMode: 'ExactOut' }, 'swap mode is not ExactIn'],
      [{ otherAmountThreshold: '0' }, 'no minimum output'],
      [{ tipInstruction: { ...swap, programId: PROGRAMS.system } }, 'unexpected tip instruction'],
      [
        { otherInstructions: [{ ...swap, programId: PROGRAMS.system }] },
        'unexpected program in route'
      ],
      [
        { swapInstruction: { ...swap, accounts: [...swap.accounts, account(POOL, false, true)] } },
        'route needs another signer'
      ],
      [{ setupInstructions: [{ ...setup, data: 'AA==' }] }, 'unexpected account setup'],
      [{ setupInstructions: [setupFor(POOL)] }, 'unexpected account setup'],
      [{ otherAmountThreshold: '194170976' }, 'minimum output ignores the slippage limit'],
      [{ otherAmountThreshold: '196132301' }, 'minimum output ignores the slippage limit'],
      [{ outAmount: '0' }, 'minimum output ignores the slippage limit'],
      [{ swapInstruction: { ...swap, programId: PROGRAMS.token } }, 'swap is not Jupiter'],
      [{ swapInstruction: swapWithout(SOURCE) }, 'swap does not spend the owner account'],
      [{ swapInstruction: swapWithout(TARGET) }, 'swap does not pay the owner account']
    ]

    cases.forEach(([changes, problem]) => {
      expect(problemsOfBuild(buildOf(changes), REQUEST)).toContain(problem)
    })
  })

  it('flags a route with no swap at all', () => {
    const problems = problemsOfBuild(buildOf({ swapInstruction: null }), REQUEST)

    expect(problems).toContain('swap is not Jupiter')
    expect(problems).toContain('swap does not spend the owner account')
  })

  it('flags a read-only target, since the swap could not pay into it', () => {
    const swap = buildOf().swapInstruction
    const accounts = swap.accounts.map((item) => item.pubkey === TARGET
      ? account(TARGET)
      : item)

    expect(problemsOfBuild(buildOf({ swapInstruction: { ...swap, accounts } }), REQUEST))
      .toContain('swap does not pay the owner account')
  })
})

describe('problemsOfBuild on the swap bytes', () => {
  const problemsWith = (changes) => problemsOfBuild(buildOf(changes), REQUEST)

  // A probe: a second copy of the swap, spending another of the owner's accounts
  const copySpending = (account) => swapOf({ accounts: { source: account } })

  it('refuses a second Jupiter call in the other instructions', () => {
    const problems = problemsWith({ otherInstructions: [copySpending(STRANGER)] })

    expect(problems).toContain('Jupiter is called outside the swap')
  })

  it('refuses a second Jupiter call as the cleanup', () => {
    const problems = problemsWith({ cleanupInstruction: copySpending(STRANGER) })

    expect(problems).toContain('Jupiter is called outside the swap')
  })

  it('refuses bytes that enforce a looser slippage than the JSON shows', () => {
    const swapInstruction = swapOf({ data: { slippageBps: 5000 } })

    expect(problemsWith({ swapInstruction })).toEqual([
      'swap slippage is not the slippage asked for',
      'swap minimum is not the minimum shown'
    ])
  })

  it('refuses a platform fee or a cut of positive slippage', () => {
    const fee = swapOf({ data: { platformFeeBps: 50 } })
    const cut = swapOf({ data: { positiveSlippageBps: 5000 } })

    expect(problemsWith({ swapInstruction: fee })).toEqual(['swap takes a fee'])
    expect(problemsWith({ swapInstruction: cut })).toEqual(['swap takes a fee'])
  })

  it('refuses bytes with another amount or another quote than the JSON', () => {
    const moreIn = swapOf({ data: { inAmount: 9939674263835n } })
    const higherQuote = swapOf({ data: { quotedOutAmount: 296132300n } })

    expect(problemsWith({ swapInstruction: moreIn })).toEqual([
      'swap amount is not the amount asked for'
    ])

    expect(problemsWith({ swapInstruction: higherQuote })).toContain(
      'swap quote is not the quote shown'
    )
  })

  it('refuses a swap that spends or pays another token account of the owner', () => {
    const otherSource = swapOf({ accounts: { source: STRANGER } })
    const otherTarget = swapOf({ accounts: { target: STRANGER } })

    expect(problemsWith({ swapInstruction: otherSource }))
      .toContain('swap spends from another token account')

    expect(problemsWith({ swapInstruction: otherTarget }))
      .toContain('swap pays into another token account')
  })

  it('refuses a Jupiter instruction it cannot read', () => {
    const unknown = swapOf({ data: { discriminator: [1, 2, 3, 4, 5, 6, 7, 8] } })
    const broken = { ...swapOf(), data: '!!' }

    expect(problemsWith({ swapInstruction: unknown }))
      .toEqual(['swap is a Jupiter instruction this app cannot read'])

    expect(problemsWith({ swapInstruction: broken }))
      .toEqual(['swap is a Jupiter instruction this app cannot read'])
  })
})

describe('withoutIdleSetups', () => {
  const setupOpening = (opened) => {
    const [setup] = buildOf().setupInstructions
    const accounts = setup.accounts
      .map((item, index) => (index === 1 ? account(opened, true) : item))

    return { ...setup, accounts }
  }

  const swap = buildOf().swapInstruction

  it('counts only accounts that do not exist yet, once each', () => {
    const route = [setupOpening(TARGET), setupOpening(POOL), setupOpening(TARGET), swap]
    const { instructions, opened } = withoutIdleSetups(route, new Set([POOL]))

    expect(opened).toEqual([TARGET])
    expect(instructions).toEqual([route[0], swap])
  })

  it('counts nothing when every account already exists, and keeps the swap', () => {
    const route = [setupOpening(TARGET), swap]

    expect(withoutIdleSetups(route, new Set([TARGET])))
      .toEqual({ instructions: [swap], opened: [] })
  })

  it('counts three new accounts as three', () => {
    const route = [setupOpening(TARGET), setupOpening(POOL), setupOpening(STRANGER), swap]

    expect(withoutIdleSetups(route, new Set()).opened).toEqual([TARGET, POOL, STRANGER])
  })
})

describe('route helpers', () => {
  it('orders instructions as Jupiter documents and drops empty slots', () => {
    const build = buildOf()

    expect(routeInstructionsOf(build)).toEqual([
      build.setupInstructions[0],
      build.swapInstruction
    ])
  })

  it('reads the price impact as a percent', () => {
    expect(priceImpactPercentOf(buildOf())).toBeCloseTo(0.8957, 3)
    expect(priceImpactPercentOf(buildOf({ priceImpactPct: '0' }))).toBe(0)
    expect(priceImpactPercentOf(buildOf({ priceImpactPct: 0.5 }))).toBe(50)
  })

  it('never reads a missing or broken price impact as 0%', () => {
    const broken = [undefined, null, '', '  ', 'abc', 'Infinity', NaN, Infinity, {}, [], true]

    broken.forEach((priceImpactPct) => {
      expect(priceImpactPercentOf(buildOf({ priceImpactPct }))).toBeNull()
    })
  })

  it('lists each venue once', () => {
    expect(routeLabelsOf(buildOf())).toEqual(['Whirlpool', 'Scorch'])
  })

  it('reads the suggested compute unit price', () => {
    expect(suggestedComputeUnitPriceOf(buildOf())).toBe(100000n)
    expect(suggestedComputeUnitPriceOf(buildOf({ computeBudgetInstructions: [] }))).toBe(0n)
  })

  it('converts account flags into Kit roles', () => {
    const instruction = toKitInstruction(buildOf().setupInstructions[0])

    expect(instruction.programAddress).toBe(PROGRAMS.associatedToken)
    expect(instruction.accounts.slice(0, 3).map((item) => item.role)).toEqual([
      AccountRole.WRITABLE_SIGNER,
      AccountRole.WRITABLE,
      AccountRole.READONLY
    ])

    expect([...instruction.data]).toEqual([1])
  })

  it('asks for an exact-in route without touching SOL', () => {
    const url = new URL(buildUrlOf({ ...REQUEST, taker: OWNER, slippageBps: 100 }))

    expect(url.origin + url.pathname).toBe('https://api.jup.ag/swap/v2/build')
    expect(url.searchParams.get('amount')).toBe('9939674263834')
    expect(url.searchParams.get('taker')).toBe(OWNER)
    expect(url.searchParams.get('wrapAndUnwrapSol')).toBe('false')
    expect(url.searchParams.get('slippageBps')).toBe('100')
    expect(Number(url.searchParams.get('maxBytes'))).toBeLessThan(1232)
  })
})
