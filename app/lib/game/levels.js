import { rngOf } from '@/app/lib/seeded'

// Bond levels and the looks they unlock. Bond itself lives in the care record (pet/care.js).

// The bond each level starts at, levels 1 to 10.
export const LEVEL_STARTS = [0, 5, 15, 30, 50, 75, 105, 140, 180, 225]

export const LEVEL_NAMES = [
  'New friend',
  'Buddy',
  'Pal',
  'Good pal',
  'Close friend',
  'Best friend',
  'Sidekick',
  'Partner',
  'Family',
  'Soulmate'
]

// One look per level from level 2. The keys of `<Pet wear />`. Each pet unlocks them in its own
// order (lookLadderOf), so pets end up looking different. Without a mint, this order.
export const LOOKS = [
  'bow',
  'flower',
  'partyHat',
  'shades',
  'beanie',
  'headphones',
  'hat',
  'halo',
  'crown'
]

// The looks a finished school unit gives every pet of the wallet, in unit order.
export const SCHOOL_LOOKS = [
  'chefHat',
  'gradCap',
  'detective',
  'captain',
  'nightcap',
  'hardHat',
  'wizardHat'
]

// The look the month ladder gives once all six months are cleared (plan/ladder.js), worn like a
// school look but owned from the ladder, not from a unit.
export const LADDER_LOOK = 'calendarHat'

// The look postcards from FRIEND_LOOK_AT friends give (game/social.js), worn like the ladder's.
export const FRIEND_LOOK = 'scarf'

export const FRIEND_LOOK_AT = 3

// Every look won outside the bond levels: the school's, the ladder's, then the friends'.
export const EARNED_LOOKS = [...SCHOOL_LOOKS, LADDER_LOOK, FRIEND_LOOK]

export const MAX_LEVEL = LEVEL_STARTS.length

// What the player can pick besides a look: bare, or null for what its kind wears.
export const BARE = 'none'

const levelNumberOf = (bond) => {
  const points = Number.isFinite(bond) ? bond : 0

  return LEVEL_STARTS.filter((start) => points >= start).length || 1
}

const ladders = new Map()

const seededLadderOf = (mint) => {
  if (!ladders.has(mint)) ladders.set(mint, rngOf(`looks|${ mint }`).shuffle(LOOKS))

  return ladders.get(mint)
}

/**
 * The order a pet unlocks the LOOKS in, from level 2: the same looks for every pet, shuffled by
 * its mint, so the same pet always gets the same order. `first`, the pet's saved first look
 * (firstLookOf), comes first and the rest keep their order. LOOKS as they are without a mint.
 * @param {string} [mint]
 * @param {string|null} [first]
 * @returns {string[]}
 */
export const lookLadderOf = (mint, first = null) => {
  if (!mint) return LOOKS

  const seeded = seededLadderOf(mint)
  if (!isLook(first) || seeded[0] === first) return seeded

  return [first, ...seeded.filter((look) => look !== first)]
}

/**
 * The level 2 look for a pet seen for the first time: the first of its own ladder that no pet in
 * `taken` (the first looks the wallet's other pets have) has yet. With every look taken, its own
 * first. Saved once (game book `firstLook`), so it never changes as pets come and go.
 * @param {string} mint
 * @param {string[]} taken
 */
export const firstLookOf = (mint, taken) => {
  const seeded = seededLadderOf(mint)
  const isFree = (look) => !taken.includes(look)

  return seeded.find(isFree) ?? seeded[0]
}

// `who` is a mint, or a pet's own ladder (lookLadderOf with its first look).
const ladderOf = (who) => (Array.isArray(who) ? who : lookLadderOf(who))

// The look a level unlocks for this pet, or null for level 1 and past the last level.
export const lookOfLevel = (level, who) => ladderOf(who)[level - 2] ?? null

/**
 * The level that unlocks a look for this pet, or null for a key that is not a level look.
 * @param {string} look
 * @param {string|string[]} [who] A mint, or the pet's ladder
 */
export const lookLevelOf = (look, who) => {
  const index = ladderOf(who).indexOf(look)

  return index === -1 ? null : index + 2
}

/**
 * The bond level, as { level, name, into, need, nextLook }: `into` is the bond gained inside
 * this level, `need` the bond this level takes in all (null at the last level), and `nextLook`
 * the look the next level unlocks for this pet (null when there is none).
 * @param {number} bond
 * @param {string|string[]} [who] A mint, or the pet's ladder
 */
export const levelOf = (bond, who) => {
  const level = levelNumberOf(bond)
  const start = LEVEL_STARTS[level - 1]
  const nextStart = LEVEL_STARTS[level] ?? null

  return {
    level,
    name: LEVEL_NAMES[level - 1],
    into: Math.max(0, (bond ?? 0) - start),
    need: nextStart === null ? null : nextStart - start,
    nextLook: lookOfLevel(level + 1, who)
  }
}

// The looks this pet unlocked by a level, in unlock order.
export const looksAt = (level, who) => ladderOf(who).slice(0, Math.max(0, level - 1))

export const isLook = (key) => LOOKS.includes(key)

/**
 * What a bond change did to the level: { levelBefore, levelAfter, look }. `look` is the newest
 * look the change unlocked for this pet, or null.
 * @param {number} bondBefore
 * @param {number} bondAfter
 * @param {string|string[]} [who] A mint, or the pet's ladder
 */
export const levelChangeOf = (bondBefore, bondAfter, who) => {
  const levelBefore = levelNumberOf(bondBefore)
  const levelAfter = levelNumberOf(bondAfter)
  const look = levelAfter > levelBefore ? lookOfLevel(levelAfter, who) : null

  return { levelBefore, levelAfter, look }
}
