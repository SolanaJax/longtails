import { appetiteLevelOf, isGhost } from '@/app/lib/attention'
import { MIN_BOWL_USD } from '@/app/lib/care/book'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { DAY, formatUsd } from '@/app/lib/format'
import { isCantSell } from '@/app/lib/habitat/copycats'
import { utcDayOf } from '@/app/lib/pet/care'
import { MEAL_LIMITS } from '@/app/lib/pet/meals'

// The basket: some of the player's own pets, fed one amount on one schedule. One record per
// habitat: { mints, amountUsd, every, startAt, lastFedAt }. Nothing here buys anything: a meal is
// only due, and the screen feeds each pet the way a single feed does, one tap and, with a wallet,
// one signed buy per pet. Pure.

export const BASKET_CAP = 8

const DEFAULT_PICK = 5

export const BASKET_AMOUNTS = [5, 10, 20]

export const BASKET_SCHEDULES = ['day', 'week']

const SCHEDULE_DAYS = { day: 1, week: 7 }

const isUsdc = (state) => state.address === USDC

const eats = (state) => appetiteLevelOf(state) !== 'none'

const isSick = (state) => appetiteLevelOf(state) === 'sick'

const isWell = (state) => !isSick(state)

/**
 * A pet that may be in the basket: one that eats. No ghost, no coin in the pen, no coin with no
 * appetite (SOL, a stablecoin, an egg), and never the USDC the meals are paid with.
 * @param {Object} state A pet state
 */
export const canBasket = (state) => {
  if (!state || isGhost(state) || isUsdc(state) || state.isStablecoin === true) return false

  return eats(state) && !isCantSell(state)
}

const valueOf = (state) => state.holding?.valueUsd ?? 0

const byValue = (a, b) => valueOf(b) - valueOf(a)

/**
 * The pets that may be in the basket, most valuable first.
 * @param {Object[]} states The habitat's pets
 */
export const basketPetsOf = (states) => (states ?? []).filter(canBasket).sort(byValue)

/**
 * The first pick: the most valuable pets that can eat today, up to 5. A sick pet can still be
 * picked by hand: its meals are skipped while it is sick.
 * @param {Object[]} states
 * @returns {string[]} mints
 */
export const defaultPickOf = (states) => {
  const well = basketPetsOf(states).filter(isWell)

  return well.slice(0, DEFAULT_PICK).map((state) => state.address)
}

/**
 * A tap on a pet: in or out, never past the cap.
 * @param {string[]} mints
 * @param {string} mint
 */
export const toggledPick = (mints, mint) => {
  if (mints.includes(mint)) return mints.filter((other) => other !== mint)

  return mints.length < BASKET_CAP ? [...mints, mint] : mints
}

/**
 * Each pet's share of one meal, in whole cents, so the shares never add up to more than the
 * amount: $10 across 3 pets is $3.33 each.
 * @param {number} amountUsd
 * @param {number} count
 */
export const shareOf = (amountUsd, count) => {
  if (!(amountUsd > 0) || !(count > 0)) return 0

  return Math.floor((amountUsd * 100) / count) / 100
}

// A meal smaller than this is not logged (MEAL_LIMITS), so no pet's share may be smaller.
const MIN_SHARE_USD = MEAL_LIMITS.minUsd

const fitsShare = (amountUsd, count) => shareOf(amountUsd, count) >= MIN_SHARE_USD

/**
 * Whether an amount can be split over `count` pets: every share at least $1.
 * @param {number} amountUsd
 * @param {number} count
 */
export const canSplit = (amountUsd, count) => count > 0 && fitsShare(amountUsd, count)

/**
 * The amount to use for `count` pets: the one wanted, or the next bigger one that splits.
 * $5 across 8 pets would be 62 cents each, so it becomes $10.
 * @param {number} wantedUsd
 * @param {number} count
 */
export const amountFor = (wantedUsd, count) => {
  const fits = (usd) => usd >= wantedUsd && fitsShare(usd, Math.max(count, 1))

  return BASKET_AMOUNTS.find(fits) ?? BASKET_AMOUNTS.at(-1)
}

/**
 * A new basket.
 * @param {{ mints: string[], amountUsd: number, every: 'day'|'week', at: number }} pick
 */
export const startedBasketOf = ({ mints, amountUsd, every, at }) => ({
  mints: mints.slice(0, BASKET_CAP),
  amountUsd,
  every: BASKET_SCHEDULES.includes(every) ? every : 'day',
  startAt: at,
  lastFedAt: null
})

/**
 * The basket after a meal, fed at `at`.
 * @param {Object} basket
 * @param {number} at
 */
export const fedBasketOf = (basket, at) => ({ ...basket, lastFedAt: at })

const dayStartOf = (ms) => Date.parse(`${ utcDayOf(ms) }T00:00:00Z`)

/**
 * When the next meal is due: right away for a basket never fed (from the start of the UTC day it
 * was started, so a clock a minute behind still finds it due), else the start of the UTC day one
 * day (or one week) after the last meal.
 * @param {Object|null} basket
 * @returns {number|null}
 */
export const nextMealAtOf = (basket) => {
  if (!basket) return null
  if (!Number.isFinite(basket.lastFedAt)) return dayStartOf(basket.startAt ?? 0)

  return dayStartOf(basket.lastFedAt) + SCHEDULE_DAYS[basket.every] * DAY
}

/**
 * Whether a basket meal is due at `now`.
 * @param {Object|null} basket
 * @param {number|null} now
 */
export const isBasketDue = (basket, now) => {
  const at = nextMealAtOf(basket)
  if (at === null || !Number.isFinite(now)) return false

  return now >= at
}

const whenOf = (days) => (days === 1 ? 'tomorrow' : `in ${ days } days`)

/**
 * The quiet state of a basket that is not due: { label, line } for its main button and the line
 * under it. "Fed today" and "Next meal tomorrow.", or "Next meal in 4 days" with no line. Null
 * when a meal is due or there is no clock.
 * @param {Object|null} basket
 * @param {number|null} now
 */
export const basketWaitOf = (basket, now) => {
  if (!basket || !Number.isFinite(now) || isBasketDue(basket, now)) return null

  const days = Math.max(1, Math.round((nextMealAtOf(basket) - dayStartOf(now)) / DAY))
  const next = `Next meal ${ whenOf(days) }`
  const fed = basket.lastFedAt
  const fedToday = Number.isFinite(fed) && utcDayOf(fed) === utcDayOf(now)

  return fedToday
    ? { label: 'Fed today', line: `${ next }.` }
    : { label: next, line: null }
}

// The feed panel's own words for a sick pet (feedCautionOf).
const sickLineOf = (reason) => (reason ? `Too sick to eat. ${ reason }` : 'Too sick to eat today.')

const tooShortLine = (bowlUsd) => {
  if (bowlUsd <= 0) return 'The bowl is empty.'

  return `Only ${ formatUsd(bowlUsd) } left in the bowl.`
}

// Why a pet gets no meal this time, first match wins. Its own words where it has some.
const SKIP_ROWS = [
  { isMatch: ({ state }) => !state, why: () => 'Not in the habitat now.' },
  { isMatch: ({ state }) => isGhost(state), why: () => 'It is a ghost now.' },
  {
    isMatch: ({ state }) => !eats(state),
    why: ({ state }) => state.appetite?.reason || 'It isn\'t eating.'
  },
  {
    isMatch: ({ state }) => isSick(state),
    why: ({ state }) => sickLineOf(state.appetite?.reason)
  },
  {
    isMatch: ({ usd, left }) => Number.isFinite(left) && (usd > left || left < MIN_BOWL_USD),
    why: ({ left }) => tooShortLine(left)
  }
]

const skipOf = (facts) => SKIP_ROWS.find((row) => row.isMatch(facts))?.why(facts) ?? null

/**
 * What one basket meal does to each pet: [{ mint, symbol, usd, skip }], in the basket's order.
 * `skip` is why that pet gets nothing this time, else null. Each pet gets the same share of the
 * amount. With a real bowl (`bowlUsd`, null for pretend meals) a pet is skipped once what is
 * left would not pay for its share.
 * @param {{ basket: Object, states: Object[], bowlUsd?: number|null }} input
 */
export const basketMealOf = ({ basket, states, bowlUsd = null }) => {
  const byMint = new Map((states ?? []).map((state) => [state.address, state]))
  const usd = shareOf(basket.amountUsd, basket.mints.length)
  let left = Number.isFinite(bowlUsd) ? bowlUsd : null

  return basket.mints.map((mint) => {
    const state = byMint.get(mint) ?? null
    const skip = skipOf({ state, usd, left })
    if (!skip && left !== null) left = Math.round((left - usd) * 100) / 100

    return { mint, symbol: state?.symbol ?? 'A pet', usd, skip }
  })
}

/**
 * The basket for the Next button: { due, usd, count }, or null with no basket. `count` the pets
 * in it that are on screen.
 * @param {{ basket: Object|null, states: Object[], now: number|null }} input
 */
export const basketViewOf = ({ basket, states, now }) => {
  if (!basket || basket.mints.length === 0) return null

  const here = new Set((states ?? []).map((state) => state.address))
  const count = basket.mints.filter((mint) => here.has(mint)).length

  return { due: count > 0 && isBasketDue(basket, now), usd: basket.amountUsd, count }
}

const isMint = (value) => typeof value === 'string' && value.length > 0

/**
 * A saved basket read back, or null when there is none or it does not read.
 * @param {string|null} text
 */
export const parseBasket = (text) => {
  try {
    const saved = JSON.parse(text)
    const mints = Array.isArray(saved?.mints) ? saved.mints.filter(isMint) : []
    if (mints.length === 0 || !(saved.amountUsd > 0)) return null

    return {
      mints: mints.slice(0, BASKET_CAP),
      amountUsd: saved.amountUsd,
      every: BASKET_SCHEDULES.includes(saved.every) ? saved.every : 'day',
      startAt: Number.isFinite(saved.startAt) ? saved.startAt : 0,
      lastFedAt: Number.isFinite(saved.lastFedAt) ? saved.lastFedAt : null
    }
  } catch {
    return null
  }
}

export const BASKET_PREFIX = 'longtails:basket:'

export const basketKeyOf = (scope) => `${ BASKET_PREFIX }${ scope }`
