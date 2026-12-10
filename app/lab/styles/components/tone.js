// A tuned palette from one logo colour. Only the logo's hue (and a little of its lightness and
// colourfulness) is kept. Lightness and colourfulness come from a fixed scale, worked out in
// OKLCH, a colour space where equal numbers look equally light to the eye. So every pet sits in
// the same soft band: never garish, and any two look good side by side.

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

// The scale. `l` is lightness, `c` the most colour allowed, `turn` nudges the hue: shadows turn a
// little cooler and lights a little warmer, the way painters do it.
export const SCALE = {
  light: { l: 0.95, c: 0.035, turn: 8 },
  body: { l: 0.83, c: 0.1, turn: 0 },
  shade: { l: 0.73, c: 0.11, turn: -10 },
  deep: { l: 0.6, c: 0.1, turn: -14 },
  line: { l: 0.42, c: 0.075, turn: -16 },
  ink: { l: 0.27, c: 0.035, turn: -20 }
}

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

const BLUSH = { l: 0.78, c: 0.1, h: 12 }
const SICK_HUE = 125

// `amount` scales the colour: 1 for a normal pet, a little for a grey one or a sick one.
const toneOf = (base, step, shift) => intoGamut({
  l: Math.min(0.97, Math.max(0.2, step.l + shift)),
  c: step.c * base.amount,
  h: (base.h + step.turn + 360) % 360
})

const baseOf = (hex) => {
  const logo = hexToOklch(hex)
  const grey = logo.c < GREY_BELOW
  const pull = (logo.l - SCALE.body.l) * LIGHTNESS_PULL
  const shift = Math.min(LIGHTNESS_BAND, Math.max(-LIGHTNESS_BAND, pull))

  const amount = grey ? GREY_AMOUNT : Math.min(1, logo.c / FULL_COLOUR)

  return { h: logo.h, amount, shift }
}

const paletteFrom = (base) => {
  const tones = Object.entries(SCALE).map(([name, step]) => {
    const full = ['body', 'shade', 'deep'].includes(name)
    const shift = full ? base.shift : base.shift * 0.5

    return [name, oklchToHex(toneOf(base, step, shift))]
  })

  return {
    ...Object.fromEntries(tones),
    blush: oklchToHex(BLUSH),
    hue: Math.round(base.h)
  }
}

/**
 * A pet's palette from its logo colour: light, body, shade, line and ink, plus blush.
 * @param {string} hex The logo's main colour
 */
export const paletteOf = (hex) => paletteFrom(baseOf(hex))

// Off its food: the hue slides most of the way to a sickly green and the colour drains.
const SICK_SLIDE = 0.55
const SICK_AMOUNT = 0.55

/**
 * The same pet, feeling sick.
 * @param {string} hex
 */
export const sickPaletteOf = (hex) => {
  const base = baseOf(hex)
  const gap = ((SICK_HUE - base.h + 540) % 360) - 180

  return paletteFrom({
    ...base,
    h: base.h + gap * SICK_SLIDE,
    amount: base.amount * SICK_AMOUNT,
    shift: base.shift - 0.03
  })
}
