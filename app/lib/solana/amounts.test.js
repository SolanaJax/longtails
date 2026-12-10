import { describe, expect, it } from 'vitest'
import {
  centsText,
  feedUsdOf,
  fractionOf,
  isSellFraction,
  lamportsToSol,
  toUiAmount,
  usdCentsOf
} from '@/app/lib/solana/amounts'

describe('fractionOf', () => {
  it('sells all of the balance exactly', () => {
    expect(fractionOf(39758697055337n, 1)).toBe(39758697055337n)
    expect(fractionOf('1', 1)).toBe(1n)
  })

  it('rounds trims down so it never sells more than held', () => {
    expect(fractionOf(39758697055337n, 0.25)).toBe(9939674263834n)
    expect(fractionOf(39758697055337n, 0.5)).toBe(19879348527668n)
    expect(fractionOf(3n, 0.5)).toBe(1n)
    expect(fractionOf(3n, 0.25)).toBe(0n)
    expect(fractionOf(1n, 0.5)).toBe(0n)
  })

  it('stays exact beyond the safe integer range', () => {
    const huge = 18446744073709551615n

    expect(fractionOf(huge, 0.25)).toBe(4611686018427387903n)
    expect(fractionOf(huge, 0.5) * 2n + 1n).toBe(huge)
  })

  it('refuses fractions the app does not offer', () => {
    expect(() => fractionOf(100n, 0.3)).toThrow()
    expect(() => fractionOf(100n, 0)).toThrow()
    expect(() => fractionOf(100n, 1.5)).toThrow()
  })
})

describe('isSellFraction', () => {
  it('only allows 25%, 50% and all', () => {
    expect([0.25, 0.5, 1].every(isSellFraction)).toBe(true)
    expect([0, 0.1, 0.75, 2, '1', null].some(isSellFraction)).toBe(false)
  })
})

describe('toUiAmount', () => {
  it('places the decimal point for real token decimals', () => {
    expect(toUiAmount(39758697055337n, 5)).toBe('397586970.55337')
    expect(toUiAmount('9700000000', 6)).toBe('9700')
    expect(toUiAmount(315445n, 9)).toBe('0.000315445')
    expect(toUiAmount(100n, 0)).toBe('100')
    expect(toUiAmount(0n, 6)).toBe('0')
  })

  it('trims trailing zeros only after the point', () => {
    expect(toUiAmount(1500000n, 6)).toBe('1.5')
    expect(toUiAmount(1000000n, 6)).toBe('1')
    expect(toUiAmount(10n, 0)).toBe('10')
  })
})

describe('lamportsToSol', () => {
  it('uses 9 decimals', () => {
    expect(lamportsToSol(2039280n)).toBe('0.00203928')
    expect(lamportsToSol(1000000000n)).toBe('1')
  })
})

describe('usdCentsOf', () => {
  it('reads dollars as text or a number, in whole cents', () => {
    expect(usdCentsOf('5')).toBe(500n)
    expect(usdCentsOf('2.5')).toBe(250n)
    expect(usdCentsOf(' 2.50 ')).toBe(250n)
    expect(usdCentsOf(5.25)).toBe(525n)
    expect(usdCentsOf('0.01')).toBe(1n)
  })

  it('refuses more than 2 decimals, signs, words and huge numbers', () => {
    const broken = ['5.251', '-5', '+5', '5e2', '', '.5', '5.', 'five', '1 000', '12345678', null,
      undefined, NaN, Infinity, 0.1 + 0.2, 1e21, [5], { usd: 5 }]

    broken.forEach((value) => expect(usdCentsOf(value)).toBe(null))
  })
})

describe('centsText', () => {
  it('writes cents as dollars with 2 decimals', () => {
    expect(centsText(320n)).toBe('3.20')
    expect(centsText(5n)).toBe('0.05')
    expect(centsText(50_000n)).toBe('500.00')
  })
})

describe('feedUsdOf', () => {
  it('takes a typed amount from $0.50 to $500, as dollars with 2 decimals', () => {
    expect(feedUsdOf('0.5')).toBe('0.50')
    expect(feedUsdOf('20')).toBe('20.00')
    expect(feedUsdOf('500')).toBe('500.00')
  })

  it('refuses amounts outside the limits or that cannot be read', () => {
    ['0.49', '500.01', '', 'abc', '1.234'].forEach((typed) => expect(feedUsdOf(typed)).toBe(null))
  })
})
