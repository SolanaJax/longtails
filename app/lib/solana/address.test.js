import { describe, expect, it } from 'vitest'
import { isSolanaAddress, shortAddress } from '@/app/lib/solana/address'

const WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'

describe('isSolanaAddress', () => {
  it('accepts wallet, mint and program addresses', () => {
    expect(isSolanaAddress(WALLET)).toBe(true)
    expect(isSolanaAddress('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBe(true)
    expect(isSolanaAddress('11111111111111111111111111111111')).toBe(true)
  })

  it('does not trim, so the checked value is the value that gets used', () => {
    expect(isSolanaAddress(`  ${ WALLET }\n`)).toBe(false)
    expect(isSolanaAddress(`  ${ WALLET }\n`.trim())).toBe(true)
  })

  it('rejects everything else', () => {
    const bad = [
      '',
      'hello',
      `${ WALLET }x`,
      WALLET.slice(0, 20),
      WALLET.replace('8', '0'),
      '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
      null,
      undefined,
      42,
      {}
    ]

    bad.forEach((value) => expect(isSolanaAddress(value)).toBe(false))
  })
})

describe('shortAddress', () => {
  it('keeps the first and last characters', () => {
    expect(shortAddress(WALLET)).toBe('86xC…2MMY')
    expect(shortAddress(WALLET, 6)).toBe('86xCnP…po2MMY')
  })

  it('leaves short values alone and ignores non-strings', () => {
    expect(shortAddress('abcdefghi')).toBe('abcdefghi')
    expect(shortAddress('abcdefghij')).toBe('abcd…ghij')
    expect(shortAddress(null)).toBe('')
  })
})
