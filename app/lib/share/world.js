import { artOf, pathsOf } from '@/app/components/pet/pixel/grid'
import { GROUND, frameOf, gridPixelOf } from '@/app/components/pet/pixel/scale'
import {
  CLOUD_SHAPES,
  CLOUDS,
  HILL_HEIGHT,
  HILL_ROWS,
  PEBBLES,
  RAIN_SKIES,
  RAIN_TILE,
  SUN_ROWS,
  SUN_SKIES,
  TUFTS
} from '@/app/components/world/sprites'

// The pixel world behind the pet on the share card: banded sky, sun or rain, clouds and stepped
// grass, on the pet's own grid so every grid pixel lines up with the pet's. The same sprites as
// the app's scenes. sharp cannot read CSS variables or color-mix, so the light theme's colours
// are written out here.

const SKIES = {
  sunny: ['#8fd3ff', '#fff0c4'],
  clear: ['#a9dcff', '#eaf6ff'],
  cloudy: ['#c2ceda', '#eef1f4'],
  rainy: ['#94a4b8', '#d3dbe4'],
  stormy: ['#6c778c', '#aeb7c6']
}

const SUN_LEGEND = { s: '#ffd35a', h: 'rgba(255, 211, 90, 0.55)' }

// The cloud's shade is the cloud mixed 78% with the rain colour, as in the app.
const CLOUD_LEGEND = { c: '#ffffff', s: '#dfe5ee' }

const RAIN_LEGEND = { r: '#6d87b3' }

const LOOKS = {
  grass: {
    fill: '#a9d774',
    hill: { g: '#a9d774', e: '#6fa443' },
    dots: TUFTS,
    dot: { d: '#8ec45c' }
  },
  grave: {
    fill: '#d8d1c4',
    hill: { g: '#d8d1c4', e: '#bfb6a6' },
    dots: PEBBLES,
    dot: { s: '#bfb6a6' }
  }
}

// The sky fades in hard bands, BAND_ROWS grid pixels each, like the app's sky.
const BAND_ROWS = 7
const BAND_SHARES = [1, 0.67, 0.33]

// Where the sun and clouds sit, in grid pixels from the pet's top left corner. Clear of the
// pet's flag, and partly behind the text panel so the sky runs on behind it.
const SUN_AT = { col: 21, row: -6 }
const CLOUD_SPOTS = [
  { col: 3, row: -5 },
  { col: 40, row: -7 },
  { col: 58, row: -6 },
  { col: -9, row: 13 }
]

const channelsOf = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))

const mixed = (top, bottom, share) => {
  const [a, b] = [channelsOf(top), channelsOf(bottom)]
  const channels = a.map((value, index) => Math.round(value * share + b[index] * (1 - share)))

  return `#${ channels.map((value) => value.toString(16).padStart(2, '0')).join('') }`
}

const pathsMarkup = (rows, legend) => {
  return pathsOf(artOf(rows, legend), (tone) => tone)
    .map(({ fill, d }) => `<path fill="${ fill }" d="${ d }"/>`)
    .join('')
}

/**
 * The grid every piece of the world is drawn on: one grid pixel in screen pixels, and where the
 * pet's grid column 0 and row 0 land on the card.
 * @param {{ left: number, top: number, size: number }} pet Where the pet is drawn
 */
export const gridOf = (pet) => {
  const px = gridPixelOf(pet.size)
  const [start] = frameOf(pet.size).split(' ').map(Number)

  return { px, x: pet.left - start * px, y: pet.top - start * px }
}

const spriteAt = (grid, rows, legend, { col, row }) => {
  const x = grid.x + col * grid.px
  const y = grid.y + row * grid.px

  return `<g transform="translate(${ x } ${ y }) scale(${ grid.px })">` +
    `${ pathsMarkup(rows, legend) }</g>`
}

// A sprite tiled over a box, lined up with the grid. `top` is where a tile starts, a grid line.
const tiled = (grid, id, rows, legend, box, top = grid.y) => {
  const width = rows[0].length * grid.px
  const height = rows.length * grid.px

  return `<pattern id="${ id }" patternUnits="userSpaceOnUse" x="${ grid.x }" y="${ top }" ` +
    `width="${ width }" height="${ height }"><g transform="scale(${ grid.px })">` +
    `${ pathsMarkup(rows, legend) }</g></pattern>` +
    `<rect x="${ box.x }" y="${ box.y }" width="${ box.width }" height="${ box.height }" ` +
    `fill="url(#${ id })"/>`
}

const skyBands = (grid, sky, card) => {
  const [top, bottom] = SKIES[sky] ?? SKIES.clear
  const firstRow = Math.ceil(-grid.y / grid.px)
  const edgeOf = (band) => grid.y + (firstRow + BAND_ROWS * band) * grid.px
  const bands = BAND_SHARES.map((share, index) => {
    const y = index === 0 ? 0 : edgeOf(index)

    return `<rect y="${ y }" width="${ card.width }" height="${ edgeOf(index + 1) - y }" ` +
      `fill="${ mixed(top, bottom, share) }"/>`
  })

  const below = edgeOf(BAND_SHARES.length)

  return bands.join('') +
    `<rect y="${ below }" width="${ card.width }" height="${ card.height - below }" ` +
    `fill="${ bottom }"/>`
}

const weather = (grid, sky, groundTop, card) => {
  const sun = SUN_SKIES.includes(sky) ? spriteAt(grid, SUN_ROWS, SUN_LEGEND, SUN_AT) : ''
  const clouds = CLOUD_SPOTS.slice(0, CLOUDS[sky] ?? 1).map((spot, index) => {
    return spriteAt(grid, CLOUD_SHAPES[index % CLOUD_SHAPES.length], CLOUD_LEGEND, spot)
  })

  const rainBox = { x: 0, y: 0, width: card.width, height: groundTop }
  const rain = RAIN_SKIES.includes(sky)
    ? tiled(grid, 'share-rain', RAIN_TILE, RAIN_LEGEND, rainBox)
    : ''

  return sun + clouds.join('') + rain
}

const ground = (grid, look, groundTop, card) => {
  const hillHeight = HILL_HEIGHT * grid.px
  const hillBox = { x: 0, y: groundTop - hillHeight, width: card.width, height: hillHeight }
  const groundBox = { x: 0, y: groundTop, width: card.width, height: card.height - groundTop }

  return tiled(grid, 'share-hill', HILL_ROWS, look.hill, hillBox, hillBox.y) +
    `<rect y="${ groundTop }" width="${ card.width }" height="${ groundBox.height }" ` +
    `fill="${ look.fill }"/>` +
    tiled(grid, 'share-dots', look.dots, look.dot, groundBox)
}

/**
 * Everything behind the pet, as SVG markup.
 * @param {{ sky: string, grave: boolean, pet: { left: number, top: number, size: number },
 *   card: { width: number, height: number } }} scene
 */
export const worldMarkup = ({ sky, grave, pet, card }) => {
  const grid = gridOf(pet)
  const groundTop = grid.y + GROUND * grid.px
  const look = LOOKS[grave ? 'grave' : 'grass']

  return '<g shape-rendering="crispEdges">' +
    skyBands(grid, sky, card) +
    weather(grid, sky, groundTop, card) +
    ground(grid, look, groundTop, card) +
    '</g>'
}
