import { describe, expect, it } from 'vitest'
import { capToLiquidity } from '@/app/lib/holdings/parse'
import { rngOf } from '@/app/lib/seeded'
import { fetchShareOf, saleFetches } from '@/app/lib/school/slippage'

describe('what a sale fetches', () => {
  it('is never more than the listed value or the app\'s cap at the pools', () => {
    const rng = rngOf('slippage')

    for (let round = 0; round < 1000; round += 1) {
      const liquidity = 10 ** (rng.next() * 9)
      const listed = liquidity * 10 ** (rng.next() * 6 - 4)
      const fetched = saleFetches({ listed, liquidity })

      expect(fetched).toBeLessThan(listed)
      expect(fetched).toBeLessThan(capToLiquidity(listed, liquidity))
      expect(fetched).toBeGreaterThan(0)
    }
  })

  it('slips more the bigger the sale is next to the pools', () => {
    expect(fetchShareOf(0.01)).toBeCloseTo(1 / 1.02, 12)
    expect(fetchShareOf(0.12)).toBeCloseTo(0.806, 3)
    expect(fetchShareOf(0.5)).toBe(0.5)
    expect(fetchShareOf(0.1)).toBeGreaterThan(fetchShareOf(0.2))
  })
})
