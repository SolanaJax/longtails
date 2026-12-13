import sharp from 'sharp'
import { rememberIn } from '@/app/lib/coingecko/cache'
import { withDetail } from '@/app/lib/logoDetail'
import { logoPixelsFromImage } from '@/app/lib/logoPixels'

const SAMPLE_SIZE = 40
const MAX_COLOURS = 5
const MIN_COLOURS = 3
const MIN_DISTANCE = 60
const FETCH_TIMEOUT_MS = 8_000
const MAX_IMAGE_BYTES = 2_000_000

// Caps so a long-running server cannot grow without end. A logo that failed is not tried again
// for a while, so a broken image is not downloaded on every refresh.
const MAX_KNOWN = 3_000
const MAX_FAILED = 3_000
const RETRY_FAILED_AFTER_MS = 30 * 60_000

const pending = new Map()
const known = new Map()
const knownPixels = new Map()
const failedUntil = new Map()

// Similar colours share a bucket: each channel is cut into 8 levels of 32.
const bucketKeyOf = (r, g, b) => (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)

const failedRecently = (imageUrl) => (failedUntil.get(imageUrl) ?? 0) > Date.now()

const toHex = ({ r, g, b }) => {
  const part = (value) => Math.round(value).toString(16).padStart(2, '0')

  return `#${ part(r) }${ part(g) }${ part(b) }`
}

// How colourful a colour is, 0 for black, white and greys, 1 for pure red, green or blue.
const chromaOf = ({ r, g, b }) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255

const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)

// Groups pixels into coarse colour buckets and keeps the average colour of each bucket.
const bucketsOf = (pixels, channels) => {
  const buckets = new Map()

  for (let index = 0; index < pixels.length; index += channels) {
    const alpha = channels === 4 ? pixels[index + 3] : 255
    if (alpha < 128) continue

    const r = pixels[index]
    const g = pixels[index + 1]
    const b = pixels[index + 2]
    const key = bucketKeyOf(r, g, b)
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 }

    bucket.r += r
    bucket.g += g
    bucket.b += b
    bucket.count += 1
    buckets.set(key, bucket)
  }

  return [...buckets.values()].map((bucket) => ({
    r: bucket.r / bucket.count,
    g: bucket.g / bucket.count,
    b: bucket.b / bucket.count,
    count: bucket.count
  }))
}

// Vivid colours count for more than greys, so a logo on a white or black background
// still gives its brand colour first.
const scoreOf = (colour) => colour.count * (0.02 + chromaOf(colour))

const pickDistinct = (colours) => {
  const picked = []

  for (const colour of colours) {
    const isNew = picked.every((other) => distance(other, colour) >= MIN_DISTANCE)
    if (isNew) picked.push(colour)
    if (picked.length === MAX_COLOURS) break
  }

  return picked
}

const shade = (colour, factor) => ({
  r: Math.min(255, colour.r * factor),
  g: Math.min(255, colour.g * factor),
  b: Math.min(255, colour.b * factor)
})

// A one-colour logo still needs three colours, so add a lighter and a darker shade.
const padToThree = (picked) => {
  if (picked.length >= MIN_COLOURS || picked.length === 0) return picked

  const [first] = picked
  const extras = [shade(first, 1.35), shade(first, 0.6)]

  return [...picked, ...extras].slice(0, MIN_COLOURS)
}

export const paletteFromImage = async (buffer) => {
  const { data, info } = await sharp(buffer)
    .resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const colours = bucketsOf(data, info.channels).sort((a, b) => scoreOf(b) - scoreOf(a))
  const palette = padToThree(pickDistinct(colours)).map(toHex)

  return palette.length > 0
    ? palette
    : null
}

const download = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Image HTTP ${ response.status }`)

  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error('Image too large')

  return buffer
}

const markFailed = (imageUrl) => {
  rememberIn(failedUntil, imageUrl, Date.now() + RETRY_FAILED_AFTER_MS, MAX_FAILED)
}

// The logo as a tiny pixel picture comes from the same download. A logo sharp cannot shrink
// still gives its palette.
const pixelsOf = async (buffer) => {
  try {
    const logo = await logoPixelsFromImage(buffer)
    if (!logo) return null

    const detail = await logoPixelsFromImage(buffer, 32).catch(() => null)

    return detail ? withDetail(logo, detail) : logo
  } catch {
    return null
  }
}

const loadPalette = async (imageUrl) => {
  try {
    const buffer = await download(imageUrl)
    const [palette, pixels] = await Promise.all([paletteFromImage(buffer), pixelsOf(buffer)])

    if (pixels) rememberIn(knownPixels, imageUrl, pixels, MAX_KNOWN)
    if (palette) rememberIn(known, imageUrl, palette, MAX_KNOWN)
    else markFailed(imageUrl)

    return palette
  } catch {
    markFailed(imageUrl)

    return null
  } finally {
    pending.delete(imageUrl)
  }
}

/**
 * Three to five hex colours from a token logo, strongest first. Kept for a long time (the
 * newest few thousand logos). Resolves to null when the image cannot be read.
 * @param {string} imageUrl
 * @returns {Promise<string[]|null>}
 */
export const paletteOf = (imageUrl) => {
  if (!imageUrl || failedRecently(imageUrl)) return Promise.resolve(null)
  if (known.has(imageUrl)) return Promise.resolve(known.get(imageUrl))
  if (pending.has(imageUrl)) return pending.get(imageUrl)

  const promise = loadPalette(imageUrl)
  pending.set(imageUrl, promise)

  return promise
}

// The palette for this logo if it was worked out before, otherwise null. Never fetches.
export const cachedPaletteOf = (imageUrl) => known.get(imageUrl) ?? null

// The logo as a pixel picture (see logoPixels.js) once paletteOf has read it, otherwise null.
// Never fetches.
export const cachedLogoPixelsOf = (imageUrl) => knownPixels.get(imageUrl) ?? null

// For tests: forget every palette and every failed logo.
export const resetPalettes = () => {
  pending.clear()
  known.clear()
  knownPixels.clear()
  failedUntil.clear()
}
