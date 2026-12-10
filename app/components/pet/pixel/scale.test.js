import { describe, expect, it } from 'vitest'
import {
  CLASSIC,
  classicFrameOf,
  frameOf,
  gridPixelOf,
  GROUND
} from '@/app/components/pet/pixel/scale'

// Every size a pet is drawn at somewhere in the app.
const SIZES = [40, 56, 64, 84, 96, 100, 110, 112, 120, 128, 140, 150, 160]

// Where a picture's ground line lands on screen, and where its art starts and ends, in pixels.
const placeOf = (viewBox, size, scene, ground) => {
  const [left, top, view] = viewBox.split(' ').map(Number)
  const scale = size / view

  return {
    left: -left * scale,
    top: -top * scale,
    bottom: (scene - top) * scale,
    ground: (ground - top) * scale
  }
}

describe('the pet frames', () => {
  it('keep every grid pixel on whole screen pixels', () => {
    SIZES.forEach((size) => {
      const place = placeOf(classicFrameOf(size), size, CLASSIC.SCENE, CLASSIC.GROUND)

      expect(place.left).toBeCloseTo(Math.round(place.left), 9)
      expect(place.top).toBeCloseTo(Math.round(place.top), 9)
    })
  })

  it('stand old pets on the hand-drawn ground line without cutting them off', () => {
    SIZES.forEach((size) => {
      const hero = placeOf(frameOf(size), size, 32, GROUND)
      const classic = placeOf(classicFrameOf(size), size, CLASSIC.SCENE, CLASSIC.GROUND)
      const twoGridPixels = gridPixelOf(size, CLASSIC.SCENE) * 2
      const gap = Math.abs(classic.ground - hero.ground)

      expect(classic.top).toBeGreaterThanOrEqual(0)
      expect(classic.bottom).toBeLessThanOrEqual(size)
      if (size >= 64) expect(gap).toBeLessThanOrEqual(twoGridPixels)
    })
  })
})
