import { describe, expect, it } from 'vitest'
import { arcFrames } from '@/app/components/habitat/arc'

describe('reward flight', () => {
  it('lands on the counter and never tweens between pixels', () => {
    const frames = arcFrames({ x: 319.9, y: 430.4 }, { x: 36.3, y: 49.6 })

    expect(frames[0].transform).toBe('translate(320px, 430px)')
    expect(frames.at(-1).transform).toBe('translate(36px, 50px)')
    for (const frame of frames) {
      expect(frame.transform).toMatch(/^translate\(\d+px, \d+px\)$/)
      expect(frame.easing).toBe('step-end')
    }
  })

  it('keeps an arc between two header keys inside the screen', () => {
    const frames = arcFrames({ x: 20, y: 26 }, { x: 240, y: 26 })

    expect(frames[7].transform).toBe('translate(130px, 18px)')
  })
})
