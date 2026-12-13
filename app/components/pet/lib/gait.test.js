import { describe, expect, it } from 'vitest'
import { stepAt, stopSteps, travelAt } from '@/app/components/pet/lib/gait'
import { travelFrames } from '@/app/components/pet/lib/travel'

describe('planted paws', () => {
  it.each([2, 3, 4, 5])('plays every cell of a stride at scale %i', (unit) => {
    const node = { dataset: {}, hasAttribute: () => false }

    for (let x = 0; x <= 32 * unit; x += 1) {
      stepAt(node, x / unit)
      const { step, half } = node.dataset

      expect(2 * Number(step) + Number(half)).toBe(Math.round(x / unit) % 16)
    }
    stopSteps(node)
    expect(node.dataset).toEqual({})
  })

  it('uses the last visible travel frame for the guest and toy visits', () => {
    const frames = travelFrames({ x: -160, y: 0 }, { x: 0, y: 0 }, 1900)

    expect(travelAt(frames, 0.01, 160)).toBe(0)
    expect(travelAt(frames, 0.51, 160)).toBe(80)
    expect(travelAt(frames, 1, 160)).toBe(160)
  })
})
