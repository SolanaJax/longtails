import { hslToHex } from '@/app/components/pet/lib/colour'
import { NECK_WEARS } from '@/app/components/pet/wear'
import { DEMO_CARDS } from '@/app/lib/demo'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { HUE } from '@/app/lib/share/lists'

// A card's pet as a PetState that <PetArt /> can draw, from the card alone. It shows the pet's
// stage, mood and look, but none of its troubles: a share card is a moment, not a check-up.

const NO_APPETITE = { level: 'none', reason: null }

// The body colour from the card's hue, as a palette of one colour (pet/lib/genome.js).
const PALETTES = {
  [HUE.dark]: ['#3a3a48'],
  [HUE.light]: ['#efe9df'],
  [HUE.seed]: null
}

const paletteOfHue = (hue) => {
  if (hue in PALETTES) return PALETTES[hue]

  return [hslToHex({ h: hue, s: 0.75, l: 0.55 })]
}

const lookOf = (pet) => {
  const ghost = pet.stage === 'ghost'

  return {
    stage: pet.stage,
    mood: ghost ? 'calm' : pet.mood,
    conditions: [],
    health: ghost ? 0 : 100,
    energy: 50,
    appetite: NO_APPETITE
  }
}

const sampleStateOf = (pet) => ({ ...DEMO_CARDS[pet.sample].state, ...lookOf(pet) })

// A small pet (fields.js SMALL_PET) has its seed and no mint.
const coinStateOf = (pet) => ({
  address: pet.mint ?? null,
  seed: pet.mint ? seedOf(pet.mint) : pet.seed,
  name: pet.letter,
  symbol: pet.letter,
  imageUrl: null,
  palette: paletteOfHue(pet.hue),
  logoPixels: null,
  kind: { species: pet.species, items: [] },
  ...lookOf(pet)
})

/**
 * @param {Object} pet A card's pet
 * @returns {import('@/app/lib/pet/contract').PetState}
 */
export const drawnStateOf = (pet) => (pet.sample ? sampleStateOf(pet) : coinStateOf(pet))

const isOnNeck = (wear) => NECK_WEARS.includes(wear)

/**
 * What the pet wears on the card: the card's own look when it has one (a unit's hat, the
 * calendar hat), else what the player had on it. A look on the neck (the scarf) stays on under
 * the card's hat, as <PetArt /> draws a list: ['calendarHat', 'scarf']. A ghost wears nothing.
 * @param {Object} pet
 * @param {string|null} [cardWear]
 * @returns {string|string[]|null}
 */
export const drawnWearOf = (pet, cardWear = null) => {
  if (pet.stage === 'ghost') return null
  if (!cardWear) return pet.wear
  if (isOnNeck(pet.wear) && !isOnNeck(cardWear)) return [cardWear, pet.wear]

  return cardWear
}
