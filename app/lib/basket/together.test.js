import { describe, expect, it } from 'vitest'
import { togetherOf } from '@/app/lib/basket/together'
import { DAY } from '@/app/lib/format'

const points = (...prices) => prices.map((close, i) => ({ t: i * DAY, close }))

describe('moving together', () => {
  it('counts shared rises and falls and leaves still days still', () => {
    const left = points(2, 3, 3, 2, 1)
    const right = points(3, 4, 4, 2, 5).reverse()
    const result = togetherOf(left, right, 5 * DAY)

    expect(result.matches).toBe(2)
    expect(result.moves.map(({ a, b }) => [a, b])).toEqual([[1, 1], [0, 0], [-1, -1], [-1, 1]])
  })

  it('excludes today, future points and moves outside the last month', () => {
    const line = points(...Array.from({ length: 42 }, (_, i) => i + 1))
    const result = togetherOf(line, line, 40.5 * DAY)

    expect(result.matches).toBe(30)
    expect(result.moves[0].day).toBe(10 * DAY)
    expect(result.moves.at(-1).day).toBe(39 * DAY)
  })

  it('drops both moves around a missing, invalid or ambiguous price', () => {
    const all = points(1, 2, 3, 4, 5)
    const missing = all.filter((point) => point.t !== 2 * DAY)
    const double = [...all, { t: 2.5 * DAY, close: 9 }]

    for (const line of [missing, double, points(1, 2, NaN, 4, 5), points(1, 2, 0, 4, 5)]) {
      const result = togetherOf(all, line, 5 * DAY)
      expect(result.moves.map(({ day }) => day)).toEqual([DAY, 4 * DAY])
    }
  })

  it('hides the panel without a shared move', () => {
    expect(togetherOf(null, [], 3 * DAY)).toBeNull()
    expect(togetherOf(points(1, 2), points(3), 2 * DAY)).toBeNull()
  })
})
