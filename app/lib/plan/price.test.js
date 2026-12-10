import { describe, expect, it } from 'vitest'
import { longZerosOf, shortZerosOf } from '@/app/lib/format'
import { priceBesideOf, worthOf } from '@/app/lib/plan/price'
import { printedOf } from '@/app/lib/plan/round'

describe('printing a price', () => {
  it('counts the zeros of a tiny price, from 4 zeros on', () => {
    expect(shortZerosOf('$0.00000000064')).toBe('$0.0₉64')
    expect(shortZerosOf('$0.000012')).toBe('$0.0₄12')
    expect(shortZerosOf('$0.0001234')).toBe('$0.0001234')
    expect(shortZerosOf('$0.01510')).toBe('$0.01510')
    expect(shortZerosOf('$1,234')).toBe('$1,234')
    expect(priceBesideOf(0.00000000064)).toBe('$0.0₉64')
  })

  it('writes counted zeros out again to read a price back', () => {
    expect(longZerosOf('Day 30: $0.0₉64, under')).toBe('Day 30: $0.00000000064, under')
    expect(longZerosOf('$0.0₁₂5')).toBe('$0.0000000000005')

    const prices = [0.00000000064, 0.0000123, 0.000045678, 0.5, 1234]

    prices.forEach((price) => {
      expect(Number(longZerosOf(priceBesideOf(price)).replace(/[$,]/g, ''))).toBe(printedOf(price))
    })
  })

  it('gives a price the decimals of the prices beside it', () => {
    expect(priceBesideOf(0.0151, [0.0151, 0.01716])).toBe('$0.01510')
    expect(priceBesideOf(0.445, [0.445, 0.4451])).toBe('$0.4450')
  })

  it('prints dollars a round is worth as money, and a price\'s digits under a cent', () => {
    expect(worthOf(2.18312)).toBe('$2.18')
    expect(worthOf(0.44261)).toBe('$0.44')
    expect(worthOf(0.0042)).toBe('$0.0042')
  })
})
