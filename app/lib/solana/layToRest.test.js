import { describe, expect, it } from 'vitest'
import {
  AccountRole,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder
} from '@solana/kit'
import { MINTS, PROGRAMS } from '@/app/lib/solana/constants'
import {
  batchCandidates,
  closeEffectProblemsOf,
  layToRestInstructions,
  layToRestRequestProblem,
  marketSkipReasonOf,
  skipReasonOf,
  sortCandidates,
  testBatches
} from '@/app/lib/solana/layToRest'
import { fakeAddress } from '@/app/lib/solana/testAddresses'
import { buildMessage, fitsInOneTransaction } from '@/app/lib/solana/transaction'

const OWNER = fakeAddress(1)
const STRANGER = fakeAddress(2)

const candidateOf = (seed, { holding = {}, account = {}, mintInfo = {} } = {}) => {
  const mint = fakeAddress(seed)
  const tokenAccount = fakeAddress(seed + 100)

  return {
    holding: {
      address: mint,
      amount: 1,
      valueUsd: 0,
      acquiredAt: null,
      tokenAccount,
      tokenProgram: 'token',
      ...holding
    },
    tokenAccount,
    account: {
      address: tokenAccount,
      program: PROGRAMS.token,
      lamports: 2039280n,
      owner: OWNER,
      mint,
      state: 'initialized',
      isNative: false,
      amount: 1000000n,
      decimals: 6,
      closeAuthority: null,
      withheldFees: 0n,
      hasConfidentialTransfers: false,
      ...account
    },
    mintInfo: mintInfo === null
      ? null
      : {
          address: mint,
          program: PROGRAMS.token,
          decimals: 6,
          paused: false,
          mintAuthority: null,
          supply: 10n ** 15n,
          ...mintInfo
        }
  }
}

// A wallet address (on the curve) and a program address (off the curve, Raydium's AMM authority)
const PERSON = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const PROGRAM_ADDRESS = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'

describe('layToRestRequestProblem', () => {
  const holding = { address: fakeAddress(10), tokenAccount: null, tokenProgram: null }

  it('accepts a normal request', () => {
    expect(layToRestRequestProblem({ owner: OWNER, holdings: [holding] })).toBe(null)
  })

  it('names the first problem it finds', () => {
    const cases = [
      [{ owner: 'nope', holdings: [holding] }, 'wallet address'],
      [{ owner: OWNER, holdings: [] }, 'at least one'],
      [{ owner: OWNER, holdings: null }, 'at least one'],
      [{ owner: OWNER, holdings: Array.from({ length: 41 }, () => holding) }, 'at most 40'],
      [{ owner: OWNER, holdings: [{ ...holding, address: 'x' }] }, 'token addresses'],
      [{ owner: OWNER, holdings: [{ ...holding, tokenAccount: 'x' }] }, 'token account'],
      [{ owner: OWNER, holdings: [{ ...holding, tokenProgram: 'spl' }] }, 'token program'],
      [{ owner: OWNER, holdings: [holding, holding] }, 'passed twice']
    ]

    cases.forEach(([request, words]) => {
      expect(layToRestRequestProblem(request)).toContain(words)
    })
  })
})

describe('skipReasonOf', () => {
  it('lets a plain dead token through', () => {
    expect(skipReasonOf(candidateOf(10), OWNER)).toBe(null)
  })

  it('lets an empty account through even when its mint is gone or paused', () => {
    const empty = { account: { amount: 0n } }

    expect(skipReasonOf(candidateOf(10, { ...empty, mintInfo: null }), OWNER)).toBe(null)
    expect(skipReasonOf(candidateOf(10, { ...empty, mintInfo: { paused: true } }), OWNER))
      .toBe(null)
  })

  it('leaves program-made tokens and big shares alone, but still closes their empty accounts', () => {
    const byPerson = candidateOf(10, { mintInfo: { mintAuthority: PERSON } })
    const byProgram = { mintInfo: { mintAuthority: PROGRAM_ADDRESS } }
    const justUnder = candidateOf(10, { mintInfo: { supply: 10_000_001n } })
    const emptyProgramToken = candidateOf(10, { ...byProgram, account: { amount: 0n } })

    expect(skipReasonOf(byPerson, OWNER)).toBe(null)
    expect(skipReasonOf(justUnder, OWNER)).toBe(null)
    expect(skipReasonOf(candidateOf(10, byProgram), OWNER)).toContain('program controls')
    expect(skipReasonOf(emptyProgramToken, OWNER)).toBe(null)
  })

  it('has a plain reason for every case that cannot be closed safely', () => {
    const cases = [
      [{ ...candidateOf(10), account: null }, 'already closed'],
      [candidateOf(10, { account: { isNative: true } }), 'Wrapped SOL'],
      [candidateOf(10, { holding: { address: MINTS.wrappedSol } }), 'Wrapped SOL'],
      [candidateOf(10, { account: { mint: MINTS.wrappedSol2022 } }), 'Wrapped SOL'],
      [candidateOf(10, { account: { owner: STRANGER } }), 'another wallet'],
      [candidateOf(10, { account: { mint: fakeAddress(99) } }), 'different token'],
      [candidateOf(10, { holding: { tokenProgram: 'token-2022' } }), 'token program'],
      [candidateOf(10, { account: { state: 'frozen' } }), 'frozen'],
      [candidateOf(10, { account: { state: 'uninitialized' } }), 'frozen'],
      [candidateOf(10, { account: { closeAuthority: STRANGER } }), 'controls closing'],
      [candidateOf(10, { account: { withheldFees: 1n } }), 'transfer fees'],
      [candidateOf(10, { account: { withheldFees: null } }), 'could not read the transfer fees'],
      [candidateOf(10, { account: { hasConfidentialTransfers: true } }), 'confidential'],
      [candidateOf(10, { mintInfo: null }), 'no longer exists'],
      [candidateOf(10, { mintInfo: { paused: true } }), 'paused'],
      [candidateOf(10, { mintInfo: { mintAuthority: undefined } }), 'could not read who'],
      [candidateOf(10, { mintInfo: { supply: null } }), 'could not read who'],
      [candidateOf(10, { mintInfo: { mintAuthority: PROGRAM_ADDRESS } }), 'program controls'],
      [candidateOf(10, { mintInfo: { supply: 10_000_000n } }), '10% or more'],
      [candidateOf(10, { holding: { address: MINTS.usdc } }), 'USDC'],
      [candidateOf(10, { account: { mint: MINTS.usdc } }), 'USDC'],
      [candidateOf(10, { account: { decimals: 0 } }), 'NFT'],
      [candidateOf(10, { holding: { valueUsd: null } }), 'could not check'],
      [candidateOf(10, { holding: { valueUsd: undefined } }), 'could not check'],
      [candidateOf(10, { holding: { valueUsd: Number.NaN } }), 'could not check'],
      [candidateOf(10, { holding: { valueUsd: '0' } }), 'could not check'],
      [candidateOf(10, { holding: { valueUsd: 1.01 } }), 'Sell it instead']
    ]

    cases.forEach(([candidate, words]) => {
      expect(skipReasonOf(candidate, OWNER)).toContain(words)
    })
  })

  it('allows the owner as close authority and tiny leftover value', () => {
    expect(skipReasonOf(candidateOf(10, { account: { closeAuthority: OWNER } }), OWNER)).toBe(null)
    expect(skipReasonOf(candidateOf(10, { holding: { valueUsd: 0.99 } }), OWNER)).toBe(null)
  })

  it('reports the first matching reason', () => {
    const frozenWithFees = candidateOf(10, { account: { state: 'frozen', withheldFees: 5n } })

    expect(skipReasonOf(frozenWithFees, OWNER)).toContain('frozen')
  })
})

describe('sortCandidates', () => {
  it('splits ready accounts from skipped ones and keeps order', () => {
    const candidates = [
      candidateOf(10),
      candidateOf(11, { account: { state: 'frozen' } }),
      candidateOf(12)
    ]

    const { ready, skipped } = sortCandidates(candidates, OWNER)

    expect(ready.map((item) => item.tokenAccount)).toEqual([fakeAddress(110), fakeAddress(112)])
    expect(skipped).toEqual([
      {
        mint: fakeAddress(11),
        tokenAccount: fakeAddress(111),
        reason: 'This account is frozen, so it cannot be burned or closed.'
      }
    ])
  })
})

const u64 = (value) => {
  const bytes = new Uint8Array(8)
  new DataView(bytes.buffer).setBigUint64(0, value, true)

  return [...bytes]
}

describe('layToRestInstructions', () => {
  const programs = [
    ['Token', PROGRAMS.token],
    ['Token-2022', PROGRAMS.token2022]
  ]

  programs.forEach(([name, program]) => {
    it(`burns the full balance and closes to the owner for ${ name }`, () => {
      const candidate = candidateOf(10, { account: { program, amount: 123456789n, decimals: 6 } })
      const [burn, close] = layToRestInstructions(candidate, OWNER)

      expect(burn.programAddress).toBe(program)
      expect([...burn.data]).toEqual([15, ...u64(123456789n), 6])
      expect(burn.accounts).toEqual([
        { address: candidate.tokenAccount, role: AccountRole.WRITABLE },
        { address: candidate.holding.address, role: AccountRole.WRITABLE },
        expect.objectContaining({ address: OWNER, role: AccountRole.READONLY_SIGNER })
      ])

      expect(close.programAddress).toBe(program)
      expect([...close.data]).toEqual([9])
      expect(close.accounts).toEqual([
        { address: candidate.tokenAccount, role: AccountRole.WRITABLE },
        { address: OWNER, role: AccountRole.WRITABLE },
        expect.objectContaining({ address: OWNER, role: AccountRole.READONLY_SIGNER })
      ])
    })
  })

  it('only closes an empty account', () => {
    const instructions = layToRestInstructions(candidateOf(10, { account: { amount: 0n } }), OWNER)

    expect(instructions).toHaveLength(1)
    expect([...instructions[0].data]).toEqual([9])
  })

  it('burns amounts above the safe integer range exactly', () => {
    const amount = 18446744073709551615n
    const [burn] = layToRestInstructions(candidateOf(10, { account: { amount } }), OWNER)

    expect([...burn.data]).toEqual([15, ...u64(amount), 6])
  })
})

describe('batchCandidates', () => {
  const items = Array.from({ length: 7 }, (_, index) => index)

  it('respects the per-transaction cap and keeps order', () => {
    expect(batchCandidates(items, () => true, 3)).toEqual([[0, 1, 2], [3, 4, 5], [6]])
  })

  it('starts a new batch when the next item would not fit', () => {
    const fits = (batch) => batch.reduce((sum, value) => sum + value, 0) <= 6

    expect(batchCandidates(items, fits, 10)).toEqual([[0, 1, 2, 3], [4], [5], [6]])
  })

  it('returns nothing for nothing', () => {
    expect(batchCandidates([], () => true, 3)).toEqual([])
  })

  it('packs real burn and close instructions into transactions that fit', () => {
    const blockhash = { blockhash: fakeAddress(200), lastValidBlockHeight: 1n }
    const messageOf = (batch) => buildMessage({
      feePayer: OWNER,
      instructions: batch.flatMap((candidate) => layToRestInstructions(candidate, OWNER)),
      blockhash
    })

    const candidates = Array.from({ length: 25 }, (_, index) => candidateOf(index + 3))
    const fits = (batch) => fitsInOneTransaction(messageOf(batch))
    const batches = batchCandidates(candidates, fits, 10)

    expect(batches.flat()).toEqual(candidates)
    batches.forEach((batch) => {
      expect(batch.length).toBeLessThanOrEqual(10)
      expect(fits(batch)).toBe(true)
    })
  })
})

const accountsIn = (base64) => {
  const { messageBytes } = getTransactionDecoder().decode(getBase64Encoder().encode(base64))

  return getCompiledTransactionMessageDecoder().decode(messageBytes).staticAccounts
}

// Stands in for the RPC: any transaction that touches `badAccount` fails its test run
const fakeRpc = (badAccount) => {
  const calls = []
  const simulateTransaction = (base64) => ({
    send: async () => {
      const accounts = accountsIn(base64)
      calls.push(accounts)
      const fails = accounts.includes(badAccount)

      return {
        value: {
          err: fails ? { InstructionError: [2, { Custom: 1n }] } : null,
          logs: [],
          unitsConsumed: BigInt(accounts.length * 1000)
        }
      }
    }
  })

  return { rpc: { simulateTransaction }, calls }
}

describe('testBatches', () => {
  const blockhash = { blockhash: fakeAddress(200), lastValidBlockHeight: 1n }
  const good = [candidateOf(10), candidateOf(11), candidateOf(12)]
  const bad = candidateOf(13)

  it('passes batches that succeed as they are', async () => {
    const { rpc } = fakeRpc(fakeAddress(250))
    const result = await testBatches(rpc, [good], OWNER, blockhash)

    expect(result.skipped).toEqual([])
    expect(result.passed).toHaveLength(1)
    expect(result.passed[0].batch).toEqual(good)
    expect(result.passed[0].unitsConsumed).toBeGreaterThan(0)
  })

  it('splits a failing batch and skips only the account that fails', async () => {
    const { rpc, calls } = fakeRpc(bad.tokenAccount)
    const result = await testBatches(rpc, [[good[0], bad, good[1]], [good[2]]], OWNER, blockhash)

    expect(result.passed.map((item) => item.batch)).toEqual([[good[0]], [good[1]], [good[2]]])
    expect(result.skipped).toEqual([
      expect.objectContaining({ tokenAccount: bad.tokenAccount, reason: expect.any(String) })
    ])

    expect(calls).toHaveLength(5)
  })
})

describe('marketSkipReasonOf', () => {
  const candidate = candidateOf(10, { account: { amount: 5_000_000n, decimals: 6 } })
  const mint = candidate.account.mint
  const pricesOf = (entry) => new Map([[mint, entry]])

  it('lets a token through that Jupiter cannot price', () => {
    expect(marketSkipReasonOf(candidate, new Map())).toBe(null)
  })

  it('lets a token through with thin liquidity and a tiny balance value', () => {
    expect(marketSkipReasonOf(candidate, pricesOf({ usdPrice: 0.19, liquidity: 499 })))
      .toBe(null)
  })

  it('keeps a token Jupiter still trades', () => {
    const cases = [
      { usdPrice: 0.0001, liquidity: 500 },
      { usdPrice: 0.21, liquidity: 10 },
      { usdPrice: Infinity, liquidity: 0 },
      { usdPrice: 0, liquidity: Infinity }
    ]

    cases.forEach((entry) => {
      expect(marketSkipReasonOf(candidate, pricesOf(entry))).toContain('Jupiter still finds')
    })
  })
})

describe('closeEffectProblemsOf', () => {
  const closed = {
    ownerBefore: 1_000_000n,
    ownerAfter: 1_000_000n + 2_039_280n - 7_000n,
    tokenAccountsAfter: [null, { lamports: 0n }],
    tokenAccountCount: 2,
    rentLamports: 2_039_280n,
    feeLamports: 7_000n
  }

  it('accepts a run where every account closed and the deposit came back', () => {
    expect(closeEffectProblemsOf(closed)).toEqual([])
  })

  it('names an account left open and a deposit that went elsewhere', () => {
    const open = { ...closed, tokenAccountsAfter: [null, { lamports: 2_039_280n }] }
    const elsewhere = { ...closed, ownerAfter: closed.ownerBefore - 7_000n }

    expect(closeEffectProblemsOf(open)).toEqual(['a token account is still open'])
    expect(closeEffectProblemsOf(elsewhere)).toEqual([
      'the deposit does not come back to the owner'
    ])
  })

  it('never reads an account left out of the test run as closed', () => {
    const empty = { ...closed, tokenAccountsAfter: [] }
    const short = { ...closed, tokenAccountsAfter: [null] }
    const gap = { ...closed, tokenAccountsAfter: [undefined, null] }
    const unclear = [empty, short, gap]

    unclear.forEach((effect) => {
      expect(closeEffectProblemsOf(effect)).toEqual(['the test run did not show every account'])
    })
  })
})
