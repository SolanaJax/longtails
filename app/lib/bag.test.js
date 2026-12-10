import { describe, expect, it } from 'vitest'
import { bagValueText, capNoteOf, isCappedBag, valueKindOf } from '@/app/lib/bag'

describe('capped bags', () => {
  it('is capped only when the listed value is more than 1% above the pool value', () => {
    expect(isCappedBag({ valueUsd: 86_900, listedValueUsd: 803_000 })).toBe(true)
    expect(isCappedBag({ valueUsd: 100, listedValueUsd: 100.9 })).toBe(false)
    expect(isCappedBag({ valueUsd: 100, listedValueUsd: null })).toBe(false)
    expect(isCappedBag({ valueUsd: 100 })).toBe(false)
    expect(isCappedBag(null)).toBe(false)
  })

  it('says "up to" and explains the cap', () => {
    const holding = { valueUsd: 86_900, listedValueUsd: 803_000 }

    expect(bagValueText(holding)).toBe('up to $86.9K')
    expect(capNoteOf(holding)).toBe(
      'The listed price says $803K, but one sale can take out at most the other side of its ' +
        'pools, about $86.9K.'
    )

    expect(bagValueText({ valueUsd: 50 })).toBe('$50')
    expect(capNoteOf({ valueUsd: 50 })).toBe(null)
  })

  it('says "about" what one sale fetches when that is the smaller number', () => {
    const holding = { valueUsd: 1680, listedValueUsd: 4200, saleUsd: 1680 }
    const poolsSmaller = { valueUsd: 2800, listedValueUsd: 4200, saleUsd: 3150 }

    expect(bagValueText(holding)).toBe('about $1.7K')
    expect(capNoteOf(holding)).toBe(
      'The listed price says $4.2K, but sold in one go it would fetch about $1.7K.'
    )

    expect(bagValueText(poolsSmaller)).toBe('up to $2.8K')
  })

  it('names which number a bag value is', () => {
    expect(valueKindOf({ valueUsd: 1680, listedValueUsd: 4200, saleUsd: 1680 })).toBe('sale')
    expect(valueKindOf({ valueUsd: 2800, listedValueUsd: 4200, saleUsd: 3150 })).toBe('pools')
    expect(valueKindOf({ valueUsd: 100, listedValueUsd: 100.5, saleUsd: 100 })).toBe('listed')
    expect(valueKindOf({ valueUsd: 50 })).toBe('listed')
    expect(valueKindOf(null)).toBe('listed')
    expect(valueKindOf({ valueUsd: 1800, valueKind: 'ghost' })).toBe('ghost')
  })

  it('shows no dollars for a ghost\'s bag', () => {
    const ghost = { valueUsd: 1800, listedValueUsd: 1800, valueKind: 'ghost' }

    expect(bagValueText(ghost)).toBe('Can\'t be sold')
    expect(bagValueText(ghost)).not.toMatch(/\$/)
    expect(capNoteOf(ghost)).toBe(
      'Its pools are empty or nearly empty and nobody traded it today, so there is no one to sell to.'
    )
  })
})
