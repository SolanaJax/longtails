import { DEMO_WALLET } from '@/app/lib/demo'
import { gameKeyOf } from '@/app/lib/game/book'
import { POPULAR_WALLET } from '@/app/lib/popular'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { toBase64Url } from '@/app/lib/share/bytes'
import { PLAYER_ID_BYTES, isPlayerId } from '@/app/lib/share/fields'
import { VISIT_TREATS } from '@/app/lib/share/kinds'
import { cardOfCode } from '@/app/lib/share/payload'
import { petNameOf } from '@/app/lib/share/pet'

// A pet that visits a friend, and the postcard that comes back. Pure, apart from the storage
// passed in (window.localStorage in the browser), so the rules and the tests can call it.
//
// A player id is 6 random bytes made once per browser. It is not a wallet and says nothing about
// the person: it only lets a thanks link find its way back to the pet that visited.
//
// Nothing here pays. The rules pay, within limits that keep it from being farmed: a visit's
// treats at most once a day, a postcard once per friend id, and rewards that are looks and
// stamps only.

export const PLAYER_KEY = 'longtails:player'

export const VISIT_KEY = 'longtails:visit:pending'

export const POSTCARDS_KEY = 'longtails:postcards:pending'

export { VISIT_TREATS }

const POSTCARDS_KEPT = 30

const VISITED_PREFIX = 'longtails:visited:'

const read = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

const write = (storage, key, value) => {
  try {
    storage?.setItem(key, value)

    return true
  } catch {
    return false
  }
}

const randomBytes = (count) => Array.from(crypto.getRandomValues(new Uint8Array(count)))

/**
 * This browser's player id, made and kept the first time. Null when there is no storage to keep
 * it in, so nothing is sent that could not come back.
 * @param {Storage|null} storage
 * @param {(count: number) => number[]} [random] Random bytes, for tests
 * @returns {string|null}
 */
export const playerIdOf = (storage, random = randomBytes) => {
  const kept = keptPlayerIdOf(storage)
  if (kept) return kept

  const id = toBase64Url(random(PLAYER_ID_BYTES))

  return write(storage, PLAYER_KEY, id) && read(storage, PLAYER_KEY) === id ? id : null
}

/**
 * The player id this browser already has, or null: read only, it makes none.
 * @param {Storage|null} storage
 */
export const keptPlayerIdOf = (storage) => {
  const kept = read(storage, PLAYER_KEY)

  return isPlayerId(kept) ? kept : null
}

const visitOfCode = (code) => {
  const card = cardOfCode(code)

  return card?.kind === 'visit' ? card : null
}

/**
 * What a visit link shows: { code, from, pet, name, treats }, or null when the code is not a
 * visit.
 * @param {unknown} code
 */
export const visitViewOf = (code) => {
  const card = visitOfCode(code)
  if (!card) return null

  return { code, from: card.from, pet: card.pet, name: petNameOf(card.pet), treats: VISIT_TREATS }
}

/**
 * The visit card for one of the player's pets, or null without a player id.
 * @param {Object} pet A card pet (share/pet.js sharePetOf)
 * @param {string|null} myId
 */
export const visitCardOf = (pet, myId) => {
  if (!pet || !isPlayerId(myId)) return null

  return { kind: 'visit', pet, from: myId }
}

/**
 * Keeps a visit to show in the habitat ("Let it in"): the code only, one at a time. False for a
 * code that is not a visit, or the player's own pet.
 * @param {Storage|null} storage
 * @param {string} code
 * @param {string|null} myId
 */
export const letVisitIn = (storage, code, myId) => {
  const card = visitOfCode(code)
  if (!card || card.from === myId) return false

  return write(storage, VISIT_KEY, code)
}

/**
 * The visit waiting to be shown: visitViewOf of the kept code, or null. The rules remove
 * VISIT_KEY once the visit is over.
 * @param {Storage|null} storage
 */
export const pendingVisitOf = (storage) => visitViewOf(read(storage, VISIT_KEY))

/**
 * The thanks card a visited player sends back, or null: without a player id, or for the
 * player's own pet.
 * @param {{ from: string, pet: Object }} visit A visit card or visitViewOf
 * @param {string|null} myId
 */
export const thanksCardOf = (visit, myId) => {
  if (!visit || !isPlayerId(myId) || visit.from === myId) return null

  return { kind: 'thanks', pet: visit.pet, to: visit.from, from: myId }
}

/**
 * The friend id a thanks link counts for, or null when it is not a thanks link, not for this
 * player, or the player's own.
 * @param {unknown} code
 * @param {string|null} myId
 * @returns {string|null}
 */
export const postcardOf = (code, myId) => {
  const card = cardOfCode(code)
  const isForMe = card?.kind === 'thanks' && isPlayerId(myId) && card.to === myId

  return isForMe && card.from !== myId ? card.from : null
}

const postcardCodesOf = (storage) => {
  try {
    const codes = JSON.parse(read(storage, POSTCARDS_KEY) ?? '[]')

    return Array.isArray(codes) ? codes.filter((code) => typeof code === 'string') : []
  } catch {
    return []
  }
}

/**
 * Keeps a thanks link for the habitat to collect. False when it is not a postcard for this
 * player.
 * @param {Storage|null} storage
 * @param {string} code
 * @param {string|null} myId
 */
export const keepPostcard = (storage, code, myId) => {
  if (!postcardOf(code, myId)) return false

  const codes = [...postcardCodesOf(storage).filter((kept) => kept !== code), code]

  return write(storage, POSTCARDS_KEY, JSON.stringify(codes.slice(-POSTCARDS_KEPT)))
}

/**
 * The postcards waiting to be collected: [{ code, friend }], one per friend id. The rules count
 * each friend once, then empty POSTCARDS_KEY.
 * @param {Storage|null} storage
 * @param {string|null} myId
 */
export const pendingPostcardsOf = (storage, myId) => {
  const postcards = postcardCodesOf(storage)
    .map((code) => ({ code, friend: postcardOf(code, myId) }))
    .filter((postcard) => postcard.friend !== null)

  return postcards.filter((postcard, index) => {
    return postcards.findIndex((each) => each.friend === postcard.friend) === index
  })
}

const HABITAT_NAMES = [DEMO_WALLET, POPULAR_WALLET]

const isHabitat = (scope) => HABITAT_NAMES.includes(scope) || isSolanaAddress(scope)

const visitsOf = (storage) => {
  try {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))

    return keys
      .filter((key) => key?.startsWith(VISITED_PREFIX))
      .map((key) => ({ scope: key.slice(VISITED_PREFIX.length), at: Number(storage.getItem(key)) }))
  } catch {
    return []
  }
}

const isPlayed = (storage) => ({ scope, at }) => {
  return Number.isFinite(at) && isHabitat(scope) && read(storage, gameKeyOf(scope)) !== null
}

const newestFirst = (a, b) => b.at - a.at

/**
 * The habitat this browser played last, as its page path, or the sample's: where a visiting pet
 * or a postcard goes.
 * @param {Storage|null} storage
 */
export const lastHabitatOf = (storage) => {
  const last = visitsOf(storage).filter(isPlayed(storage)).sort(newestFirst)[0]

  return `/w/${ last?.scope ?? DEMO_WALLET }`
}
