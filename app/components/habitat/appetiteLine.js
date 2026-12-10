const hasNeed = (pet, kind) => pet.care.needs.some((need) => need.kind === kind)

const isMealDue = (pet) => hasNeed(pet, 'meal') || hasNeed(pet, 'skip')

// One row per part of the line, in the order it reads. Each counts the live pets that match.
const PARTS = [
  {
    isMatch: isMealDue,
    words: (count) => (count === 1 ? '1 meal due' : `${ count } meals due`)
  }
]

/**
 * "1 meal due" for the habitat header. A price move never makes a pet hungry or stuffed: food
 * follows the meal plan. A pet too sick to eat is not counted here: the header has one health
 * word and one count, its "unwell". Null when nothing is worth saying.
 * @param {{ state: Object, care: { needs: { kind: string }[] } }[]} pets Live pets
 */
export const appetiteLineOf = (pets) => {
  const parts = PARTS
    .map((part) => ({ part, count: pets.filter(part.isMatch).length }))
    .filter(({ count }) => count > 0)
    .map(({ part, count }) => part.words(count))

  return parts.length > 0 ? parts.join(', ') : null
}
