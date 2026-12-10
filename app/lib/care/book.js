import { DETAIL } from '@/app/lib/habitat/cards'
import { applyCare, needsOf, newCareRecord } from '@/app/lib/pet/care'
import { stageOf } from '@/app/lib/pet/engine/stage'
import { NEED, STAGE } from '@/app/lib/pet/engine/names'

// A care book holds the care record of every pet in one place (a wallet, or 'tokens' for pets
// opened alone), keyed by mint. Pure: storage lives in store.js.

export const KEY_PREFIX = 'longtails:care:'

export const keyOf = (scope) => `${ KEY_PREFIX }${ scope }`

const isCount = (value) => Number.isFinite(value) && value >= 0

const isDay = (value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value)

const isPlainObject = (value) => {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const isAnswered = (value) => isPlainObject(value) && Object.values(value).every(Number.isFinite)

export const isCareRecord = (record) => Boolean(record) &&
  isCount(record.bond) &&
  isCount(record.daysTogether) &&
  isDay(record.lastCheckInDay) &&
  Number.isFinite(record.firstSeenAt) &&
  isAnswered(record.answered)

// Records saved before days together counted a check-in streak instead. The streak's days were
// days together too, so it carries over.
const withDaysTogether = (record) => {
  if (!isPlainObject(record) || Object.hasOwn(record, 'daysTogether')) return record

  const { streak, ...rest } = record

  return { ...rest, daysTogether: streak }
}

const isCareEntry = ([, record]) => isCareRecord(record)

// Anything broken in storage is dropped record by record, never the whole book.
export const parseBook = (text) => {
  try {
    const saved = JSON.parse(text ?? '{}')
    if (!isPlainObject(saved)) return {}

    const entries = Object.entries(saved)
      .map(([mint, record]) => [mint, withDaysTogether(record)])
      .filter(isCareEntry)

    return Object.fromEntries(entries)
  } catch {
    return {}
  }
}

// Adds a fresh record for every mint not seen before. Returns the same book when nothing is new.
export const withNewPets = (book, mints, now) => {
  const missing = mints.filter((mint) => !book[mint])
  if (missing.length === 0) return book

  const added = Object.fromEntries(missing.map((mint) => [mint, newCareRecord(now)]))

  return { ...book, ...added }
}

export const answerNeed = (book, mint, kind, now) => ({
  ...book,
  [mint]: applyCare(book[mint] ?? null, kind, now)
})

// The pet as this device sees it. When the purchase date of a held token is unknown, the
// first time this device saw it proves the wallet held it at least that long. The engine's own
// stage rule turns that into an age, which can only make the pet older, never younger.
export const liveStateOf = (state, record, now) => {
  const knowsPurchase = Number.isFinite(state.holding?.acquiredAt)
  const isHeld = Boolean(state.holding)
  const keepsStage = !record ||
    now === null ||
    state.stage === STAGE.GHOST ||
    knowsPurchase ||
    !isHeld

  if (keepsStage) return state

  const stage = stageOf({ holding: state.holding, firstSeenAt: record.firstSeenAt, now })
  if (stage === state.stage) return state

  return { ...state, stage }
}

const NO_CARE = { needs: [], sulking: false, record: null }

// Needs that spend from the bowl. With less than a dollar in it the pet does not ask.
const SPENDING_NEEDS = [
  NEED.MEAL
]

export const MIN_BOWL_USD = 1

const isBowlTooLow = (bowlUsd) => Number.isFinite(bowlUsd) && bowlUsd < MIN_BOWL_USD

/**
 * What the pet asks for. `mealRecord` is its meal plan and log, `bowlUsd` the USDC left to
 * feed with (null when not known, which hides nothing). A pretend plan's meal never spends from
 * the bowl, so a low bowl never hides it. `sulking` is always false: a pet never turns its back
 * on you for being away.
 */
export const careOf = (state, record, now, mealRecord = null, bowlUsd = null) => {
  if (!record || now === null) return NO_CARE

  const isPretend = mealRecord?.plan?.pretend === true
  const isShort = isBowlTooLow(bowlUsd) && !isPretend
  const isAffordable = (need) => !(isShort && SPENDING_NEEDS.includes(need.kind))

  return {
    needs: needsOf(state, record, now, mealRecord).filter(isAffordable),
    sulking: false,
    record
  }
}

// Every card with its live state, care and meal record, in the same order.
export const livePetsOf = ({ cards, book, meals = null, bowlUsd = null, now }) => {
  return cards.map((card) => {
    const mint = card.state.address
    const record = book?.[mint] ?? null
    const mealRecord = meals?.[mint] ?? null
    const state = liveStateOf(card.state, record, now)
    const care = careOf(state, record, now, mealRecord, bowlUsd)

    return { card, state, care, meals: mealRecord }
  })
}

export const stateOf = (pet) => pet.state

// A card whose full check-up has not arrived yet.
export const isWaiting = (card) => card.detail !== DETAIL.full

export const isPetWaiting = (pet) => isWaiting(pet.card)

const isNotListed = (part) => part?.listed === false

// Coingecko answered and does not know this token (pool shares, brand-new tokens, or a wallet
// address pasted as a token). The flag may sit on the card, its state or its snapshot.
export const isUnlistedCard = (card) => [card, card?.state, card?.snapshot].some(isNotListed)

// Needs that mean something is wrong, as opposed to a friendly hello.
const CALLING_NEEDS = [
  NEED.CHECKUP,
  NEED.COMFORT,
  NEED.SKIP
]

const isCallingNeed = (need) => CALLING_NEEDS.includes(need.kind)

// A pet that needs you today: it is in trouble and nobody has answered it yet.
export const isCalling = (pet) => pet.care.needs.some(isCallingNeed)
