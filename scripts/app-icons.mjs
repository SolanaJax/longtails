// Draws the app icons from the pixel logo pet: the pet standing on grass under a clear sky, the
// same world as in the app. Every grid pixel is a whole number of screen pixels, so nothing is
// blurred.
//
//   node scripts/app-icons.mjs
//
// Writes public/icons/*.png and app/favicon.ico. Run it again after the logo pet changes.

import { mkdir, writeFile } from 'node:fs/promises'
import { createJiti } from 'jiti'
import sharp from 'sharp'

const ROOT = new URL('../', import.meta.url)
const ICONS = new URL('public/icons/', ROOT)
const FAVICON = new URL('app/favicon.ico', ROOT)

// The light theme's clear sky and grass, from app/globals.css.
const SKY = '#a9dcff'
const GRASS = '#a9d774'
const GRASS_EDGE = '#6fa443'

// petShare is how much of the icon the pet may fill. A maskable icon keeps the pet inside the
// middle circle that every phone shape leaves visible.
const ICON_ROWS = [
  { file: 'icon-192.png', size: 192, petShare: 0.86, rounded: true },
  { file: 'icon-512.png', size: 512, petShare: 0.86, rounded: true },
  { file: 'icon-maskable-512.png', size: 512, petShare: 0.6, rounded: false },
  { file: 'apple-touch-icon.png', size: 180, petShare: 0.8, rounded: false }
]

// The tab icon in two sizes, for normal and sharp screens.
const FAVICON_ROWS = [
  { size: 32, petShare: 1, rounded: true },
  { size: 64, petShare: 1, rounded: true }
]

// How round a rounded tile is, as a share of its size.
const CORNER_SHARE = 0.22

const jiti = createJiti(import.meta.url, {
  jsx: { runtime: 'automatic' },
  fsCache: false,
  alias: { '@': new URL('.', ROOT).pathname.replace(/\/$/, '') }
})

const { createElement } = await jiti.import('react')
const { PetArt } = await jiti.import('@/app/components/pet/PetArt')
const { GROUND, SCENE } = await jiti.import('@/app/components/pet/pixel/scale')
const { LOGO_STATE } = await jiti.import('@/app/components/shell/LogoPet')
const { renderNode } = await jiti.import('@/app/lib/share/markup')

// The pet drawn one screen pixel per grid pixel, so it can be enlarged without blur.
const petSprite = async () => {
  const state = { ...LOGO_STATE, imageUrl: null }
  const markup = renderNode(createElement(PetArt, { state, size: SCENE, withStyles: false }))

  return sharp(Buffer.from(markup)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
}

const isPainted = ({ data, info }, x, y) => data[(y * info.width + x) * 4 + 3] > 0

// The smallest box around every painted grid pixel.
const boundsOf = (sprite) => {
  const { width, height } = sprite.info
  const cells = Array.from({ length: width * height }, (_, index) => ({
    x: index % width,
    y: Math.floor(index / width)
  })).filter(({ x, y }) => isPainted(sprite, x, y))

  const left = Math.min(...cells.map(({ x }) => x))
  const top = Math.min(...cells.map(({ y }) => y))

  return {
    left,
    top,
    width: Math.max(...cells.map(({ x }) => x)) - left + 1,
    height: Math.max(...cells.map(({ y }) => y)) - top + 1
  }
}

const petPngOf = async (sprite, bounds, scale) => {
  const { data, info } = sprite

  return sharp(data, { raw: info })
    .extract(bounds)
    .resize(bounds.width * scale, bounds.height * scale, { kernel: 'nearest' })
    .png()
    .toBuffer()
}

// How far in a rounded corner starts on each row of grid pixels, from the top row down.
const cornerInsetsOf = (radius) => Array.from({ length: radius }, (_, row) => {
  const fromMiddle = radius - row - 0.5

  return Math.round(radius - Math.sqrt(radius * radius - fromMiddle * fromMiddle))
}).filter((inset) => inset > 0)

// The tile, with stepped corners in grid pixels when it is rounded, and grass from `ground` down.
const tileSvg = ({ size, rounded }, scale, ground) => {
  const insets = rounded ? cornerInsetsOf(Math.round((size * CORNER_SHARE) / scale)) : []
  const band = insets.length * scale
  const rowOf = (inset, row) => {
    const x = inset * scale
    const width = size - x * 2

    return [
      `<rect x="${ x }" y="${ row * scale }" width="${ width }" height="${ scale }"/>`,
      `<rect x="${ x }" y="${ size - (row + 1) * scale }" width="${ width }" height="${ scale }"/>`
    ].join('')
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ size }" height="${ size }" ` +
    'shape-rendering="crispEdges"><defs><clipPath id="tile">' +
    `<rect y="${ band }" width="${ size }" height="${ size - band * 2 }"/>` +
    insets.map(rowOf).join('') +
    '</clipPath></defs><g clip-path="url(#tile)">' +
    `<rect width="${ size }" height="${ size }" fill="${ SKY }"/>` +
    `<rect y="${ ground }" width="${ size }" height="${ size - ground }" fill="${ GRASS }"/>` +
    `<rect y="${ ground }" width="${ size }" height="${ scale }" fill="${ GRASS_EDGE }"/>` +
    '</g></svg>'
}

const pngOf = async (row, sprite, bounds) => {
  const room = Math.floor(row.size * row.petShare)
  const scale = Math.max(1, Math.floor(room / Math.max(bounds.width, bounds.height)))
  const pet = await petPngOf(sprite, bounds, scale)
  const left = Math.floor((row.size - bounds.width * scale) / 2)
  const top = Math.floor((row.size - bounds.height * scale) / 2)
  const ground = top + (GROUND - bounds.top) * scale

  return sharp(Buffer.from(tileSvg(row, scale, ground)))
    .composite([{ input: pet, left, top }])
    .png()
    .toBuffer()
}

// An .ico file can hold PNGs as they are: a 6 byte header, a 16 byte entry for each image,
// then the PNGs one after the other.
const icoOf = (images) => {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)

  const starts = images.reduce((list, { png }) => {
    const previous = list.at(-1) ?? { start: 6 + images.length * 16, length: 0 }

    return [...list, { start: previous.start + previous.length, length: png.length }]
  }, [])

  const entries = images.map(({ size, png }, index) => {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size % 256, 0)
    entry.writeUInt8(size % 256, 1)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(starts[index].start, 12)

    return entry
  })

  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)])
}

const main = async () => {
  await mkdir(ICONS, { recursive: true })

  const sprite = await petSprite()
  const bounds = boundsOf(sprite)

  const written = await Promise.all(ICON_ROWS.map(async (row) => {
    await writeFile(new URL(row.file, ICONS), await pngOf(row, sprite, bounds))

    return `public/icons/${ row.file }`
  }))

  const favicons = await Promise.all(FAVICON_ROWS.map(async (row) => ({
    size: row.size,
    png: await pngOf(row, sprite, bounds)
  })))

  await writeFile(FAVICON, icoOf(favicons))

  console.log([...written, 'app/favicon.ico'].join('\n'))
}

await main()
