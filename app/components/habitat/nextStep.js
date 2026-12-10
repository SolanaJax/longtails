import { lookNameOf } from '@/app/components/sheet/playWords'

// What the next treats buy, for the bond card: "2 more treats: a flower for SUNNY". The Next
// button and the tomorrow lines come from the rules (`game.next`, `game.tomorrow`). Pure.

const treatWord = (count) => (count === 1 ? 'treat' : 'treats')

// "a flower", but "shades" and "headphones" take no "a".
export const withArticle = (name) => {
  const lower = name.toLowerCase()

  return lower.endsWith('s') ? lower : `a ${ lower }`
}

/**
 * How many treats until the pet's next look, or null at the top or with no look ahead.
 * @param {{ level: { into: number, need: number|null, nextLook: string|null } }} pet
 */
export const treatsToLookOf = (pet) => {
  const level = pet?.level
  if (!level?.need || !level.nextLook) return null

  return Math.max(1, level.need - level.into)
}

// "2 more treats: a flower for SUNNY", or null.
export const treatWantLineOf = ({ pet, symbol }) => {
  const count = treatsToLookOf(pet)
  if (count === null) return null

  const look = withArticle(lookNameOf(pet.level.nextLook))

  return `${ count } more ${ treatWord(count) }: ${ look } for ${ symbol }`
}
