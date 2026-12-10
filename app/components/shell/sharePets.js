import { isGhost } from '@/app/lib/attention'
import { sharePetOf } from '@/app/lib/share/pet'

// Which pet a share card shows. A card about one pet shows that pet as the game draws it: its
// bond level and what it wears. A card about the player (a rank, a flame, a week) shows the pet
// with the most bond, so the picture is the pet they played with most. Pets on the cards of a
// win are glad, as on the school's end screens, whatever their coin did today.

const isEgg = (state) => state?.stage === 'egg'

const isCardPet = (state) => Boolean(state) && !isGhost(state) && !isEgg(state)

/**
 * @param {Object|null} game The game view (game.pets[mint] has `bond`, `level` and `wear`)
 * @param {string} mint
 * @returns {{ level: number, wear: string|null }}
 */
export const shareLookOf = (game, mint) => {
  const pet = game?.pets?.[mint]

  return { level: pet?.level?.level ?? 1, wear: pet?.wear ?? null }
}

/**
 * The card pet for one pet, or null when it can't be drawn on a card.
 * @param {Object|null} game
 * @param {Object|null} state
 */
export const sharePetIn = (game, state) => {
  if (!state) return null

  return sharePetOf(state, shareLookOf(game, state.address))
}

/**
 * The card pet for one pet, glad, for the card of a win.
 * @param {Object|null} game
 * @param {Object|null} state
 */
export const gladSharePetIn = (game, state) => {
  return state ? sharePetIn(game, { ...state, mood: 'happy' }) : null
}

const bondOf = (game, state) => game?.pets?.[state.address]?.bond ?? 0

/**
 * The state of the pet with the most bond among the living, hatched pets, the first on a tie.
 * @param {Object|null} game
 * @param {Object[]} states
 */
export const topPetStateOf = (game, states) => {
  const pets = (Array.isArray(states) ? states : []).filter(isCardPet)
  if (pets.length === 0) return null

  return pets.reduce((best, state) => {
    return bondOf(game, state) > bondOf(game, best) ? state : best
  })
}

/**
 * That pet as a share card pet, glad.
 * @param {Object|null} game
 * @param {Object[]} states
 */
export const topSharePetOf = (game, states) => {
  const top = topPetStateOf(game, states)

  return top ? gladSharePetIn(game, top) : null
}
