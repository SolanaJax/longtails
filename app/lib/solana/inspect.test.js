import { describe, expect, it } from 'vitest'
import { AccountRole, createNoopSigner } from '@solana/kit'
import { getCloseAccountInstruction } from '@solana-program/token'
import { associatedTokenAddress } from '@/app/lib/solana/accounts'
import { MINTS, PROGRAMS } from '@/app/lib/solana/constants'
import {
  feedTransactionProblem,
  layToRestTransactionProblem,
  sellTransactionProblem
} from '@/app/lib/solana/inspect'
import { layToRestInstructions } from '@/app/lib/solana/layToRest'
import { fakeAddress } from '@/app/lib/solana/testAddresses'
import { swapBytesOf } from '@/app/lib/solana/testSwaps'
import { buildMessage, toBase64 } from '@/app/lib/solana/transaction'

const OWNER = fakeAddress(1)
const STRANGER = fakeAddress(2)
const BLOCKHASH = { blockhash: fakeAddress(200), lastValidBlockHeight: 1n }

const HUGE_FEE = { computeUnitLimit: 1_400_000, computeUnitPrice: 10n ** 9n }

const accountOf = (seed, changes = {}) => ({
  address: fakeAddress(seed + 100),
  program: PROGRAMS.token,
  mint: fakeAddress(seed),
  amount: 1_000_000n,
  decimals: 6,
  ...changes
})

const summaryOf = (account) => ({
  mint: account.mint,
  tokenAccount: account.address,
  tokenProgram: account.program === PROGRAMS.token2022 ? 'token-2022' : 'token',
  burnAmount: account.amount.toString()
})

const transactionOf = (instructions, changes = {}) => toBase64(buildMessage({
  feePayer: OWNER,
  instructions,
  blockhash: BLOCKHASH,
  computeUnitLimit: 20_000,
  computeUnitPrice: 50_000n,
  ...changes
}))

const burnsOf = (accounts) => accounts.flatMap((account) => layToRestInstructions(
  { account },
  OWNER
))

describe('layToRestTransactionProblem', () => {
  const accounts = [
    accountOf(10),
    accountOf(11, { program: PROGRAMS.token2022, amount: 18446744073709551615n }),
    accountOf(12, { amount: 0n })
  ]

  const holdings = accounts.map(summaryOf)
  const expected = { owner: OWNER, holdings }

  it('passes a transaction that burns and closes exactly the list', () => {
    expect(layToRestTransactionProblem(transactionOf(burnsOf(accounts)), expected)).toBe(null)
  })

  it('counts the last fraction of a lamport against the fee cap', () => {
    const fee = { computeUnitLimit: 20_000, computeUnitPrice: 50_000_001n }
    const tx = transactionOf(burnsOf(accounts), fee)

    expect(layToRestTransactionProblem(tx, expected)).toContain('fee is too high')
  })

  it('stops anything that differs from the list', () => {
    const extra = accountOf(13)
    const closeToStranger = getCloseAccountInstruction(
      {
        account: accounts[0].address,
        destination: STRANGER,
        owner: createNoopSigner(OWNER)
      },
      { programAddress: PROGRAMS.token }
    )

    const cases = [
      [transactionOf(burnsOf(accounts)), { ...expected, owner: STRANGER }, 'connected wallet'],
      [transactionOf(burnsOf([...accounts, extra])), expected, 'not on the list'],
      [transactionOf(burnsOf(accounts.slice(1))), expected, 'exactly the listed'],
      [
        transactionOf(burnsOf([{ ...accounts[0], amount: 5n }, ...accounts.slice(1)])),
        expected,
        'not on the list'
      ],
      [
        transactionOf(burnsOf([{ ...accounts[0], program: PROGRAMS.token2022 }])),
        { owner: OWNER, holdings: holdings.slice(0, 1) },
        'not on the list'
      ],
      [
        transactionOf([closeToStranger]),
        { owner: OWNER, holdings: [{ ...holdings[0], burnAmount: '0' }] },
        'not on the list'
      ],
      [
        transactionOf(burnsOf(accounts), HUGE_FEE),
        expected,
        'fee is too high'
      ],
      ['not a transaction', expected, 'could not be read']
    ]

    cases.forEach(([transaction, expectation, words]) => {
      expect(layToRestTransactionProblem(transaction, expectation)).toContain(words)
    })
  })

  it('stops a second signer and a program that is not a token program', () => {
    const transfer = {
      programAddress: PROGRAMS.system,
      accounts: [
        { address: OWNER, role: AccountRole.WRITABLE_SIGNER },
        { address: STRANGER, role: AccountRole.WRITABLE }
      ],
      data: new Uint8Array([2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0])
    }

    const cosigned = {
      ...burnsOf(accounts)[0],
      accounts: [
        ...burnsOf(accounts)[0].accounts,
        { address: STRANGER, role: AccountRole.READONLY_SIGNER }
      ]
    }

    expect(layToRestTransactionProblem(
      transactionOf([...burnsOf(accounts), transfer]),
      expected
    )).toContain('program we did not expect')

    expect(layToRestTransactionProblem(transactionOf([cosigned]), expected))
      .toContain('another signature')
  })
})

describe('sellTransactionProblem', async () => {
  const MINT = fakeAddress(40)
  const sources = await Promise.all([PROGRAMS.token, PROGRAMS.token2022].map((program) => {
    return associatedTokenAddress({ owner: OWNER, mint: MINT, program })
  }))

  const target = await associatedTokenAddress({
    owner: OWNER,
    mint: MINTS.usdc,
    program: PROGRAMS.token
  })

  const QUOTE = {
    inAmount: '5000000',
    outAmount: '1733069',
    outUiAmount: '1.733069',
    minimumReceived: '1715739',
    minimumReceivedUi: '1.715739',
    newAccounts: 0
  }

  const opening = (newAccounts) => ({ ...QUOTE, newAccounts })

  const role = (address, kind = AccountRole.READONLY) => ({ address, role: kind })

  // shared_accounts_route_v2, laid out as in Jupiter's IDL
  const swapOf = ({ source = sources[0], payTo = target, authority = OWNER, data = {} } = {}) => ({
    programAddress: PROGRAMS.jupiter,
    accounts: [
      role(fakeAddress(31)),
      role(authority, authority === OWNER ? AccountRole.READONLY_SIGNER : AccountRole.READONLY),
      role(source, AccountRole.WRITABLE),
      role(fakeAddress(32), AccountRole.WRITABLE),
      role(fakeAddress(33), AccountRole.WRITABLE),
      role(payTo, AccountRole.WRITABLE),
      role(MINT),
      role(MINTS.usdc),
      role(PROGRAMS.token),
      role(PROGRAMS.token),
      role(fakeAddress(34)),
      role(PROGRAMS.jupiter)
    ],
    data: swapBytesOf({ inAmount: 5000000n, quotedOutAmount: 1733069n, ...data })
  })

  const setupFor = (wallet, account = target, mint = MINTS.usdc) => ({
    programAddress: PROGRAMS.associatedToken,
    accounts: [
      role(OWNER, AccountRole.WRITABLE_SIGNER),
      role(account, AccountRole.WRITABLE),
      role(wallet),
      role(mint),
      role(PROGRAMS.system),
      role(PROGRAMS.token)
    ],
    data: new Uint8Array([1])
  })

  const ownSetupOf = (n) => setupFor(OWNER, fakeAddress(n), fakeAddress(n))
  const setups = [11, 12, 13, 14, 15].map(ownSetupOf)
  const opens = (count) => [...setups.slice(0, count), swapOf()]

  const check = (instructions, { owner = OWNER, quote = QUOTE, fee = {} } = {}) => {
    return sellTransactionProblem(transactionOf(instructions, fee), { owner, mint: MINT, quote })
  }

  it('passes the swap shown on screen, from either of the owner accounts for the token', async () => {
    expect(await check([setupFor(OWNER), swapOf()], { quote: opening(1) })).toBe(null)
    expect(await check([swapOf({ source: sources[1] })])).toBe(null)
  })

  it('passes exactly the number of new accounts the quote shows, up to the cap', async () => {
    expect(await check(opens(0), { quote: opening(0) })).toBe(null)
    expect(await check(opens(1), { quote: opening(1) })).toBe(null)
    expect(await check(opens(3), { quote: opening(3) })).toBe(null)
    expect(await check(opens(4), { quote: opening(4) })).toBe(null)
  })

  it('stops new accounts that differ from the quote, repeat, or go over the cap', async () => {
    const problem = 'it opens a different number of accounts than shown'

    expect(await check(opens(3), { quote: opening(1) })).toBe(problem)
    expect(await check(opens(1), { quote: opening(3) })).toBe(problem)
    expect(await check(opens(1), { quote: QUOTE })).toBe(problem)
    expect(await check(opens(1), { quote: { ...QUOTE, newAccounts: undefined } })).toBe(problem)
    expect(await check(opens(5), { quote: opening(5) })).toBe(problem)
    expect(await check([setups[0], setups[0], swapOf()], { quote: opening(2) })).toBe(problem)
  })

  it('stops another wallet, another program or a huge fee', async () => {
    const tokenTransfer = { ...swapOf(), programAddress: PROGRAMS.token }

    expect(await check([swapOf()], { owner: STRANGER })).toContain('connected wallet')
    expect(await check([swapOf(), tokenTransfer])).toContain('program we did not expect')
    expect(await check([swapOf()], { fee: HUGE_FEE })).toContain('fee is too high')
  })

  it('stops a second Jupiter call, or none at all', async () => {
    const copy = swapOf({ source: fakeAddress(35) })

    expect(await check([swapOf(), copy])).toBe('it does not call Jupiter exactly once')
    expect(await check([setupFor(OWNER)])).toBe('it does not call Jupiter exactly once')
  })

  it('stops an account opened for another wallet', async () => {
    expect(await check([setupFor(STRANGER), swapOf()]))
      .toBe('it opens an account we did not expect')
  })

  it('stops a swap that differs from the sale shown', async () => {
    const differs = [
      swapOf({ data: { slippageBps: 5000 } }),
      swapOf({ data: { platformFeeBps: 25 } }),
      swapOf({ data: { inAmount: 5000001n } }),
      swapOf({ data: { quotedOutAmount: 1733070n } }),
      swapOf({ source: fakeAddress(35) }),
      swapOf({ payTo: STRANGER }),
      swapOf({ authority: STRANGER }),
      swapOf({ data: { discriminator: [9, 9, 9, 9, 9, 9, 9, 9] } })
    ]

    for (const swap of differs) {
      expect(await check([swap])).toBe('its swap does not match the sale shown')
    }
  })

  it('stops a quote whose USDC amounts on screen are not the ones in the swap', async () => {
    const shownHigher = { ...QUOTE, minimumReceivedUi: '17.15739' }

    expect(await check([swapOf()], { quote: shownHigher }))
      .toBe('the USDC amounts shown do not match it')

    expect(await check([swapOf()], { quote: null })).toBe('it came without a quote')
  })
})

describe('feedTransactionProblem', async () => {
  const MINT = fakeAddress(50)
  const [bowl, classic, extended] = await Promise.all([
    associatedTokenAddress({ owner: OWNER, mint: MINTS.usdc, program: PROGRAMS.token }),
    associatedTokenAddress({ owner: OWNER, mint: MINT, program: PROGRAMS.token }),
    associatedTokenAddress({ owner: OWNER, mint: MINT, program: PROGRAMS.token2022 })
  ])

  const QUOTE = {
    usd: '5.00',
    inAmount: '5000000',
    inUiAmount: '5',
    outAmount: '286741504050',
    outUiAmount: '2867415.0405',
    minimumReceived: '283874089010',
    minimumReceivedUi: '2838740.8901',
    newAccounts: 0
  }

  const role = (address, kind = AccountRole.READONLY) => ({ address, role: kind })

  // route_v2, laid out as in Jupiter's IDL
  const swapOf = ({
    source = bowl,
    payTo = classic,
    sendTo = PROGRAMS.jupiter,
    data = {}
  } = {}) => ({
    programAddress: PROGRAMS.jupiter,
    accounts: [
      role(OWNER, AccountRole.READONLY_SIGNER),
      role(source, AccountRole.WRITABLE),
      role(payTo, AccountRole.WRITABLE),
      role(MINTS.usdc),
      role(MINT),
      role(PROGRAMS.token),
      role(PROGRAMS.token),
      role(sendTo),
      role(fakeAddress(51)),
      role(PROGRAMS.jupiter)
    ],
    data: swapBytesOf({
      kind: 'route',
      inAmount: 5000000n,
      quotedOutAmount: 286741504050n,
      ...data
    })
  })

  const setupFor = (account, wallet = OWNER) => ({
    programAddress: PROGRAMS.associatedToken,
    accounts: [
      role(OWNER, AccountRole.WRITABLE_SIGNER),
      role(account, AccountRole.WRITABLE),
      role(wallet),
      role(MINT),
      role(PROGRAMS.system),
      role(PROGRAMS.token)
    ],
    data: new Uint8Array([1])
  })

  const check = (instructions, { usd = '5', quote = QUOTE, owner = OWNER } = {}) => {
    return feedTransactionProblem(transactionOf(instructions), { owner, mint: MINT, usd, quote })
  }

  it('passes the feed shown, into either of the owner accounts for the token', async () => {
    expect(await check([swapOf()])).toBe(null)
    expect(await check([swapOf()], { usd: 5 })).toBe(null)
    expect(await check([swapOf({ payTo: extended })])).toBe(null)
  })

  it('passes a feed that opens the token account, when the quote says so', async () => {
    const opensOne = { ...QUOTE, newAccounts: 1 }

    expect(await check([setupFor(classic), swapOf()], { quote: opensOne })).toBe(null)
    expect(await check([setupFor(classic), swapOf()]))
      .toBe('it opens a different number of accounts than shown')

    expect(await check([setupFor(classic, STRANGER), swapOf()], { quote: opensOne }))
      .toBe('it opens an account we did not expect')
  })

  it('stops a feed for another amount than the one picked', async () => {
    expect(await check([swapOf()], { usd: '20' }))
      .toBe('it spends a different amount than you picked')

    expect(await check([swapOf()], { usd: 'lots' })).toBe('it came without the amount you picked')
  })

  it('stops a swap that differs from the feed shown', async () => {
    const differs = [
      swapOf({ data: { slippageBps: 5000 } }),
      swapOf({ data: { platformFeeBps: 25 } }),
      swapOf({ data: { positiveSlippageBps: 10 } }),
      swapOf({ data: { inAmount: 5000001n } }),
      swapOf({ data: { quotedOutAmount: 286741504051n } }),
      swapOf({ source: fakeAddress(52) }),
      swapOf({ source: classic }),
      swapOf({ payTo: bowl }),
      swapOf({ payTo: STRANGER }),
      swapOf({ sendTo: STRANGER }),
      swapOf({ data: { discriminator: [9, 9, 9, 9, 9, 9, 9, 9] } })
    ]

    for (const swap of differs) {
      expect(await check([swap])).toBe('its swap does not match the feed shown')
    }
  })

  it('stops a second Jupiter call, another program or another wallet', async () => {
    const tokenTransfer = { ...swapOf(), programAddress: PROGRAMS.token }

    expect(await check([swapOf(), swapOf()])).toBe('it does not call Jupiter exactly once')
    expect(await check([swapOf(), tokenTransfer])).toContain('program we did not expect')
    expect(await check([swapOf()], { owner: STRANGER })).toContain('connected wallet')
  })

  it('stops a quote whose words do not match its numbers', async () => {
    const cases = [
      { ...QUOTE, inUiAmount: '50' },
      { ...QUOTE, usd: '50.00' },
      { ...QUOTE, minimumReceivedUi: '28387408.901' },
      { ...QUOTE, minimumReceivedUi: '2835902.15' },
      { ...QUOTE, outUiAmount: '0' }
    ]

    for (const quote of cases) {
      expect(await check([swapOf()], { quote })).toBe('the amounts shown do not match it')
    }

    expect(await check([swapOf()], { quote: null })).toBe('it came without a quote')
  })
})
