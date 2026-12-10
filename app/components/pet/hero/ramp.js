import { isHex } from '@/app/components/pet/lib/colour'
import { hexToOklch, oklchToHex } from '@/app/components/pet/pixel/tone'

// The hero dog's colours. One light source, top left. The token colour becomes a ramp of six
// body tones (outline, body, light, shade, ear, ear shade) worked out in OKLCH, where equal steps
// look equal to the eye. The steps were measured from four hand-picked ramps (orange, purple,
// blue, pink). Everything else (cream, eyes, blush, tongue, props) is fixed.

// The body always sits in the same soft band, so any two dogs look good next to each other.
const BODY = { l: 0.775, pull: 0.3, band: 0.035, chroma: 0.15 }

// Logos with almost no colour stay almost grey.
const GREY_BELOW = 0.035
const GREY_CHROMA = 0.012

// Yellows only look yellow when they are light.
const YELLOW = { from: 80, to: 115, lift: 0.05 }

// Warm hues (orange, yellow) are lit by a yellow light and keep their colour in the light; cool
// ones get paler in the light and richer in the shade. `warm` is 1 near orange and fades to 0.
const WARM = { at: 72, full: 18, none: 62 }

// Each step: lightness change, chroma times the body's, both cool and warm. Shades also turn
// a part of the way toward a shadow hue: red for warm colours, violet for cool ones.
const STEPS = {
  light: { l: [0.1, 0.083], c: [0.62, 0.93], toShadow: 0 },
  shade: { l: [-0.104, -0.103], c: [1.18, 0.99], toShadow: 0.24 },
  ear: { l: [-0.178, -0.202], c: [1.26, 0.93], toShadow: 0.4 },
  earShade: { l: [-0.268, -0.291], c: [1.16, 0.83], toShadow: 0.5 },
  outline: { l: [-0.444, -0.422], c: [0.76, 0.49], toShadow: 0.52 }
}

// Warm lights turn toward yellow by this much of the way.
const LIGHT_TURN = { to: 100, share: 0.42 }
const BODY_TURN = 3

// Shadows turn toward the nearer of these; halfway between two of them they do not turn.
const SHADOW_HUES = [25, 285]

const turnOf = (from, to) => ((to - from + 540) % 360) - 180

const lerp = (from, to, amount) => from + (to - from) * amount

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const warmthOf = (hue) => {
  const distance = Math.abs(turnOf(hue, WARM.at))

  return clamp((WARM.none - distance) / (WARM.none - WARM.full), 0, 1)
}

// How far a shade turns: toward the nearer shadow hue, easing back to nothing at the point
// halfway between the two, so no two neighbouring hues get very different shades.
const shadowTurnOf = (hue) => {
  const [near, far] = SHADOW_HUES
    .map((target) => ({ target, turn: turnOf(hue, target) }))
    .sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn))

  const gap = Math.abs(turnOf(near.target, far.target))
  const between = Math.sign(-near.turn) === Math.sign(turnOf(near.target, far.target))
  const half = between ? gap / 2 : (360 - gap) / 2
  const distance = Math.abs(near.turn)

  const eased = distance <= half / 2
    ? distance
    : half - distance

  return Math.sign(near.turn) * eased
}

const bodyOf = (hex) => {
  const logo = hexToOklch(hex)
  const grey = logo.c < GREY_BELOW
  const pulled = clamp((logo.l - BODY.l) * BODY.pull, -BODY.band, BODY.band)
  const yellow = !grey && logo.h >= YELLOW.from && logo.h <= YELLOW.to
  const warm = grey ? 0 : warmthOf(logo.h)

  return {
    l: BODY.l + pulled + (yellow ? YELLOW.lift : 0),
    c: grey ? GREY_CHROMA : Math.min(BODY.chroma, logo.c),
    h: (logo.h + BODY_TURN * warm + 360) % 360,
    warm
  }
}

const stepOf = (body, step, name) => {
  const lightTurn = name === 'light'
    ? turnOf(body.h, LIGHT_TURN.to) * LIGHT_TURN.share * body.warm
    : 0

  return {
    l: clamp(body.l + lerp(step.l[0], step.l[1], body.warm), 0.15, 0.97),
    c: body.c * lerp(step.c[0], step.c[1], body.warm),
    h: (body.h + lightTurn + shadowTurnOf(body.h) * step.toShadow + 360) % 360
  }
}

// Unwell: duller and a little paler, same hue. Thin: paler. Elder: greyer.
const CHANGES = {
  sick: { drain: 0.5, lift: 0.03 },
  pale: { drain: 0.4, lift: 0.04 },
  grey: { drain: 0.55, lift: 0.02 }
}

const changedOf = (body, change) => {
  const apply = (colour, [name, { drain, lift }]) => {
    const amount = change[name] ?? 0

    return {
      ...colour,
      l: colour.l + lift * amount,
      c: colour.c * (1 - drain * amount)
    }
  }

  return Object.entries(CHANGES).reduce(apply, body)
}

/**
 * The six body tones for a token colour, as hex.
 * @param {string} hex The token's main colour
 * @param {{ sick?: number, pale?: number, grey?: number }} [change] 0 to 1 each
 * @returns {{ outline: string, body: string, light: string, shade: string, ear: string,
 *   earShade: string }}
 */
export const rampOf = (hex, change = {}) => {
  const body = changedOf(bodyOf(hex), change)

  const steps = Object.entries(STEPS).map(([name, step]) => {
    return [name, oklchToHex(stepOf(body, step, name))]
  })

  return { body: oklchToHex(body), ...Object.fromEntries(steps) }
}

// A ghost has no colour of its own left.
export const GHOST_RAMP = {
  outline: '#6f7aa6',
  body: '#e9edfa',
  light: '#ffffff',
  shade: '#cdd4ee',
  ear: '#b8c1e4',
  earShade: '#a2acd6'
}

// The fixed colours. Props get small ramps of their own, lit the same way.
export const FIXED = {
  cream: '#fff1d6',
  creamShade: '#f0d3a8',
  ink: '#2b1a1f',
  shine: '#ffffff',
  blush: '#ff8fa0',
  tongue: '#f2607a',
  mouth: '#9c2f48',
  tear: '#7cc4ff',
  tearLight: '#d8f0ff',
  sleepy: '#5aa0f0',
  red: '#e8463f',
  redLight: '#ff8a76',
  redShade: '#b42d3c',
  redLine: '#5c1a2a',
  gold: '#ffd23f',
  goldLight: '#fff3a8',
  goldShade: '#e3a21f',
  goldLine: '#7a4512',
  blue: '#4f9be8',
  blueLight: '#a6d6ff',
  blueShade: '#2f6ec4',
  blueLine: '#1c2e5c',
  iron: '#737a94',
  ironLight: '#aab1c6',
  ironShade: '#4c5169',
  ironLine: '#24263a',
  paper: '#fbf7ee',
  paperShade: '#d9d0bf',
  print: '#8f8574',
  leather: '#c98446',
  leatherLight: '#e8a868',
  leatherShade: '#965a2a',
  leatherLine: '#45250f',
  bone: '#fffdf8',
  boneShade: '#e8cfa4',
  boneLine: '#4a2a1c',
  queasy: '#c4df8e',
  queasyShade: '#6f9338',
  frost: '#e6e3e8',
  wood: '#b07a48',
  woodShade: '#7d5230',
  hat: '#5b8ee6',
  hatLight: '#8fb8f5',
  hatShade: '#3c68b8',
  hatLine: '#1f2f5e',
  wizard: '#9b6bd6',
  wizardLight: '#c9a8f5',
  wizardShade: '#6f45b5',
  wizardLine: '#331d5e',
  shadow: '#2b1a1f'
}

// A logo colour with less colour than this is a grey, black or white.
const VIVID = 0.05

/**
 * The colour a dog's ramp starts from: the logo's strongest colour that has some colour in it,
 * else its first colour, else `fallback`.
 * @param {string[]|null} palette Logo colours, strongest first
 * @param {string} fallback
 */
export const heroColourOf = (palette, fallback) => {
  const colours = (Array.isArray(palette) ? palette : []).filter(isHex)
  const isVivid = (hex) => hexToOklch(hex).c >= VIVID

  return colours.find(isVivid) ?? colours[0] ?? fallback
}

/**
 * Every colour name a hero drawing uses, as hex.
 * @param {{ hex: string, ghost?: boolean, change?: Object }} options
 */
export const heroColoursOf = ({ hex, ghost = false, change = {} }) => ({
  ...FIXED,
  ...(ghost ? GHOST_RAMP : rampOf(hex, change))
})
