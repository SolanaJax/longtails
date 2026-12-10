// Every colour a pixel pet uses. A pet gets a few body tones from its logo colour: only the
// logo's hue (and a little of its lightness and colourfulness) is kept, and lightness and
// colourfulness come from a fixed scale, worked out in OKLCH, a colour space where equal numbers
// look equally light to the eye. Everything else (eyes, tongue, gold, the USDC bowl) comes from
// one small shared set. So every pet sits in the same soft band and any two look good together.

const toLinear = (channel) => {
  return channel <= 0.04045
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4)
}

const fromLinear = (channel) => {
  return channel <= 0.0031308
    ? channel * 12.92
    : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055
}

const HEX = /^#?([0-9a-f]{6})$/i

const channelsOf = (hex) => {
  const [, digits = '888888'] = HEX.exec(String(hex).trim()) ?? []

  return [0, 2, 4].map((start) => parseInt(digits.slice(start, start + 2), 16) / 255)
}

/**
 * @param {string} hex
 * @returns {{ l: number, c: number, h: number }} Lightness 0 to 1, chroma, hue in degrees
 */
export const hexToOklch = (hex) => {
  const [r, g, b] = channelsOf(hex).map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bee = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const hue = (Math.atan2(bee, a) * 180 / Math.PI + 360) % 360

  return { l: lightness, c: Math.hypot(a, bee), h: hue }
}

const linearOf = ({ l, c, h }) => {
  const angle = h * Math.PI / 180
  const a = c * Math.cos(angle)
  const b = c * Math.sin(angle)
  const long = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3)
  const middle = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3)
  const short = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3)

  return [
    4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * short
  ]
}

const EDGE = 0.0005

const isShowable = (channel) => channel >= -EDGE && channel <= 1 + EDGE

const fits = (colour) => linearOf(colour).every(isShowable)

// The most colourful version of a colour that a screen can show, keeping lightness and hue.
const intoGamut = (colour) => {
  if (fits(colour)) return colour

  let low = 0
  let high = colour.c

  for (let step = 0; step < 20; step += 1) {
    const middle = (low + high) / 2
    const inside = fits({ ...colour, c: middle })

    low = inside ? middle : low
    high = inside ? high : middle
  }

  return { ...colour, c: low }
}

const toByte = (channel) => {
  const clamped = Math.min(1, Math.max(0, fromLinear(Math.min(1, Math.max(0, channel)))))

  return Math.round(clamped * 255).toString(16).padStart(2, '0')
}

/**
 * @param {{ l: number, c: number, h: number }} colour
 */
export const oklchToHex = (colour) => `#${ linearOf(intoGamut(colour)).map(toByte).join('') }`

// The body scale. `l` is lightness, `c` the most colour allowed, `turn` nudges the hue: shadows
// turn a little cooler and lights a little warmer, the way painters do it. `deep` is only for
// markings and a dog's ears; `line` is the outline.
export const SCALE = {
  light: { l: 0.95, c: 0.045, turn: 8 },
  body: { l: 0.81, c: 0.135, turn: 0 },
  shade: { l: 0.71, c: 0.14, turn: -10 },
  deep: { l: 0.6, c: 0.13, turn: -14 },
  line: { l: 0.38, c: 0.09, turn: -16 }
}

// The shared set. The outline of things that are not the pet (bowl, gift, food) is INK.
export const SHARED = {
  ink: '#2b2233',
  white: '#fffdf7',
  cream: '#fff1d0',
  blush: '#f59aa7',
  tongue: '#f2708a',
  mouth: '#8d2942',
  red: '#e5484d',
  redDeep: '#a32a36',
  gold: '#f6c445',
  goldLight: '#fff0b0',
  goldDeep: '#b97d12',
  blue: '#2775ca',
  blueLight: '#7fb6ef',
  blueDeep: '#173f72',
  tear: '#79c3ff',
  tearLight: '#d8f0ff',
  cloud: '#d9dbe6',
  cloudDeep: '#9295aa',
  storm: '#6c6f86',
  green: '#7cbf52',
  greenDeep: '#3f7a2a',
  bone: '#f4e6c4',
  grey: '#a9a6b3',
  shadow: '#2b2233',
  night: '#3d3646',
  iron: '#5d6273',
  ironLight: '#a4aabb',
  orange: '#f28c28',
  orangeDeep: '#b85a14',
  purple: '#9b6bd6',
  purpleDeep: '#5f3d96',
  leather: '#c98446',
  leatherDeep: '#7a4a22',
  queasy: '#a9c95a',
  queasyDeep: '#6f9338'
}

// The colours other parts of the app share with the pets, for drawing next to them.
export const PIXEL_COLOURS = SHARED

// Logos with almost no colour (black, white, grey) stay almost grey instead of getting a
// random tint from rounding.
const GREY_BELOW = 0.035
const GREY_AMOUNT = 0.15

// A dull logo (a brown, a slate) keeps some of its dullness; a bright one gets the full scale.
const FULL_COLOUR = 0.12

// A darker logo gives a slightly deeper pet, but only inside a narrow band, so a brown bear is
// still brown next to a pale yellow dog without either one jumping out.
const LIGHTNESS_PULL = 0.3
const LIGHTNESS_BAND = 0.09

// Off its food or in poor health: the body keeps its own hue, so a wallet of sick pets is still
// a wallet of different pets, and goes duller and a little paler. The green is on its face only
// (see `queasy` in the shared set and the scene).
const SICK_DRAIN = 0.5
const SICK_LIFT = 0.04

// A panda is snow white whatever its logo; a penguin is a deep version of its logo colour, so
// its white tummy shows.
const SNOW_LIFT = 0.12
const SNOW_DRAIN = 0.85
const DUSK_DROP = 0.24

// A thin pet is paler, an old one a little greyer.
const PALE_LIFT = 0.06
const PALE_DRAIN = 0.45
const GREY_DRAIN = 0.3

const toneOf = (base, step, shift) => intoGamut({
  l: Math.min(0.97, Math.max(0.2, step.l + shift)),
  c: step.c * base.amount,
  h: (base.h + step.turn + 360) % 360
})

// Yellows only look yellow when they are light; at the body's usual lightness they go mustard.
const YELLOWS = { from: 70, to: 115, lift: 0.07 }

const isYellow = (hue) => hue >= YELLOWS.from && hue <= YELLOWS.to

const baseOf = (hex) => {
  const logo = hexToOklch(hex)
  const grey = logo.c < GREY_BELOW
  const pull = (logo.l - SCALE.body.l) * LIGHTNESS_PULL
  const band = Math.min(LIGHTNESS_BAND, Math.max(-LIGHTNESS_BAND, pull))
  const shift = band + (isYellow(logo.h) && !grey ? YELLOWS.lift : 0)

  const amount = grey ? GREY_AMOUNT : Math.min(1, logo.c / FULL_COLOUR)

  return { h: logo.h, amount, shift }
}

// `sick`, `pale` and `grey` go from 0 (not at all) to 1 (fully).
const changed = (base, { sick = 0, pale = 0, grey = 0, snow = 0, dusk = 0 }) => {
  const drains = [
    1 - pale * PALE_DRAIN,
    1 - grey * GREY_DRAIN,
    1 - snow * SNOW_DRAIN,
    1 - sick * SICK_DRAIN
  ]

  const drain = drains.reduce((total, each) => total * each, 1)
  const lift = pale * PALE_LIFT + snow * SNOW_LIFT + sick * SICK_LIFT - dusk * DUSK_DROP

  return {
    h: base.h,
    amount: base.amount * drain,
    shift: base.shift * (1 - snow) + lift
  }
}

const paletteFrom = (base) => {
  const tones = Object.entries(SCALE).map(([name, step]) => {
    const full = ['body', 'shade', 'deep'].includes(name)
    const shift = full ? base.shift : base.shift * 0.5

    return [name, oklchToHex(toneOf(base, step, shift))]
  })

  return Object.fromEntries(tones)
}

/**
 * A pet's body tones from its logo colour: light, body, shade, deep and line.
 * @param {string} hex The logo's main colour
 * @param {{ sick?: number, pale?: number, grey?: number, snow?: number, dusk?: number }} [change]
 *   0 to 1 each
 */
export const paletteOf = (hex, change = {}) => paletteFrom(changed(baseOf(hex), change))

// A ghost has no colour of its own left.
export const GHOST_TONES = {
  light: '#ffffff',
  body: '#eef1fb',
  shade: '#d5dbef',
  deep: '#bcc4e2',
  line: '#7d88b0'
}
