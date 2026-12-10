import { between, pick, traitRandom } from '@/app/components/pet/lib/random'
import { famousOf } from '@/app/components/pet/lib/famous'
import { coloursOf, paletteFor } from '@/app/components/pet/lib/genome'
import { isLogoPixels } from '@/app/lib/isLogoPixels'
import { ITEMS } from '@/app/lib/pet/kind'
import { isDrawn, speciesOf } from '@/app/components/pet/pixel/species'
import { hexToOklch, SHARED } from '@/app/components/pet/pixel/tone'

// A pixel pet's family traits. The seed (from the token address) picks one of each, so two dog
// coins are two different dogs: body shape, markings, ears and the eye gap.

const isItem = (item) => ITEMS.includes(item)

const knownItems = (items) => (Array.isArray(items) ? items : []).filter(isItem)

// The letter needs this much lightness against its coin to read at small sizes.
const LETTER_CONTRAST = 0.2

const lightnessOf = (hex) => hexToOklch(hex).l

// The logo's own first two colours, for the letter coin when there is no logo picture yet. When
// they are too close, the letter goes white or ink, whichever stands out on the coin.
const letterColoursOf = (palette, colours) => {
  const [first = colours.body, second = '#ffffff'] = Array.isArray(palette) ? palette : []
  const coin = lightnessOf(first)
  const readable = Math.abs(coin - lightnessOf(second)) >= LETTER_CONTRAST

  const letter = coin < 0.6
    ? SHARED.white
    : SHARED.ink

  return [first, readable ? second : letter]
}

/**
 * @param {import('@/app/lib/pet/contract').PetState} pet
 */
// A well-known coin's own body tones go over its species' (famous.js).
const lookFor = (species, famous) => {
  const look = speciesOf(species)

  return famous.body
    ? { ...look, body: { ...look.body, ...famous.body } }
    : look
}

export const pixelLookOf = (pet) => {
  const seed = pet.seed ?? pet.address ?? 0
  const random = (trait) => traitRandom(seed, trait)
  const famous = famousOf(pet)
  const named = famous.species ?? pet.kind?.species
  const species = isDrawn(named) ? named : null
  const look = lookFor(species, famous)
  const palette = paletteFor(pet)
  const colours = coloursOf(palette, seed)

  return {
    species,
    look,
    famous,
    food: look.food,
    items: knownItems(pet.kind?.items),
    shape: pick(random('shape'), look.shapes),
    marking: famous.marking ?? pick(random('marking'), look.markings),
    ears: pick(random('ears'), look.ears),
    wideEyes: random('eyeGap')() < 0.4,
    delay: Math.round(between(random('delay'), 0, 4) * 100) / 100,
    base: colours.body,
    accent: colours.accent,
    logo: isLogoPixels(pet.logoPixels) ? pet.logoPixels : null,
    letterColours: letterColoursOf(palette, colours),
    symbol: pet.symbol || pet.name || '?'
  }
}
