import { describe, expect, it } from 'vitest'
import { MINTS } from '@/app/lib/solana/constants'
import {
  bowlProblem,
  feedEffectProblemsOf,
  feedMintProblem,
  feedPriceImpactProblemOf,
  feedQuoteOf,
  feedRequestProblem,
  feedTargetProblem
} from '@/app/lib/solana/feed'
import { fakeAddress } from '@/app/lib/solana/testAddresses'

const OWNER = fakeAddress(1)
const MINT = fakeAddress(4)

const REQUEST = { owner: OWNER, mint: MINT, usdCents: 500n }

describe('feedRequestProblem', () => {
  it('accepts a feed from $0.50 to $500', () => {
    expect(feedRequestProblem(REQUEST)).toBe(null)
    expect(feedRequestProblem({ ...REQUEST, usdCents: 50n })).toBe(null)
    expect(feedRequestProblem({ ...REQUEST, usdCents: 50_000n })).toBe(null)
  })

  it('refuses each thing a feed cannot be, in plain words', () => {
    const cases = [
      [{ owner: 'nope' }, 'That wallet address does not look right.'],
      [{ mint: 'nope' }, 'That token address does not look right.'],
      [{ mint: MINTS.wrappedSol }, 'SOL cannot be bought here. A feed buys the pet\'s own token.'],
      [{ mint: MINTS.usdc }, 'Stablecoins are what the bowl holds, so a feed cannot buy them.'],
      [
        { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' },
        'Stablecoins are what the bowl holds, so a feed cannot buy them.'
      ],
      [{ usdCents: 5 }, 'A feed needs an amount in dollars, like 5 or 2.50.'],
      [{ usdCents: 49n }, 'A feed is at least $0.50.'],
      [{ usdCents: 50_001n }, 'A feed is at most $500.00.']
    ]

    cases.forEach(([changes, problem]) => {
      expect(feedRequestProblem({ ...REQUEST, ...changes })).toBe(problem)
    })
  })
})

describe('feedMintProblem', () => {
  const MINT_INFO = { paused: false, startsFrozen: false, nonTransferable: false }

  it('allows an ordinary token, also one with a freeze authority or a transfer fee', () => {
    expect(feedMintProblem(MINT_INFO)).toBe(null)
    expect(feedMintProblem({ ...MINT_INFO, transferFeeBps: 420 })).toBe(null)
  })

  it('refuses what cannot be held after buying', () => {
    expect(feedMintProblem(null)).toBe('That address is not a token.')
    expect(feedMintProblem({ ...MINT_INFO, paused: true })).toContain('paused')
    expect(feedMintProblem({ ...MINT_INFO, startsFrozen: true })).toContain('start frozen')
    expect(feedMintProblem({ ...MINT_INFO, nonTransferable: true })).toContain('cannot be moved')
  })
})

describe('bowlProblem', () => {
  const FIVE_DOLLARS = { amount: 5_000_000n }

  it('passes a bowl that holds enough', () => {
    expect(bowlProblem({ amount: 5_000_000n, state: 'initialized' }, FIVE_DOLLARS)).toBe(null)
  })

  it('says how much the bowl has, rounded down to the cent', () => {
    expect(bowlProblem({ amount: 3_209_999n, state: 'initialized' }, FIVE_DOLLARS))
      .toBe('Your bowl only has $3.20.')

    expect(bowlProblem({ amount: 4_999_999n, state: 'initialized' }, FIVE_DOLLARS))
      .toBe('Your bowl only has $4.99.')
  })

  it('names an empty, missing or frozen bowl', () => {
    expect(bowlProblem(null, FIVE_DOLLARS)).toContain('Your bowl is empty.')
    expect(bowlProblem({ amount: 0n, state: 'initialized' }, FIVE_DOLLARS))
      .toContain('Your bowl is empty.')

    expect(bowlProblem({ amount: 9_000_000n, state: 'frozen' }, FIVE_DOLLARS))
      .toContain('frozen')
  })
})

describe('feedTargetProblem', () => {
  const ACCOUNT = { owner: OWNER, mint: MINT, state: 'initialized' }

  it('is fine with no account yet, or the owner\'s own one', () => {
    expect(feedTargetProblem(null, REQUEST)).toBe(null)
    expect(feedTargetProblem(ACCOUNT, REQUEST)).toBe(null)
  })

  it('refuses another wallet\'s account, another token or a frozen account', () => {
    expect(feedTargetProblem({ ...ACCOUNT, owner: fakeAddress(2) }, REQUEST))
      .toContain('another wallet')

    expect(feedTargetProblem({ ...ACCOUNT, mint: fakeAddress(5) }, REQUEST))
      .toContain('different token')

    expect(feedTargetProblem({ ...ACCOUNT, state: 'frozen' }, REQUEST)).toContain('frozen')
  })
})

describe('feedPriceImpactProblemOf', () => {
  it('speaks about buying, allows up to 30% and refuses an unknown impact', () => {
    expect(feedPriceImpactProblemOf({ priceImpactPct: '0.3' })).toBe(null)
    expect(feedPriceImpactProblemOf({ priceImpactPct: '0.31' }))
      .toBe('This buy would push the price up by 31.0%. Try a smaller feed.')

    expect(feedPriceImpactProblemOf({})).toContain('did not say how much this buy')
    expect(feedPriceImpactProblemOf({ priceImpactPct: 'n/a' })).toContain('did not say')
  })
})

describe('feedEffectProblemsOf', () => {
  const FEE = 6_000n
  const RENT = 2_039_280n
  const before = { source: 10_000_000n, target: 0n, ownerLamports: 10_000_000n }
  const expected = { amount: 5_000_000n, minimumOut: 1_000n, networkFee: FEE }

  const afterOf = (changes = {}) => ({
    source: 5_000_000n,
    target: 1_010n,
    ownerLamports: before.ownerLamports - FEE - RENT,
    newAccounts: [RENT],
    ...changes
  })

  const problemsOf = (after) => feedEffectProblemsOf({ before, after, expected })

  it('accepts a run that spent exactly the USDC and got at least the minimum', () => {
    expect(problemsOf(afterOf())).toEqual([])
    expect(problemsOf(afterOf({ target: 1_000n }))).toEqual([])
  })

  it('names a run that spent other USDC, got too few tokens or too much SOL', () => {
    expect(problemsOf(afterOf({ source: 4_999_999n })))
      .toEqual(['USDC spent does not match the quote'])

    expect(problemsOf(afterOf({ target: 999n })))
      .toEqual(['tokens received are below the minimum'])

    expect(problemsOf(afterOf({ ownerLamports: afterOf().ownerLamports - 2_000_001n })))
      .toEqual(['costs more SOL than the fee, the new token accounts and the allowed extra'])
  })

  it('never reads a token account missing after the run as empty', () => {
    expect(problemsOf(afterOf({ target: null })))
      .toEqual(['an account is missing after the test run'])

    expect(problemsOf(afterOf({ newAccounts: [null] })))
      .toEqual(['an account is missing after the test run'])
  })
})

describe('feedQuoteOf', () => {
  const build = {
    inAmount: '5000000',
    outAmount: '286741504050',
    otherAmountThreshold: '283874089010',
    slippageBps: 100,
    priceImpactPct: '0.062',
    routePlan: [{ swapInfo: { label: 'Whirlpool' } }]
  }

  const run = {
    newAccounts: 1,
    newAccountsRent: 2_039_280n,
    otherSolCost: 0n,
    received: 286741504050n,
    targetAfter: null
  }

  it('turns base units into amounts people read, with the price per token', () => {
    const quote = feedQuoteOf({
      build,
      mint: MINT,
      usdCents: 500n,
      decimals: 5,
      fee: 6245n,
      run,
      transferFeeBps: 0,
      opensTokenAccount: true
    })

    expect(quote).toEqual({
      mint: MINT,
      usd: '5.00',
      inputMint: MINTS.usdc,
      inputSymbol: 'USDC',
      inAmount: '5000000',
      inUiAmount: '5',
      outAmount: '286741504050',
      outUiAmount: '2867415.0405',
      minimumReceived: '283874089010',
      minimumReceivedUi: '2838740.8901',
      outputDecimals: 5,
      pricePerTokenUsd: 5 / 2867415.0405,
      priceImpactPct: expect.closeTo(6.2, 9),
      priceImpactWarning: true,
      slippageBps: 100,
      route: ['Whirlpool'],
      transferFeeBps: 0,
      opensTokenAccount: true,
      newAccounts: 1,
      newAccountsRentLamports: '2039280',
      newAccountsRentSol: '0.00203928',
      otherSolCostLamports: '0',
      otherSolCostSol: '0',
      networkFeeLamports: '6245',
      networkFeeSol: '0.000006245',
      testRunReceived: '286741504050'
    })
  })

  it('shows scaled tokens the way the wallet does, from the run\'s own balance', () => {
    const targetAfter = { amount: 1_000_000n, decimals: 6, uiAmountString: '2' }
    const quote = feedQuoteOf({
      build: { ...build, outAmount: '500000', otherAmountThreshold: '495000' },
      mint: MINT,
      usdCents: 500n,
      decimals: 6,
      fee: 5000n,
      run: { ...run, targetAfter }
    })

    expect(quote.outUiAmount).toBe('1')
    expect(quote.minimumReceivedUi).toBe('0.99')
    expect(quote.pricePerTokenUsd).toBe(5)
  })
})
