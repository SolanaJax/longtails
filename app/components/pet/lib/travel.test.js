import { describe, expect, it } from 'vitest'
import { travelFrames } from '@/app/components/pet/lib/travel'

describe('field travel', () => {
  it.each([0, 700, 900, 1600])('lands on the same pixel in either direction in %i ms', (ms) => {
    const start = { x: -124.4, y: 1.25 }
    const end = { x: 65.2, y: -117.67 }
    const frames = travelFrames(start, end, ms)

    expect(frames).toEqual(travelFrames(end, start, ms).reverse())
    expect(frames[0].transform).toBe('translate(-124px, 1px)')
    expect(frames.at(-1).transform).toBe('translate(65px, -118px)')
    frames.forEach(({ transform, easing }) => {
      expect(transform).toMatch(/^translate\(-?\d+px, -?\d+px\)$/)
      expect(easing).toBe('step-end')
    })
  })
})
