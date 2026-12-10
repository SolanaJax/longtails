import { between, pick, traitRandom } from '@/app/components/pet/lib/random'
import { clamp, hexToHsl, hslToHex, hueDistance, isHex } from '@/app/components/pet/lib/colour'
import { famousOf } from '@/app/components/pet/lib/famous'
import { lookOf } from '@/app/components/pet/lib/species'
import { ITEMS } from '@/app/lib/pet/kind'

// The longtail's family traits. A seed picks one of each, so every token gets its own look.

export const BODY_SHAPES = {
  round: { rx: 52, ry: 49, top: 0.56, bottom: 0.62, sideY: 4 },
  bean: { rx: 58, ry: 45, top: 0.62, bottom: 0.72, sideY: 6 },
  pear: { rx: 52, ry: 51, top: 0.42, bottom: 0.8, sideY: 13 },
  mochi: { rx: 56, ry: 46, top: 0.7, bottom: 0.9, sideY: 9 },
  tall: { rx: 47, ry: 54, top: 0.58, bottom: 0.66, sideY: 6 }
}

// Ears for a pet that is no animal in particular. Cat, bear, bunny ears and horns are kept for
// the species, so a plain pet never looks like the wrong animal.
export const EAR_KINDS = ['antenna', 'sprout', 'crest', 'curl']

export const MARKINGS = ['none', 'spots', 'stripes', 'patch', 'cap', 'socks']

export const TAIL_TIPS = ['tuft', 'heart', 'star', 'leaf', 'pom', 'diamond']

const COLLARS = ['#e5484d', '#3e63dd', '#2b9a66', '#8e4ec6', '#f76b15', '#d6409f']

// How far a logo colour may be softened to make a body: enough for the face to read on it,
// little enough that Bonk stays orange, USDC blue and MEW red.
const BODY_SATURATION = [0.42, 0.85]
const BODY_LIGHTNESS = [0.55, 0.78]

// A logo with no colour in it at all (black, white or grey) gives a grey pet of its own tone.
const NEUTRAL_BODIES = {
  dark: { h: 260, s: 0.06, l: 0.52 },
  light: { h: 38, s: 0.18, l: 0.88 }
}

// Pale tints count as colour too: Pyth's lavender, Pengu's ice blue.
const isVivid = ({ s, l }) => s > 0.22 && l > 0.14 && l < 0.95

const parsePalette = (palette) => {
  const colours = Array.isArray(palette) ? palette : []

  return colours.filter(isHex).map(hexToHsl)
}

const neutralBodyOf = (colours) => {
  const averageLightness = colours.reduce((sum, colour) => sum + colour.l, 0) / colours.length

  return averageLightness < 0.5
    ? NEUTRAL_BODIES.dark
    : NEUTRAL_BODIES.light
}

// The palette is strongest first, so the first vivid colour is the brand colour as a person
// would name it. A logo with no palette yet, or none at all, gets a colour from its seed.
const bodyBaseOf = (colours, vivid, random) => {
  if (vivid.length > 0) return vivid[0]
  if (colours.length > 0) return neutralBodyOf(colours)

  return { h: random() * 360, s: between(random, 0.45, 0.65), l: 0.7 }
}

const softened = (base) => {
  if (base.s < BODY_SATURATION[0]) return base

  return {
    h: base.h,
    s: clamp(base.s, ...BODY_SATURATION),
    l: clamp(base.l, ...BODY_LIGHTNESS)
  }
}

const accentBaseOf = (vivid, body, random) => {
  const isDistinct = (colour) => hueDistance(colour.h, body.h) > 32
  const distinct = vivid.find(isDistinct)

  if (distinct) return distinct

  const shift = pick(random, [-48, 48, 150, 180, 210])

  return { h: body.h + shift, s: 0.62, l: 0.6 }
}

export const coloursOf = (palette, seed) => {
  const random = traitRandom(seed, 'colour')
  const colours = parsePalette(palette)
  const vivid = colours.filter(isVivid)
  const base = bodyBaseOf(colours, vivid, random)
  const accentBase = accentBaseOf(vivid, base, random)
  const body = softened(base)

  const accent = {
    h: accentBase.h,
    s: clamp(accentBase.s, 0.5, 0.85),
    l: clamp(accentBase.l, 0.5, 0.64)
  }

  return {
    body: hslToHex(body),
    shade: hslToHex({ ...body, s: body.s * 0.92, l: body.l - 0.13 }),
    belly: hslToHex({ ...body, s: body.s * 0.55, l: Math.min(0.94, body.l + 0.17) }),
    outline: hslToHex({ h: body.h - 8, s: Math.min(0.45, body.s * 0.7), l: 0.22 }),
    accent: hslToHex(accent),
    accentDark: hslToHex({ ...accent, l: accent.l - 0.16 }),
    iris: hslToHex({ h: accent.h, s: 0.45, l: 0.2 }),
    horn: hslToHex({ h: 42, s: 0.6, l: 0.88 }),
    collar: pick(random, COLLARS)
  }
}


// A logo that has not been read yet waits in the light grey of a plain logo, so a pet never
// shows a made-up colour first and then changes to its real one.
const WAITING_PALETTE = ['#e9e4dc']

// A well-known coin's brand colours (famous.js) win over its logo's: a gradient logo's strongest
// colour is the middle of it, not the colour people know the coin by.
export const paletteFor = (pet) => {
  const brand = famousOf(pet).palette
  if (brand) return brand
  if (pet.palette) return pet.palette

  return pet.imageUrl
    ? WAITING_PALETTE
    : null
}

// A species narrows the family traits to the ones that suit it. The seed still picks among
// them, so two dogs are not twins.
const traitsOf = (look) => ({
  shapes: look?.shapes ?? Object.keys(BODY_SHAPES),
  ears: look ? look.ears : null,
  markings: look?.markings ?? MARKINGS
})

const isItem = (item) => ITEMS.includes(item)

const knownItems = (items) => (Array.isArray(items) ? items : []).filter(isItem)

/**
 * @param {number|string} seed
 * @param {string[]|null} palette
 * @param {{ species: string|null, items: string[] }} [kind]
 */
export const genomeOf = (seed, palette, kind) => {
  const random = (trait) => traitRandom(seed, trait)
  const look = lookOf(kind?.species)
  const traits = traitsOf(look)
  const shapeName = pick(random('shape'), traits.shapes)

  return {
    species: look ? kind.species : null,
    look,
    items: knownItems(kind?.items),
    shapeName,
    shape: BODY_SHAPES[shapeName],
    ears: traits.ears ?? [pick(random('ears'), EAR_KINDS)],
    marking: pick(random('marking'), traits.markings),
    tailTip: pick(random('tip'), TAIL_TIPS),
    tailBands: random('bands')() < 0.55 && !look,
    catMouth: look?.catMouth ?? random('mouth')() < 0.5,
    curl: between(random('curl'), 0.85, 1.15),
    eyeGap: between(random('eyeGap'), 0.36, 0.43),
    eyeSize: between(random('eyeSize'), 0.94, 1.08),
    delay: Math.round(between(random('delay'), 0, 4) * 100) / 100,
    colours: coloursOf(palette, seed)
  }
}
