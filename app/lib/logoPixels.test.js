import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { isLogoPixels, logoPixelsFromImage } from './logoPixels.js'

const SIDE = 48

// An orange coin on white, with a thin dark bar across the middle.
const coin = () => {
  const pixels = []

  for (let y = 0; y < SIDE; y += 1) {
    for (let x = 0; x < SIDE; x += 1) {
      const inside = Math.hypot(x + 0.5 - SIDE / 2, y + 0.5 - SIDE / 2) < SIDE / 2 - 2
      const bar = inside && y >= 22 && y < 24 && x > 8 && x < 40

      if (bar) pixels.push(20, 20, 40)
      else if (inside) pixels.push(240, 140, 0)
      else pixels.push(255, 255, 255)
    }
  }

  return sharp(Buffer.from(pixels), { raw: { width: SIDE, height: SIDE, channels: 3 } })
    .png()
    .toBuffer()
}

const colourAt = (logo, x, y) => logo.colours[Number(logo.rows[y][x])]

describe('logoPixelsFromImage', () => {
  it('gives a round picture in the logo colours', async () => {
    const logo = await logoPixelsFromImage(await coin(), 12)

    expect(isLogoPixels(logo)).toBe(true)
    expect(logo.size).toBe(12)
    expect(logo.rows[0][0]).toBe('.')
    expect(logo.rows[11][11]).toBe('.')
    expect(colourAt(logo, 3, 3)).toBe('#f08c00')
  })

  it('keeps a thin line that covers only part of a pixel', async () => {
    const logo = await logoPixelsFromImage(await coin(), 12)
    const middle = logo.rows[5] + logo.rows[6]

    expect(logo.colours).toContain('#141428')
    expect(middle).toContain(String(logo.colours.indexOf('#141428')))
  })
})

describe('isLogoPixels', () => {
  it('turns away anything that is not a logo picture', () => {
    expect(isLogoPixels(null)).toBe(false)
    expect(isLogoPixels({ size: 2, colours: [], rows: [] })).toBe(false)
    expect(isLogoPixels({ size: 4, colours: ['red'], rows: ['....', '....', '....', '....'] }))
      .toBe(false)

    expect(isLogoPixels({ size: 4, colours: ['#ff0000'], rows: ['..00', '.00.', '0000', '00'] }))
      .toBe(false)

    expect(isLogoPixels({ size: 4, colours: ['#ff0000'], rows: ['..00', '.00.', '0000', '00..'] }))
      .toBe(true)
  })
})
