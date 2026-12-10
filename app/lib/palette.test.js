import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LOGO_PIXELS } from './logoPixels.js'
import { cachedLogoPixelsOf, paletteFromImage, paletteOf, resetPalettes } from './palette.js'

const image = async (width, height, pixels) => {
  return sharp(Buffer.from(pixels), { raw: { width, height, channels: 3 } }).png().toBuffer()
}

// Left half orange, right quarter white, last quarter dark blue.
const logo = () => {
  const pixels = []

  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      if (x < 4) pixels.push(240, 140, 0)
      else if (x < 6) pixels.push(255, 255, 255)
      else pixels.push(10, 30, 120)
    }
  }

  return image(8, 8, pixels)
}

const distanceTo = (hex, [r, g, b]) => {
  const channel = (start) => parseInt(hex.slice(start, start + 2), 16)

  return Math.hypot(channel(1) - r, channel(3) - g, channel(5) - b)
}

afterEach(() => vi.unstubAllGlobals())

describe('paletteFromImage', () => {
  it('puts the strongest vivid colour first', async () => {
    const palette = await paletteFromImage(await logo())

    expect(palette.length).toBeGreaterThanOrEqual(3)
    expect(palette.length).toBeLessThanOrEqual(5)
    expect(distanceTo(palette[0], [240, 140, 0])).toBeLessThan(12)
    expect(palette.every((colour) => /^#[0-9a-f]{6}$/.test(colour))).toBe(true)
  })

  it('pads a one-colour logo to three colours', async () => {
    const pixels = Array.from({ length: 16 }, () => [200, 0, 0]).flat()
    const palette = await paletteFromImage(await image(4, 4, pixels))

    expect(palette).toHaveLength(3)
    expect(palette[0]).toBe('#c80000')
  })
})

describe('paletteOf', () => {
  it('downloads once per URL and gives null when the image fails', async () => {
    const png = await logo()
    const fetchMock = vi.fn(async (url) => {
      return url.includes('broken')
        ? new Response('nope', { status: 404 })
        : new Response(png)
    })

    vi.stubGlobal('fetch', fetchMock)

    const first = await paletteOf('https://example.com/logo.png')
    const second = await paletteOf('https://example.com/logo.png')

    expect(second).toEqual(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await paletteOf('https://example.com/broken.png')).toBeNull()
    expect(await paletteOf(null)).toBeNull()
  })

  it('keeps the logo as a pixel picture from the same download', async () => {
    resetPalettes()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(await logo())))

    expect(cachedLogoPixelsOf('https://example.com/pixels.png')).toBeNull()

    await paletteOf('https://example.com/pixels.png')
    const pixels = cachedLogoPixelsOf('https://example.com/pixels.png')

    expect(pixels.size).toBe(LOGO_PIXELS)
    expect(pixels.rows).toHaveLength(LOGO_PIXELS)
    expect(pixels.colours.length).toBeGreaterThan(0)
  })
})
