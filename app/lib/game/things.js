import { utcDayOf } from '@/app/lib/pet/care'

// Things for the habitat, bought with treats: something to want for the treats thinking earns.
// Pure, like game/rules.js: an action takes a world { game, care, pets, now } and returns
// { game, care, change }. The game book keeps the keys owned, in the order bought.

// Cheapest first. `a` is the name in a sentence: "12 more treats: a campfire."
export const THINGS = [
  { key: 'ball', name: 'Ball', a: 'a ball', price: 8 },
  { key: 'flowers', name: 'Flowers', a: 'flowers', price: 12 },
  { key: 'puddle', name: 'Puddle', a: 'a puddle', price: 15 },
  { key: 'mushrooms', name: 'Mushrooms', a: 'mushrooms', price: 18 },
  { key: 'tree', name: 'Tree', a: 'a tree', price: 22 },
  { key: 'swing', name: 'Swing', a: 'a swing', price: 28 },
  { key: 'campfire', name: 'Campfire', a: 'a campfire', price: 35 },
  { key: 'tent', name: 'Tent', a: 'a tent', price: 45 },
  { key: 'slide', name: 'Slide', a: 'a slide', price: 55 },
  { key: 'rainbow', name: 'Rainbow', a: 'a rainbow', price: 100 },
  { key: 'treehouse', name: 'Treehouse', a: 'a treehouse', price: 300 },
  { key: 'fountain', name: 'Fountain', a: 'a fountain', price: 400 },
  { key: 'balloon', name: 'Hot-air balloon', a: 'a hot-air balloon', price: 500 }
]

// Things that are won, never sold: owned at once, shown in the habitat like a bought thing, and
// never in the shop. The sundial is what all six months of the second ladder give, the mailbox
// what postcards from MAILBOX_AT friends give (game/social.js).
export const SUNDIAL = 'sundial'

export const MAILBOX = 'mailbox'

export const MAILBOX_AT = 10

export const WON_THINGS = [
  { key: SUNDIAL, name: 'Sundial', a: 'a sundial', wonBy: 'Clear all six months of ladder 2.' },
  { key: MAILBOX, name: 'Mailbox', a: 'a mailbox', wonBy: 'Get postcards from 10 friends.' }
]

export const THING_KEYS = [...THINGS, ...WON_THINGS].map((thing) => thing.key)

export const thingOf = (key) => THINGS.find((thing) => thing.key === key) ?? null

const isWonKey = (key) => WON_THINGS.some((thing) => thing.key === key)

/**
 * The book with a won thing owned, once: the habitat shows it after the things bought.
 * @param {Object} game The game book
 * @param {string} key One of WON_THINGS
 */
export const withWonThing = (game, key) => {
  if (!isWonKey(key) || game.things.includes(key)) return game

  return { ...game, things: [...game.things, key] }
}

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

/**
 * Buys a thing for the habitat. A buy counts as opening the shop today (`shopSeenDay`), so Next
 * leaves the shop for 3 days. reasons: unknown, won (a thing that is won, never sold), owned,
 * noTreats (fewer treats than its price)
 */
export const buyThingIn = (world, key) => {
  const { game } = world
  const thing = thingOf(key)
  if (isWonKey(key)) return refused(world, 'won')
  if (!thing) return refused(world, 'unknown')
  if (game.things.includes(key)) return refused(world, 'owned')
  if (game.treats < thing.price) return refused(world, 'noTreats')

  return {
    game: {
      ...game,
      treats: game.treats - thing.price,
      things: [...game.things, key],
      shopSeenDay: utcDayOf(world.now)
    },
    care: world.care,
    change: { ok: true, treats: -thing.price, key }
  }
}

/**
 * The player opened the shop from Next today: the shop step leads at most once in 3 days
 * (next.js SHOP_EVERY_DAYS), so it never blocks the day's end. Saves `shopSeenDay`.
 * { ok: true }
 */
export const seeShopIn = (world) => {
  return {
    game: { ...world.game, shopSeenDay: utcDayOf(world.now) },
    care: world.care,
    change: { ok: true }
  }
}

// The cheapest thing not owned yet, and how many more treats it takes, or null when all are.
const nextThingOf = (game) => {
  const thing = THINGS.find((item) => !game.things.includes(item.key))
  if (!thing) return null

  const { key, name, a, price } = thing

  return { key, name, a, price, toGo: Math.max(0, price - game.treats) }
}

// What the treats are saving up for: the cheapest thing not owned that they do not reach yet,
// with the treats in hand, or the dearest one not owned once they reach them all. Null when
// all are owned.
const savingOf = (game) => {
  const isWanted = (item) => !game.things.includes(item.key)
  const wanted = THINGS.filter(isWanted)
  const isOutOfReach = (item) => item.price > game.treats
  const thing = wanted.find(isOutOfReach) ?? wanted.at(-1)
  if (!thing) return null

  const { key, name, price } = thing

  return { key, name, price, have: game.treats, reached: game.treats >= price }
}

/**
 * The habitat's things for the screens: `owned` keys in the order bought or won, the `shop`
 * (every thing for sale, cheapest first, with `owned` and `canBuy`; won things are never in it)
 * and `next`, the cheapest thing for sale not owned with the treats still to go (0 when it can
 * be bought now), or null when all are owned. `saving` is what the treats are saving up for (the
 * cheapest thing not owned they do not reach yet) with `have`, the treats in hand, and `reached`
 * (true only once they reach every thing left), or null when all are owned.
 * @param {Object} game The game book
 */
export const thingsViewOf = (game) => {
  const isOwned = (key) => game.things.includes(key)

  const shop = THINGS.map(({ key, name, price }) => ({
    key,
    name,
    price,
    owned: isOwned(key),
    canBuy: !isOwned(key) && game.treats >= price
  }))

  return { owned: game.things, shop, next: nextThingOf(game), saving: savingOf(game) }
}
