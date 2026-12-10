import { DAY, plural } from '@/app/lib/format'
import {
  BADGES_KEPT,
  FRIENDS_KEPT,
  RESTED_SIGNATURES_KEPT,
  SHARES_KEPT
} from '@/app/lib/game/book'
import { FRIEND_LOOK, FRIEND_LOOK_AT } from '@/app/lib/game/levels'
import { MAILBOX, MAILBOX_AT, withWonThing } from '@/app/lib/game/things'
import { SOCIAL_WORDS } from '@/app/lib/game/words'
import { utcDayOf } from '@/app/lib/pet/care'
import { isPlayerId } from '@/app/lib/share/fields'
import {
  VISIT_TREATS,
  pendingPostcardsOf,
  pendingVisitOf,
  playerIdOf,
  visitViewOf
} from '@/app/lib/share/friends'

// The game side of sharing: badges kept and announced once, ghosts laid to rest counted, a
// friend's pet visiting, postcards from friends, and what is worth showing a friend. Pure, like
// game/rules.js: a rule takes a world { game, care, pets, now } and returns { game, care,
// change }. Reading and clearing the browser's storage is the hook's (useGame.js).
//
// The limits that keep it from being farmed: a visit pays at most once a UTC day whatever the
// number of links, a postcard counts once per friend id, the player's own id never counts, and
// friends give looks and things only, never treats.

// How long a visiting pet stays, from when it first showed.
export const VISIT_STAYS_MS = DAY

// The screens' clock (useNow) is floored to 30 s, so it can be a little behind a visit that just
// came in. A visit is shown from that clock on; only a time well ahead of it is not believed.
const CLOCK_SLACK_MS = 60_000

const unchanged = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const changed = (world, game, change) => {
  return { game, care: world.care, change: { ok: true, ...change } }
}

const dayOf = (world) => utcDayOf(world.now)

const friendOf = (postcard) => postcard.friend

/**
 * What came in through the browser's storage for the rules to take: this browser's player id
 * (made the first time), the visit let in (pendingVisitOf, or null) and the friends whose
 * postcard came back (pendingPostcardsOf, once each). Garbage in the keys reads as nothing. The
 * hook clears VISIT_KEY and POSTCARDS_KEY after.
 * @param {Storage|null} storage
 * @returns {{ myId: string|null, visit: Object|null, friends: string[] }}
 */
export const arrivalsOf = (storage) => {
  const myId = playerIdOf(storage)

  return {
    myId,
    visit: pendingVisitOf(storage),
    friends: pendingPostcardsOf(storage, myId).map(friendOf)
  }
}

// What is worth showing a friend, newest last: { id, day, card }. One per id: an id seen again
// keeps its first day.
const withShareItems = (game, items) => {
  const share = game.share
  const isNew = (item) => !share.items.some((kept) => kept.id === item.id)
  const fresh = items.filter(isNew)
  if (fresh.length === 0) return game

  return { ...game, share: { ...share, items: [...share.items, ...fresh].slice(-SHARES_KEPT) } }
}

const badgeItemOf = (day) => (key) => ({
  id: `badge|${ key }`,
  day,
  card: { kind: 'badge', badge: key }
})

/**
 * Keeps badges just earned (share/badges.js newBadgesOf): each joins `badges` for good and
 * `badgesNew` until the screens announce it (seeBadgesIn), and becomes worth showing a friend.
 * Badges pay nothing. { ok, keys } with the keys kept now.
 * @param {Object} world
 * @param {string[]} keys
 */
export const keepBadgesIn = (world, keys) => {
  const { game } = world
  const isWord = (key) => typeof key === 'string' && /^\w{1,40}$/.test(key)
  const isNew = (key, index, all) => !game.badges.includes(key) && all.indexOf(key) === index
  const fresh = (Array.isArray(keys) ? keys : []).filter(isWord).filter(isNew)
  if (fresh.length === 0) return unchanged(world, 'none')

  const kept = {
    ...game,
    badges: [...game.badges, ...fresh].slice(-BADGES_KEPT),
    badgesNew: [...game.badgesNew, ...fresh].slice(-BADGES_KEPT)
  }

  const shown = withShareItems(kept, fresh.map(badgeItemOf(dayOf(world))))

  return changed(world, shown, { keys: fresh })
}

/**
 * The screens announced the new badges: `badgesNew` empties. { ok }
 */
export const seeBadgesIn = (world) => changed(world, { ...world.game, badgesNew: [] }, {})

/**
 * Counts the ghosts one lay to rest transaction closed (flows/results.js burnResultOf):
 * `rested` goes up by each mint in `closed`, only when it is confirmed, once per signature.
 * { ok, rested } with the ghosts counted now. reasons: notConfirmed, counted (this signature
 * already was)
 * @param {Object} world
 * @param {{ outcome: string, signature: string|null, closed: string[] }} result
 */
export const restGhostsIn = (world, result) => {
  const { game } = world
  const closed = Array.isArray(result?.closed) ? new Set(result.closed) : new Set()
  const signature = typeof result?.signature === 'string' ? result.signature : null
  if (result?.outcome !== 'confirmed' || closed.size === 0) return unchanged(world, 'notConfirmed')
  if (signature && game.restedSignatures.includes(signature)) return unchanged(world, 'counted')

  const signatures = signature
    ? [...game.restedSignatures, signature].slice(-RESTED_SIGNATURES_KEPT)
    : game.restedSignatures

  const rested = { ...game, rested: game.rested + closed.size, restedSignatures: signatures }

  return changed(world, rested, { rested: closed.size })
}

/**
 * A friend's pet came to visit (share/friends.js pendingVisitOf, checked again here). It shows
 * for VISIT_STAYS_MS from when it first showed; a new visit takes its place. It brings
 * VISIT_TREATS treats at most once a UTC day, whatever the number of visits or links. A visit
 * from the player's own pet shows nothing and pays nothing. { ok, treats }
 * with the treats paid now (0 when a visit already paid today). reasons: none (no visit), own
 * (the player's own pet)
 * @param {Object} world
 * @param {{ visit: Object|null, myId: string|null }} arrival
 */
export const takeVisitIn = (world, { visit, myId }) => {
  const shown = visitViewOf(visit?.code)
  if (!shown) return unchanged(world, 'none')
  if (isPlayerId(myId) && shown.from === myId) return unchanged(world, 'own')

  const { game } = world
  const day = dayOf(world)

  // The same link again does not show the pet for another 24 hours.
  const isSame = game.visit?.code === shown.code
  const pays = game.visitPaidDay !== day
  const treats = pays ? VISIT_TREATS : 0

  const visited = {
    ...game,
    visit: isSame ? game.visit : { code: shown.code, seenAt: world.now, treats },
    visitPaidDay: pays ? day : game.visitPaidDay,
    treats: game.treats + treats
  }

  return changed(world, visited, { treats })
}

/**
 * The friends a postcard came back from (share/friends.js pendingPostcardsOf): each id counts
 * once ever, never the player's own, at most FRIENDS_KEPT. MAILBOX_AT friends give the mailbox.
 * { ok, friends } with the ids counted now. reasons: none
 * @param {Object} world
 * @param {{ friends: string[], myId: string|null }} arrival
 */
export const takePostcardsIn = (world, { friends, myId }) => {
  const { game } = world
  const day = dayOf(world)
  const isCounted = (id) => game.friends.some((friend) => friend.id === id)
  const isNew = (id, index, all) => !isCounted(id) && all.indexOf(id) === index
  const isFriend = (id) => isPlayerId(id) && id !== myId
  const room = Math.max(0, FRIENDS_KEPT - game.friends.length)
  const ids = Array.isArray(friends) ? friends : []
  const fresh = ids.filter(isFriend).filter(isNew).slice(0, room)
  if (fresh.length === 0) return unchanged(world, 'none')

  const added = { ...game, friends: [...game.friends, ...fresh.map((id) => ({ id, day }))] }
  const withMailbox = added.friends.length >= MAILBOX_AT ? withWonThing(added, MAILBOX) : added

  return changed(world, withMailbox, { friends: fresh })
}

// The ladder months cleared, both ladders, as `month|key` ids.
const clearedMonthsOf = (game) => {
  const months = {
    ...(game.plan?.ladder?.months ?? {}),
    ...(game.plan?.ladderTwo?.months ?? {})
  }

  const isCleared = ([, month]) => month?.cleared === true

  return Object.entries(months).filter(isCleared).map(([key]) => key)
}

const monthItemOf = (day) => (key) => ({
  id: `month|${ key }`,
  day,
  card: { kind: 'month', month: key }
})

const weekTestItemOf = (day) => ({ week, right, of }) => ({
  id: `weekTest|${ week }`,
  day,
  card: { kind: 'weekTest', week, right, of }
})

/**
 * The game book after an action, with the ladder months it cleared and the week test it took
 * worth showing a friend (Next's share step). The same book `after` when there are none.
 * @param {{ before: Object, after: Object, day: string }} step
 */
export const sharesAfter = ({ before, after, day }) => {
  const clearedBefore = clearedMonthsOf(before)
  const isNewMonth = (key) => !clearedBefore.includes(key)
  const testsBefore = (before.school?.weekTests ?? []).map((test) => test.week)
  const isNewTest = (test) => !testsBefore.includes(test.week)

  const items = [
    ...clearedMonthsOf(after).filter(isNewMonth).map(monthItemOf(day)),
    ...(after.school?.weekTests ?? []).filter(isNewTest).map(weekTestItemOf(day))
  ]

  return items.length > 0 ? withShareItems(after, items) : after
}

/**
 * Next showed its share step today: it may show again today, then rests (next.js
 * SHARE_EVERY_DAYS). Saves `share.offeredDay` once a day. { ok }
 */
export const offerShareIn = (world) => {
  const day = dayOf(world)
  const { share } = world.game
  if (share.offeredDay === day) return unchanged(world, 'offered')

  return changed(world, { ...world.game, share: { ...share, offeredDay: day } }, {})
}

/**
 * The player opened the share step's card, or put it away: no more share steps today, and that
 * item is not offered again. { ok }
 * @param {Object} world
 * @param {string} [id] The step's `key`
 */
export const seeShareIn = (world, id) => {
  const { share } = world.game
  const items = share.items.filter((item) => item.id !== id)

  return changed(world, { ...world.game, share: { ...share, doneDay: dayOf(world), items } }, {})
}

const isPaidTreats = (value) => Number.isInteger(value) && value >= 0 && value <= VISIT_TREATS

/**
 * The friend's pet visiting now, or null: visitViewOf ({ code, from, pet, name }) with
 * `seenAt` and `leavesAt`, for VISIT_STAYS_MS from when it first showed, from the first tick of
 * the screens' clock after it came. `treats` is what this visit really paid: 0 when another
 * visit already paid that day (or for a visit saved before it was kept).
 * @param {Object} game The game book
 * @param {number} now
 */
export const visitorOf = (game, now) => {
  const visit = game.visit
  const gone = now - visit?.seenAt >= VISIT_STAYS_MS
  const ahead = visit?.seenAt - now > CLOCK_SLACK_MS
  if (!visit || gone || ahead) return null

  const shown = visitViewOf(visit.code)
  if (!shown) return null

  const treats = isPaidTreats(visit.treats) ? visit.treats : 0

  return { ...shown, treats, seenAt: visit.seenAt, leavesAt: visit.seenAt + VISIT_STAYS_MS }
}

// What postcards from friends give, in order. Looks and things only, never treats.
export const FRIEND_REWARDS = [
  { at: 1, reward: 'stamp', name: 'a postcard stamp' },
  { at: FRIEND_LOOK_AT, reward: FRIEND_LOOK, name: 'the friendship scarf' },
  { at: MAILBOX_AT, reward: MAILBOX, name: 'a mailbox' }
]

/**
 * The friends for the screens: `count` the friends whose postcard came back, `stamp` true from
 * the first (the UI draws the stamp), `scarf` and `mailbox` true once earned, `next` the next
 * reward ({ at, reward, name, toGo }) or null, `line` "2 postcards. 1 more for the friendship
 * scarf."
 * @param {Object} game The game book
 */
export const friendsViewOf = (game) => {
  const count = game.friends.length
  const row = FRIEND_REWARDS.find((reward) => reward.at > count) ?? null
  const next = row && { ...row, toGo: row.at - count }
  const has = (reward) => count >= FRIEND_REWARDS.find((each) => each.reward === reward).at

  return {
    count,
    stamp: has('stamp'),
    scarf: has(FRIEND_LOOK),
    mailbox: has(MAILBOX),
    next,
    line: SOCIAL_WORDS.friends({ count, next, postcards: plural(count, 'postcard') })
  }
}

/**
 * The badges the screens have not announced yet: the rows of `badges` (badgesOf) whose key is
 * in `badgesNew`, in the order earned.
 * @param {Object} game The game book
 * @param {Object[]} badges badgesOf
 */
export const newBadgesViewOf = (game, badges) => {
  const rowOf = (key) => badges.find((badge) => badge.key === key)

  return game.badgesNew.map(rowOf).filter(Boolean)
}
