import sharp from 'sharp'

// A token logo as a tiny pixel picture, so a pet with no animal can still wear its real logo
// as pixel art. Plain JSON, small enough to send with every pet:
// { size: 20, colours: ['#f19002', ...], rows: ['..0011..', ...] }. Each character of a row is
// an index into colours, and '.' is see-through. Corners outside the round coin are always '.'.

// One logo pixel per screen pixel on the smallest farm.
export const LOGO_PIXELS = 20

// Each logo pixel is decided by a vote of this many by this many sample pixels.
const VOTERS = 4
const MAX_COLOURS = 6
const MIN_DISTANCE = 56
const EMPTY = '.'

const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)

const toHex = ({ r, g, b }) => {
  const part = (value) => Math.round(value).toString(16).padStart(2, '0')

  return `#${ part(r) }${ part(g) }${ part(b) }`
}

// Similar colours share a bucket: each channel is cut into 8 levels of 32.
const bucketKeyOf = ({ r, g, b }) => (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)

const sampleOf = (data, channels, side) => (x, y) => {
  const index = (y * side + x) * channels

  return {
    r: data[index],
    g: data[index + 1],
    b: data[index + 2],
    a: channels === 4 ? data[index + 3] : 255
  }
}

const isOpaque = (pixel) => pixel.a >= 128

// Whether a logo pixel's middle sits inside the round coin.
const insideCoin = (x, y, size) => {
  const middle = size / 2

  return Math.hypot(x + 0.5 - middle, y + 0.5 - middle) <= middle
}

const coinCellsOf = (size) => Array.from({ length: size * size }, (_, index) => ({
  x: index % size,
  y: Math.floor(index / size)
}))

const votersOf = (sample, { x, y }) => Array.from({ length: VOTERS * VOTERS }, (_, index) => {
  return sample(x * VOTERS + (index % VOTERS), y * VOTERS + Math.floor(index / VOTERS))
})

// The logo's own colours, most used first, each clearly different from the ones before.
const coloursOf = (pixels) => {
  const buckets = new Map()

  pixels.forEach((pixel) => {
    const key = bucketKeyOf(pixel)
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 }

    buckets.set(key, {
      r: bucket.r + pixel.r,
      g: bucket.g + pixel.g,
      b: bucket.b + pixel.b,
      count: bucket.count + 1
    })
  })

  const averages = [...buckets.values()]
    .map((bucket) => ({
      r: bucket.r / bucket.count,
      g: bucket.g / bucket.count,
      b: bucket.b / bucket.count,
      count: bucket.count
    }))
    .sort((a, b) => b.count - a.count)

  return averages.reduce((picked, colour) => {
    const isNew = picked.every((other) => distance(other, colour) >= MIN_DISTANCE)

    return isNew && picked.length < MAX_COLOURS
      ? [...picked, colour]
      : picked
  }, [])
}

const nearestOf = (colours) => (pixel) => {
  const distances = colours.map((colour) => distance(colour, pixel))

  return distances.indexOf(Math.min(...distances))
}

// A thin line in the logo covers only part of a pixel. It still wins over the background (the
// logo's most used colour) when it covers this share of the pixel, so lines and letters survive.
const LINE_SHARE = 0.3
const HAIRLINE_SHARE = 0.12

// The colour most of the opaque voters are closest to. See-through when most are see-through.
const voteOf = (voters, nearest, share) => {
  const opaque = voters.filter(isOpaque)
  if (opaque.length * 2 < voters.length) return EMPTY

  const counts = opaque.map(nearest).reduce((tally, index) => {
    tally[index] = (tally[index] ?? 0) + 1

    return tally
  }, {})

  const [winner, runnerUp] = Object.entries(counts).sort((a, b) => b[1] - a[1])
  const lineWins = winner[0] === '0' && runnerUp && runnerUp[1] >= opaque.length * share

  return lineWins
    ? runnerUp[0]
    : winner[0]
}

/**
 * @param {Buffer} buffer Any image sharp can read
 * @param {number} [size] Pixels across
 * @returns {Promise<{ size: number, colours: string[], rows: string[] }|null>}
 */
export const logoPixelsFromImage = async (buffer, size = LOGO_PIXELS) => {
  const side = size * VOTERS

  const { data, info } = await sharp(buffer)
    .resize(side, side, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const sample = sampleOf(data, info.channels, side)
  const isOnCoin = ({ x, y }) => insideCoin(x, y, size)
  const cells = coinCellsOf(size).filter(isOnCoin)
  const voters = new Map(cells.map((cell) => [`${ cell.x },${ cell.y }`, votersOf(sample, cell)]))
  const ink = [...voters.values()].flat().filter(isOpaque)
  const colours = coloursOf(ink)
  if (colours.length === 0) return null

  // Sparse marks often have a single curved stroke, split between two neighbouring pixels.
  const nearest = nearestOf(colours)
  const lines = ink.filter((pixel) => distance(pixel, colours[0]) >= MIN_DISTANCE)
  const sparse = lines.length < ink.length * 0.08
  const share = sparse ? HAIRLINE_SHARE : LINE_SHARE

  const rows = Array.from({ length: size }, (_, y) => {
    return Array.from({ length: size }, (_, x) => {
      const cellVoters = voters.get(`${ x },${ y }`)

      return cellVoters
        ? voteOf(cellVoters, nearest, share)
        : EMPTY
    }).join('')
  })

  return { size, colours: colours.map(toHex), rows }
}

export { isLogoPixels } from '@/app/lib/isLogoPixels'
