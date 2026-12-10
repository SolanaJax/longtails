import { describe, expect, it } from 'vitest'
import {
  hexToOklch,
  oklchToHex,
  paletteOf,
  SCALE,
  sickPaletteOf
} from '@/app/lab/styles/components/tone'

const LOGOS = ['#f8a41b', '#9945ff', '#5ec22e', '#8b5a2b', '#508dcb', '#000000', '#ffffff']

const lightnessOf = (hex) => hexToOklch(hex).l

describe('oklch', () => {
  it('goes there and back', () => {
    LOGOS.forEach((hex) => expect(oklchToHex(hexToOklch(hex))).toBe(hex))
  })
})

describe('paletteOf', () => {
  it('keeps every body in a narrow band of lightness, whatever the logo', () => {
    const bodies = LOGOS.map((hex) => lightnessOf(paletteOf(hex).body))

    bodies.forEach((l) => expect(Math.abs(l - SCALE.body.l)).toBeLessThan(0.1))
  })

  it('never lets a body get loud', () => {
    LOGOS.forEach((hex) => {
      expect(hexToOklch(paletteOf(hex).body).c).toBeLessThanOrEqual(SCALE.body.c + 0.002)
    })
  })

  it('orders the tones from light to ink', () => {
    LOGOS.forEach((hex) => {
      const { light, body, shade, line, ink } = paletteOf(hex)
      const steps = [light, body, shade, line, ink].map(lightnessOf)

      steps.slice(1).forEach((l, index) => expect(l).toBeLessThan(steps[index]))
    })
  })

  it('keeps the logo hue', () => {
    const { h } = hexToOklch(paletteOf('#9945ff').body)

    expect(Math.abs(h - hexToOklch('#9945ff').h)).toBeLessThan(2)
  })

  it('keeps black and white logos grey', () => {
    expect(hexToOklch(paletteOf('#000000').body).c).toBeLessThan(0.02)
  })
})

describe('sickPaletteOf', () => {
  it('drains the colour and turns it green', () => {
    const well = hexToOklch(paletteOf('#9945ff').body)
    const sick = hexToOklch(sickPaletteOf('#9945ff').body)

    expect(sick.c).toBeLessThan(well.c)
    expect(Math.abs(sick.h - 125)).toBeLessThan(Math.abs(well.h - 125))
  })
})
