import { describe, expect, it } from 'vitest'
import { MINTS, PROGRAMS } from '@/app/lib/solana/constants'
import {
  displayAmountOf,
  newAccountsRentOf,
  priceImpactProblemOf,
  otherSolCostOf,
  quoteOf,
  saleEffectProblemsOf,
  sellRequestProblem,
  sourceAccountProblem
} from '@/app/lib/solana/sell'
import { fakeAddress } from '@/app/lib/solana/testAddresses'

const OWNER = fakeAddress(1)
const MINT = fakeAddress(4)

const REQUEST = { owner: OWNER, mint: MINT, fraction: 0.5, slippageBps: 100 }

describe('sellRequestProblem', () => {
  it('accepts a normal request', () => {
    expect(sellRequestProblem(REQUEST)).toBe(null)
  })

  it('names the first problem it finds', () => {
    const cases = [
      [{ owner: 'nope' }, 'wallet address'],
      [{ mint: '' }, 'token address'],
      [{ mint: MINTS.wrappedSol }, 'SOL itself'],
      [{ mint: MINTS.wrappedSol2022 }, 'SOL itself'],
      [{ mint: MINTS.usdc }, 'USDC'],
      [{ fraction: 0.3 }, '25%, 50% or all'],
      [{ fraction: '1' }, '25%, 50% or all'],
      [{ slippageBps: 0 }, 'Slippage'],
      [{ slippageBps: 501 }, 'Slippage'],
      [{ slippageBps: 1.5 }, 'Slippage']
    ]

    cases.forEach(([changes, words]) => {
      expect(sellRequestProblem({ ...REQUEST, ...changes })).toContain(words)
    })
  })
})

describe('sourceAccountProblem', () => {
  const source = {
    address: fakeAddress(2),
    program: PROGRAMS.token2022,
    owner: OWNER,
    mint: MINT,
    state: 'initialized',
    amount: 5n,
    decimals: 6
  }

  it('accepts the owner\'s own funded account', () => {
    expect(sourceAccountProblem(source, REQUEST)).toBe(null)
  })

  it('explains why a sale cannot start', () => {
    const cases = [
      [null, 'no main token account'],
      [{ ...source, owner: fakeAddress(9) }, 'another wallet'],
      [{ ...source, mint: fakeAddress(9) }, 'different token'],
      [{ ...source, state: 'frozen' }, 'frozen'],
      [{ ...source, amount: 0n }, 'holds none']
    ]

    cases.forEach(([account, words]) => {
      expect(sourceAccountProblem(account, REQUEST)).toContain(words)
    })
  })
})

describe('quoteOf', () => {
  const build = {
    inAmount: '9939674263834',
    outAmount: '196132300',
    otherAmountThreshold: '194170977',
    slippageBps: 100,
    priceImpactPct: '0.062',
    routePlan: [{ swapInfo: { label: 'Whirlpool' } }]
  }

  it('turns base units into amounts people read', () => {
    const quote = quoteOf({
      build,
      mint: MINT,
      fraction: 0.25,
      source: { amount: 39758697055337n, decimals: 5, uiAmountString: '397586970.55337' },
      fee: 6245n,
      createsUsdcAccount: false
    })

    expect(quote).toEqual({
      mint: MINT,
      fraction: 0.25,
      outputMint: MINTS.usdc,
      outputSymbol: 'USDC',
      inAmount: '9939674263834',
      inUiAmount: '99396742.63834',
      outAmount: '196132300',
      outUiAmount: '196.1323',
      minimumReceived: '194170977',
      minimumReceivedUi: '194.170977',
      priceImpactPct: expect.closeTo(6.2, 9),
      priceImpactWarning: true,
      slippageBps: 100,
      route: ['Whirlpool'],
      createsUsdcAccount: false,
      newAccounts: 0,
      newAccountsRentLamports: '0',
      newAccountsRentSol: '0',
      otherSolCostLamports: '0',
      otherSolCostSol: '0',
      networkFeeLamports: '6245',
      networkFeeSol: '0.000006245',
      elsewhereAmount: null,
      elsewhereUiAmount: null
    })
  })

  it('says how much of the token sits outside the main account, or null when unknown', () => {
    const source = { amount: 39758697055337n, decimals: 5, uiAmountString: '397586970.55337' }
    const quoteWith = (elsewhere) => quoteOf({
      build,
      mint: MINT,
      fraction: 1,
      source,
      fee: 5000n,
      createsUsdcAccount: false,
      elsewhere
    })

    expect(quoteWith(150000n))
      .toMatchObject({ elsewhereAmount: '150000', elsewhereUiAmount: '1.5' })

    expect(quoteWith(0n)).toMatchObject({ elsewhereAmount: '0', elsewhereUiAmount: '0' })
    expect(quoteWith(null)).toMatchObject({ elsewhereAmount: null, elsewhereUiAmount: null })
  })

  it('carries the other SOL cost of the test run in lamports and SOL', () => {
    const quote = quoteOf({
      build,
      mint: MINT,
      fraction: 1,
      source: { amount: 39758697055337n, decimals: 5, uiAmountString: '397586970.55337' },
      fee: 5000n,
      createsUsdcAccount: false,
      otherSolCost: 1_346_200n
    })

    expect(quote).toMatchObject({ otherSolCostLamports: '1346200', otherSolCostSol: '0.0013462' })
  })

  it('only warns about price impact from 5%', () => {
    const quoteAt = (impact) => quoteOf({
      build: { ...build, priceImpactPct: impact },
      mint: MINT,
      fraction: 1,
      source: { amount: 1n, decimals: 6, uiAmountString: '0.000001' },
      fee: 5000n,
      createsUsdcAccount: true
    })

    expect(quoteAt('0.0499').priceImpactWarning).toBe(false)
    expect(quoteAt('0.05').priceImpactWarning).toBe(true)
  })
})

describe('displayAmountOf', () => {
  const plain = { amount: 39758697055337n, decimals: 5, uiAmountString: '397586970.55337' }

  // A tokenized stock: 19458891 base units with 8 decimals show as 0.19967465 in wallets
  const scaled = { amount: 19458891n, decimals: 8, uiAmountString: '0.19967465' }

  it('uses exact decimals for normal tokens', () => {
    expect(displayAmountOf(9939674263834n, plain)).toBe('99396742.63834')
  })

  it('matches the wallet for scaled tokens', () => {
    expect(displayAmountOf(19458891n, scaled)).toBe('0.19967465')
    expect(displayAmountOf(9729445n, scaled)).toBe('0.09983732')
    expect(displayAmountOf(50n, { amount: 100n, decimals: 0, uiAmountString: '200' })).toBe('100')
    expect(displayAmountOf(50n, { amount: 100n, decimals: 2, uiAmountString: '2' })).toBe('1')
  })

  it('falls back to decimals when the RPC gave no display amount', () => {
    expect(displayAmountOf(5n, { amount: 10n, decimals: 1, uiAmountString: null })).toBe('0.5')
  })
})

describe('saleEffectProblemsOf', () => {
  const RENT = 2_039_280n
  const FEE = 6_000n
  const before = { source: 1_000n, target: 50n, ownerLamports: 10_000_000n }
  const expected = { amount: 250n, minimumOut: 100n, networkFee: FEE }

  // A run that opened `rents.length` new accounts and spent `extra` lamports past fee and rent
  const afterOf = (rents = [RENT], extra = 0n) => ({
    source: 750n,
    target: 150n,
    ownerLamports: before.ownerLamports - FEE - newAccountsRentOf(rents) - extra,
    newAccounts: rents
  })

  const problemsOf = (after) => saleEffectProblemsOf({ before, after, expected })

  it('accepts a run that matches the quote, with 0, 1 or 3 new token accounts', () => {
    expect(problemsOf(afterOf([]))).toEqual([])
    expect(problemsOf(afterOf([RENT]))).toEqual([])
    expect(problemsOf(afterOf([RENT, RENT, 2_074_080n]))).toEqual([])
  })

  it('allows up to 2,000,000 lamports of other SOL cost, and not a lamport more', () => {
    const tooMuch = ['costs more SOL than the fee, the new token accounts and the allowed extra']

    expect(problemsOf(afterOf([], 1_346_200n))).toEqual([])
    expect(problemsOf(afterOf([], 2_000_000n))).toEqual([])
    expect(problemsOf(afterOf([RENT, RENT, RENT], 2_000_000n))).toEqual([])
    expect(problemsOf(afterOf([], 2_000_001n))).toEqual(tooMuch)
    expect(problemsOf(afterOf([RENT, RENT, RENT], 2_000_001n))).toEqual(tooMuch)
  })

  it('never counts SOL moved into a new account as more than one deposit', () => {
    const stuffed = 50_000_000n
    const after = {
      ...afterOf([]),
      ownerLamports: before.ownerLamports - FEE - stuffed,
      newAccounts: [stuffed]
    }

    expect(problemsOf(after))
      .toEqual(['costs more SOL than the fee, the new token accounts and the allowed extra'])
  })

  it('counts as other SOL cost only what is left after the fee and the new accounts', () => {
    const otherOf = (after) => otherSolCostOf({ before, after, expected })

    expect(otherOf(afterOf([]))).toBe(0n)
    expect(otherOf(afterOf([RENT, RENT, 2_074_080n]))).toBe(0n)
    expect(otherOf(afterOf([], 1_346_200n))).toBe(1_346_200n)
    expect(otherOf(afterOf([RENT], 1_346_200n))).toBe(1_346_200n)
    expect(otherOf({ ...afterOf([]), ownerLamports: before.ownerLamports })).toBe(0n)
  })

  it('names every way the run can differ from the quote', () => {
    const cases = [
      [{ source: 700n }, 'tokens sold do not match the quote'],
      [{ source: 800n }, 'tokens sold do not match the quote'],
      [{ target: 149n }, 'USDC received is below the minimum']
    ]

    cases.forEach(([changes, words]) => {
      expect(problemsOf({ ...afterOf(), ...changes }).join()).toContain(words)
    })
  })

  it('never reads a closed or unreadable account as empty, even for a full sale', () => {
    const full = { ...expected, amount: 1_000n }
    const missing = [
      { source: null },
      { target: null },
      { ownerLamports: null },
      { newAccounts: [RENT, null] },
      { newAccounts: [0n] }
    ]

    expect(saleEffectProblemsOf({ before, after: { ...afterOf(), source: 0n }, expected: full }))
      .toEqual([])

    missing.forEach((changes) => {
      expect(problemsOf({ ...afterOf(), ...changes }))
        .toEqual(['an account is missing after the test run'])
    })
  })
})

describe('priceImpactProblemOf', () => {
  it('lets a known, small price impact through', () => {
    expect(priceImpactProblemOf({ priceImpactPct: '0.062' })).toBe(null)
    expect(priceImpactProblemOf({ priceImpactPct: '0.3' })).toBe(null)
  })

  it('stops a sale that moves the price too much', () => {
    expect(priceImpactProblemOf({ priceImpactPct: '0.31' })).toBe(
      'Selling this much would move the price by 31.0%. Try a smaller trim.'
    )
  })

  it('stops the sale when Jupiter left the price impact out', () => {
    const broken = [{}, { priceImpactPct: null }, { priceImpactPct: '' }, { priceImpactPct: 'n/a' }]

    broken.forEach((build) => {
      expect(priceImpactProblemOf(build)).toContain('Jupiter did not say how much this sale')
    })
  })
})
