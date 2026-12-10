// Looks a pet can wear. Every body draws all of them: the hand-drawn dog and plain pet
// (hero/wear.js) and the classic animals (pixel/wear.js).

// Unlocked by its bond level, in the order they unlock.

export const WEARS = [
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

// Given to every pet in the wallet for finishing a unit of lessons, in unit order.
export const SCHOOL_WEARS = [
  'gradCap',
  'detective',
  'chefHat',
  'captain',
  'nightcap',
  'hardHat',
  'wizardHat'
]

// Given to every pet in the wallet for clearing all six months of the Beat the plan ladder.
export const PLAN_WEARS = ['calendarHat']

// Given for postcards from friends. Worn round the neck, so a pet wears it with a hat.
export const SHARE_WEARS = ['scarf']

export const NECK_WEARS = ['scarf']

const ALL_WEARS = [...WEARS, ...SCHOOL_WEARS, ...PLAN_WEARS, ...SHARE_WEARS]

const isNeckWear = (wear) => NECK_WEARS.includes(wear)

const isOnHead = (wear) => wear !== 'shades' && !isNeckWear(wear)

// Looks on the head. They take the ice pack's place.
export const HEAD_WEARS = ALL_WEARS.filter(isOnHead)

// What a pet's kind may wear on its own. A set look replaces them.
const KIND_WEARS = ['hat', 'crown', 'glasses']

const isKindWear = (item) => KIND_WEARS.includes(item)

export const isWear = (wear) => ALL_WEARS.includes(wear)

/**
 * A pet's look with what it wears. `wear` null or undefined keeps what its kind wears today;
 * 'none' leaves it bare; one of WEARS, SCHOOL_WEARS or PLAN_WEARS puts that on instead of its
 * kind's hat, crown or glasses. A look on the neck (NECK_WEARS) keeps them, and comes back as
 * `neck`. A list wears one of each, like ['beanie', 'scarf'].
 * @param {Object} look From pixel/look
 * @param {string|string[]|null} [wear]
 */
export const wornLook = (look, wear) => {
  if (wear == null) return look

  const worn = [wear].flat()
  const neck = worn.find(isNeckWear) ?? null
  const onTop = worn.filter((item) => !isNeckWear(item))
  const head = onTop.find(isWear) ?? null
  const bare = onTop.length > 0

  if (!bare && !neck) return look

  return {
    ...look,
    items: bare ? look.items.filter((item) => !isKindWear(item)) : look.items,
    wear: head,
    ...(neck ? { neck } : {})
  }
}
