import { describe, expect, it } from 'vitest'
import {
  MAX_MINTS,
  MAX_SIGNATURES,
  cleanAddress,
  cleanBlockHeight,
  cleanChoice,
  cleanMintList,
  cleanSignatureList,
  cleanUsdCents,
  fractionOfPercent
} from '@/app/lib/api/validate'

const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

describe('cleanAddress', () => {
  it('accepts a Solana address and trims it', () => {
    expect(cleanAddress(` ${ JUP } `)).toBe(JUP)
  })

  it('rejects anything else', () => {
    expect(cleanAddress('toly.sol')).toBe(null)
    expect(cleanAddress('')).toBe(null)
    expect(cleanAddress(42)).toBe(null)
    expect(cleanAddress(null)).toBe(null)
    expect(cleanAddress(`${ JUP }x`)).toBe(null)
  })
})

describe('fractionOfPercent', () => {
  it('only allows 25, 50 and 100', () => {
    expect(fractionOfPercent(25)).toBe(0.25)
    expect(fractionOfPercent(50)).toBe(0.5)
    expect(fractionOfPercent(100)).toBe(1)
    expect(fractionOfPercent(75)).toBe(null)
    expect(fractionOfPercent('25')).toBe(null)
    expect(fractionOfPercent(25.5)).toBe(null)
    expect(fractionOfPercent('constructor')).toBe(null)
  })
})

describe('cleanChoice', () => {
  it('returns the value only when it is one of the choices', () => {
    expect(cleanChoice('24h', ['1h', '24h'])).toBe('24h')
    expect(cleanChoice('2y', ['1h', '24h'])).toBe(null)
  })
})

describe('cleanMintList', () => {
  it('treats a missing list as all', () => {
    expect(cleanMintList(undefined)).toEqual({ all: true, mints: [] })
  })

  it('cleans and removes repeats', () => {
    expect(cleanMintList([JUP, BONK, JUP])).toEqual({ all: false, mints: [JUP, BONK] })
  })

  it('rejects broken or oversized lists', () => {
    expect(cleanMintList('JUP')).toBe(null)
    expect(cleanMintList([JUP, 'nope'])).toBe(null)
    expect(cleanMintList(Array.from({ length: MAX_MINTS + 1 }, () => JUP))).toBe(null)
  })
})

const SIGNATURE = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tj' +
  'F3ZpRzrFmBV6UjKdiSZkQUW'

describe('cleanSignatureList', () => {
  it('accepts a comma separated list and drops repeats', () => {
    expect(cleanSignatureList(`${ SIGNATURE }, ${ SIGNATURE }`)).toEqual([SIGNATURE])
  })

  it('rejects anything else', () => {
    const tooMany = Array.from({ length: MAX_SIGNATURES + 1 }, () => SIGNATURE).join(',')

    expect(cleanSignatureList(null)).toBe(null)
    expect(cleanSignatureList('')).toBe(null)
    expect(cleanSignatureList(JUP)).toBe(null)
    expect(cleanSignatureList(`${ SIGNATURE },nope`)).toBe(null)
    expect(cleanSignatureList(tooMany)).toBe(null)
  })
})

describe('cleanBlockHeight', () => {
  it('reads digits as a bigint and anything else as unknown', () => {
    expect(cleanBlockHeight('325000123')).toBe(325000123n)
    expect(cleanBlockHeight('')).toBe(null)
    expect(cleanBlockHeight('-1')).toBe(null)
    expect(cleanBlockHeight('1e9')).toBe(null)
    expect(cleanBlockHeight('9'.repeat(16))).toBe(null)
    expect(cleanBlockHeight(null)).toBe(null)
  })
})

describe('cleanUsdCents', () => {
  it('takes dollars as text or a number and refuses anything else', () => {
    expect(cleanUsdCents('20')).toBe(2000n)
    expect(cleanUsdCents(1)).toBe(100n)
    expect(cleanUsdCents('1.234')).toBe(null)
    expect(cleanUsdCents(true)).toBe(null)
  })
})
