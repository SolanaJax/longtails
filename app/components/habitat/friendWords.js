import { plural } from '@/app/lib/format'

// The words and the order of the friend moments (FriendMoments.js), apart so they can be tested.

/**
 * The moment waiting: a new visitor first, as it is the newer news when both wait, then a
 * postcard count above the last one shown. `seen` is what was already shown,
 * `{ visit, postcards }`.
 * @param {{ game: Object, seen: Object }} input
 */
export const momentOf = ({ game, seen }) => {
  const visitor = game.visitor
  const newVisit = Boolean(visitor?.pet && visitor.code) && seen.visit !== visitor.code
  if (newVisit) return { kind: 'visit', visitor }

  const count = game.friends?.count ?? 0
  if (game.friends?.line && count > (seen.postcards ?? 0)) {
    return { kind: 'postcard', friends: game.friends }
  }

  return null
}

/**
 * "POND came to visit and brought 3 treats." Only what the visit really brought: no word about
 * treats when there were none (visitor.treats).
 * @param {Object} visitor game.visitor
 */
export const visitLineOf = (visitor) => {
  const name = visitor.name ?? 'A friend\'s pet'
  if (!(visitor.treats > 0)) return `${ name } came to visit.`

  return `${ name } came to visit and brought ${ plural(visitor.treats, 'treat') }.`
}
