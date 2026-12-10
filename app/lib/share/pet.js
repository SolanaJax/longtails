import { hexToHsl, isHex } from '@/app/components/pet/lib/colour'
import { paletteFor } from '@/app/components/pet/lib/genome'
import { MAX_LEVEL } from '@/app/lib/game/levels'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { SCENARIOS } from '@/app/lib/pet/fixtures'
import { POPULAR_COINS } from '@/app/lib/popular'
import { addressBytesOf } from '@/app/lib/share/bytes'
import {
  HUE,
  LETTERS,
  MOOD_KEYS,
  SAMPLE_KEYS,
  SPECIES_KEYS,
  STAGE_KEYS,
  WEAR_KEYS
} from '@/app/lib/share/lists'

// A pet on a share card. A sample pet is named by its key; any other coin by its mint, with
// what the game drew it with: its animal, its body colour as a hue and the letter on its coin.
// So the card draws the same pet with no network at all.

const SAMPLE_SYMBOLS = new Map(SAMPLE_KEYS.map((key) => {
  return [key, SCENARIOS[key].input.snapshot.symbol]
}))

const SAMPLE_BY_ADDRESS = new Map(SAMPLE_KEYS.map((key) => {
  return [SCENARIOS[key].input.snapshot.address, key]
}))

const POPULAR_SYMBOLS = new Map(POPULAR_COINS.map((coin) => [coin.mint, coin.symbol]))

/**
 * The ticker the card may print: a sample pet's, or a well-known coin's from the popular list.
 * Null for any other coin, since a ticker anyone can pick is free text.
 * @param {Object} pet A card's pet
 * @returns {string|null}
 */
export const petNameOf = (pet) => {
  if (pet.sample) return SAMPLE_SYMBOLS.get(pet.sample) ?? null

  return POPULAR_SYMBOLS.get(pet.mint) ?? null
}

// Pale tints count as colour too, as for the pets' own bodies (pet/lib/genome.js).
const isVivid = ({ s, l }) => s > 0.22 && l > 0.14 && l < 0.95

const averageLightness = (colours) => {
  return colours.reduce((sum, colour) => sum + colour.l, 0) / colours.length
}

// The body colour the game draws from a palette: its first vivid colour, else a grey as dark or
// light as the palette, else the seed's own colour.
const hueOfPalette = (palette) => {
  const colours = (Array.isArray(palette) ? palette : []).filter(isHex).map(hexToHsl)
  const vivid = colours.find(isVivid)
  if (vivid) return Math.round(vivid.h) % 360
  if (colours.length === 0) return HUE.seed

  return averageLightness(colours) < 0.5
    ? HUE.dark
    : HUE.light
}

const letterOf = (symbol) => {
  const first = String(symbol ?? '').trim().charAt(0).toUpperCase()

  return LETTERS.includes(first) && first !== ''
    ? first
    : ''
}

const pickOr = (list, value, fallback) => (list.includes(value) ? value : fallback)

const levelOf = (level) => {
  const whole = Math.round(Number(level))

  return Number.isFinite(whole)
    ? Math.min(MAX_LEVEL, Math.max(1, whole))
    : 1
}

// The game keeps one look per pet. <PetArt /> also takes a list (['beanie', 'scarf']); a card
// keeps its first look it knows.
const oneWearOf = (wear) => {
  const looks = Array.isArray(wear) ? wear : [wear ?? null]

  return looks.find((look) => WEAR_KEYS.includes(look)) ?? null
}

const lookOf = (state, { level, wear }) => ({
  stage: pickOr(STAGE_KEYS, state.stage, 'adult'),
  mood: pickOr(MOOD_KEYS, state.mood, 'calm'),
  wear: oneWearOf(wear),
  level: levelOf(level)
})

/**
 * The card pet for a PetState, as the screens have it. Null when the pet has no usable
 * address.
 * @param {import('@/app/lib/pet/contract').PetState} state
 * @param {{ level?: number, wear?: string|string[]|null }} [options] Its bond level, and what
 *   it wears (the `wear` prop of <Pet />: a look, 'none', or null for what its kind wears)
 * @returns {Object|null}
 */
export const sharePetOf = (state, { level = 1, wear = null } = {}) => {
  const look = lookOf(state ?? {}, { level, wear })
  const sample = SAMPLE_BY_ADDRESS.get(state?.address)
  if (sample) return { sample, ...look }
  if (addressBytesOf(state?.address) === null) return null

  return {
    mint: state.address,
    species: pickOr(SPECIES_KEYS, state.kind?.species ?? null, null),
    hue: hueOfPalette(paletteFor(state)),
    letter: letterOf(state.symbol),
    ...look
  }
}

const SEED_MOST = 2 ** 32 - 1

const isSeed = (seed) => Number.isInteger(seed) && seed >= 0 && seed <= SEED_MOST

/**
 * A pet drawn beside the main one on a habitat card (fields.js SMALL_PET): like sharePetOf, but
 * a coin pet keeps its seed in place of its mint, so it is small and has no name. Null when it
 * can't be drawn.
 * @param {import('@/app/lib/pet/contract').PetState} state
 * @param {{ level?: number, wear?: string|string[]|null }} [options]
 * @returns {Object|null}
 */
export const smallPetOf = (state, options = {}) => {
  const pet = sharePetOf(state, options)
  if (!pet || pet.sample) return pet

  const { mint, ...rest } = pet
  const seed = isSeed(state.seed) ? state.seed : seedOf(mint)

  return { seed, ...rest }
}
