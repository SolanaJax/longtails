import { DAY } from '@/app/lib/format'
import { APPETITE, STAGE } from '@/app/lib/pet/engine/names'
import { mealLinesOf, mealLookBacksOf, shownWorthOf } from '@/app/lib/pet/mealLines'
import { fetchShareOf } from '@/app/lib/school/slippage'

// Meals: a plan to feed a pet a set amount every day or week, and a log of what it ate. Pure:
// time always comes in as `now` or `at`, and records are never changed in place. Records are
// plain JSON (see MealRecord in contract.js), kept on the device per wallet and token.
//
// Meal n is due at plan.startAt + n * the plan's period. A meal stays due until it is fed or
// skipped, or until the next one is due. Each meal is an act: when it is due the pet asks and
// the player feeds the usual or skips. Nothing is ever bought on its own: the meals missed on
// days away are not bought, and a missed meal breaks the streak.
//
// A pretend plan (the sample, or a wallet that is only viewed) logs pretend meals at the price
// of the moment: no money moves. A real plan's meals are real buys.

export const MEAL_EVERY = {
  day: DAY,
  week: 7 * DAY
}

// The bowl's buttons. Any other amount from MEAL_LIMITS.minUsd to maxUsd works too.
export const FEED_AMOUNTS_USD = [1, 5, 20]

export const MEAL_LIMITS = {
  minUsd: 1,
  maxUsd: 1000
}

// Older entries are folded into `earlier`, so the stats stay whole.
export const MAX_MEAL_LOG = 200

const NOTHING_EARLIER = { meals: 0, fedUsd: 0, tokens: 0 }

export const newMealRecord = () => ({ plan: null, log: [], earlier: NOTHING_EARLIER })

const roundCents = (usd) => Math.round(usd * 100) / 100

const isPositive = (value) => Number.isFinite(value) && value > 0

const isCount = (value) => Number.isFinite(value) && value >= 0

const isPlainObject = (value) => {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export const isMealAmount = (usd) => {
  if (!Number.isFinite(usd)) return false

  const cents = roundCents(usd)

  return cents >= MEAL_LIMITS.minUsd && cents <= MEAL_LIMITS.maxUsd
}

/**
 * A meal plan, or null when the amount, period or start is not valid.
 * @param {{ amountUsd: number, every: 'day'|'week', startAt: number }} plan
 * @returns {import('@/app/lib/pet/contract').MealPlan|null}
 */
export const mealPlanOf = (plan) => {
  if (!isPlainObject(plan)) return null

  const { amountUsd, every, startAt } = plan
  const valid = isMealAmount(amountUsd) && Object.hasOwn(MEAL_EVERY, every)

  if (!valid || !Number.isFinite(startAt)) return null

  return { amountUsd: roundCents(amountUsd), every, startAt, pretend: plan.pretend === true }
}

// The usual pool fee for a pretend buy, 0.3% of the dollars that go in.
export const PRETEND_FEE_RATE = 0.003

// What a pretend plan is, for the card that offers one.
export const PRETEND_PLAN_LINE = 'Pretend meals at the real price, plus the 0.3% pool fee a ' +
  'real buy pays. No money moves.'

// Said where a plan is set up for a sick pet. It names no health number and no problem, so it
// gives nothing away while the pet's check-up waits.
export const SICK_PLAN_LINE = 'It is sick right now, so a plan would keep buying a coin in ' +
  'trouble. While it stays sick, each meal asks to be skipped.'

/**
 * The one warning to show where a plan is set up for `pet`, or null: SICK_PLAN_LINE for a pet
 * too sick to eat (health under 50, draining pools or a few wallets dumping), the same rule
 * that makes a due meal ask to be skipped.
 * @param {Object|null} pet A PetState
 * @returns {string|null}
 */
export const planWarningOf = (pet) => {
  return pet?.appetite?.level === APPETITE.SICK
    ? SICK_PLAN_LINE
    : null
}

// A slip under this (in %) shows as "under 0.1%".
const SLIP_SHOWN_FROM = 0.05

const percentText = (percent) => `${ Number(percent.toFixed(percent < 10 ? 1 : 0)) }%`

const slipText = (slipPercent) => {
  if (slipPercent === null) return null

  return slipPercent < SLIP_SHOWN_FROM ? 'under 0.1%' : percentText(slipPercent)
}

const buyLineOf = ({ feeRate, slipPercent }) => {
  const fee = `after a ${ percentText(feeRate * 100) } fee`
  const slip = slipText(slipPercent)

  return slip === null ? `${ fee }, slippage not known` : `${ fee } and ${ slip } slippage`
}

/**
 * What a pretend buy of `usd` dollars gets, the way a real swap would: the pool fee comes off
 * the dollars, then the rest slips in the usual pool (half its money on each side), so a buy
 * of share s of the pools gets about 1 / (1 + 2s) of the coins the listed price says. Without
 * `liquidityUsd` only the fee comes off. Null without a price or an amount. The same shape as
 * a feed quote: `usd`, `outUiAmount` (coins, a string) and `pricePerTokenUsd` (the price paid,
 * fee and slip in), plus `coins`, `feeRate`, `slipPercent` (null when the pools are not known)
 * and `line`: "after a 0.3% fee and 0.1% slippage".
 * @param {{ usd: number, priceUsd: number, liquidityUsd?: number|null, feeRate?: number }} buy
 */
export const pretendBuyOf = (buy) => {
  const { usd, priceUsd, liquidityUsd = null, feeRate = PRETEND_FEE_RATE } = buy ?? {}
  if (!isPositive(usd) || !isPositive(priceUsd)) return null

  const swapped = usd * (1 - feeRate)
  const hasPools = isPositive(liquidityUsd)
  const got = hasPools ? fetchShareOf(swapped / liquidityUsd) : 1
  const coins = swapped / priceUsd * got
  const slipPercent = hasPools ? (1 - got) * 100 : null

  return {
    usd,
    outUiAmount: String(coins),
    pricePerTokenUsd: usd / coins,
    coins,
    feeRate,
    slipPercent,
    line: buyLineOf({ feeRate, slipPercent })
  }
}

const recordOrNew = (record) => record ?? newMealRecord()

// Sets a new plan, or keeps the record as it is when the plan is not valid. The log stays.
export const setMealPlan = (record, plan) => {
  const checked = mealPlanOf(plan)
  if (!checked) return recordOrNew(record)

  return { ...recordOrNew(record), plan: checked }
}

export const stopMealPlan = (record) => ({ ...recordOrNew(record), plan: null })

const periodOf = (plan) => MEAL_EVERY[plan.every]

// The latest meal at or before `now`, as its number, or -1 before the first.
const mealIndexAt = (plan, now) => {
  if (now < plan.startAt) return -1

  return Math.floor((now - plan.startAt) / periodOf(plan))
}

const mealTimeOf = (plan, index) => plan.startAt + index * periodOf(plan)

const answers = (at) => (entry) => entry.dueAt === at

const isAnswered = (record, at) => record.log.some(answers(at))

/**
 * When the meal that is due now was due, or null when no meal is due.
 * @param {import('@/app/lib/pet/contract').MealRecord|null} record
 * @param {number} now
 */
export const dueMealAt = (record, now) => {
  const plan = record?.plan
  if (!plan) return null

  const index = mealIndexAt(plan, now)
  if (index < 0) return null

  const at = mealTimeOf(plan, index)

  return isAnswered(record, at)
    ? null
    : at
}

export const isMealDue = (record, now) => dueMealAt(record, now) !== null

// The meal due now when there is one, else the next one. Null without a plan.
export const nextMealAt = (record, now) => {
  const plan = record?.plan
  if (!plan) return null

  const due = dueMealAt(record, now)
  if (due !== null) return due

  return mealTimeOf(plan, mealIndexAt(plan, now) + 1)
}

const isFed = (entry) => entry.type === 'fed'

const sumOf = (entries, key) => entries.reduce((total, entry) => total + entry[key], 0)

const foldInto = (earlier, dropped) => {
  const fed = dropped.filter(isFed)

  return {
    meals: earlier.meals + fed.length,
    fedUsd: roundCents(earlier.fedUsd + sumOf(fed, 'amountUsd')),
    tokens: earlier.tokens + sumOf(fed, 'tokens')
  }
}

const withEntry = (record, entry) => {
  const log = [...record.log, entry]
  const extra = log.length - MAX_MEAL_LOG
  if (extra <= 0) return { ...record, log }

  return {
    ...record,
    log: log.slice(extra),
    earlier: foldInto(record.earlier, log.slice(0, extra))
  }
}

/**
 * Logs a feed after the buy landed. It answers the planned meal when one is due, else it is
 * an extra. The price paid is worked out from what was spent and what came in. A feed with
 * no time, no money or no tokens is not logged. `pretend` marks a meal where no money moved.
 * @param {import('@/app/lib/pet/contract').MealRecord|null} record
 * @param {{ at: number, amountUsd: number, tokens: number, signature?: string|null,
 *   pretend?: boolean }} meal
 */
export const addMeal = (record, meal) => {
  const { at, amountUsd, tokens, signature = null, pretend = false } = meal ?? {}
  const current = recordOrNew(record)
  const valid = Number.isFinite(at) && isPositive(amountUsd) && isPositive(tokens)
  if (!valid) return current

  return withEntry(current, {
    type: 'fed',
    at,
    dueAt: dueMealAt(current, at),
    amountUsd,
    tokens,
    priceUsd: amountUsd / tokens,
    signature: typeof signature === 'string' ? signature : null,
    pretend: pretend === true
  })
}

/**
 * Logs a pretend meal: the plan's amount (or `amountUsd`) at `priceUsd`, the price the screen
 * shows now, so the plan's prices and the price now come from one place. It gets what
 * pretendBuyOf says, after the pool fee and the slip in `liquidityUsd` (the coin's pools, when
 * known), so the average price paid is what a real meal would have paid. No money moves.
 * Nothing is logged without a price, or without a plan and an amount.
 * @param {import('@/app/lib/pet/contract').MealRecord|null} record
 * @param {{ at: number, priceUsd: number, amountUsd?: number, liquidityUsd?: number|null }} meal
 */
export const addPretendMeal = (record, meal) => {
  const { at, priceUsd, liquidityUsd = null } = meal ?? {}
  const amountUsd = meal?.amountUsd ?? record?.plan?.amountUsd ?? null
  if (!isPositive(priceUsd) || !isMealAmount(amountUsd)) return recordOrNew(record)

  const { coins } = pretendBuyOf({ usd: amountUsd, priceUsd, liquidityUsd })

  return addMeal(record, { at, amountUsd, tokens: coins, pretend: true })
}

/**
 * Skips the meal that is due. `sick` says whether the pet was sick then: a sick skip keeps
 * the streak, any other skip breaks it. Nothing changes when no meal is due.
 */
export const skipMeal = (record, skip) => {
  const { at, sick = false } = skip ?? {}
  const current = recordOrNew(record)
  const dueAt = Number.isFinite(at) ? dueMealAt(current, at) : null
  if (dueAt === null) return current

  return withEntry(current, { type: 'skipped', at, dueAt, sick: sick === true })
}

const keepsStreak = (entry) => isFed(entry) || entry.sick === true

const isPlanned = (entry) => entry.dueAt !== null

/**
 * Planned meals in a row, back from the newest, that were fed or skipped while sick. A skip
 * while well breaks it, and so does a meal that went by with no answer (a day away). The meal
 * due now neither counts nor breaks it yet. A streak longer than the log counts back to the
 * log's oldest entry.
 */
export const mealStreakOf = (record, now) => {
  const plan = record?.plan
  if (!plan) return 0

  const last = mealIndexAt(plan, now)
  if (last < 0) return 0

  const byDue = new Map(record.log.filter(isPlanned).map((entry) => [entry.dueAt, entry]))
  const isDueNow = !byDue.has(mealTimeOf(plan, last))

  const keepsAt = (index) => {
    const entry = byDue.get(mealTimeOf(plan, index))

    return entry !== undefined && keepsStreak(entry)
  }

  let streak = 0

  for (let index = isDueNow ? last - 1 : last; index >= 0 && keepsAt(index); index -= 1) {
    streak += 1
  }

  return streak
}

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10)

const buyOf = (entry) => ({ day: dayOf(entry.at), price: entry.priceUsd, coins: entry.tokens })

/**
 * What a pet's meals bought, for the plan view: `buys` [{ day, price, coins }] oldest first (the
 * meals still in the log), `spent` and `coins` over every meal, `average` (spent / coins, the
 * price paid per coin), `plainAverage` (the plain average of the prices bought at), `priceNow`
 * and `worthNow` (coins * priceNow), or nulls before the first meal or without a price.
 */
export const mealBuysOf = (record, priceUsd) => {
  const stats = mealStatsOf(record, priceUsd)
  const buys = (record?.log ?? []).filter(isFed).map(buyOf)
  const prices = buys.map((buy) => buy.price)

  return {
    buys,
    spent: stats.fedUsd,
    coins: stats.tokens,
    average: stats.averagePriceUsd,
    plainAverage: prices.length > 0 ? prices.reduce((sum, price) => sum + price) / prices.length : null,
    priceNow: isPositive(priceUsd) ? priceUsd : null,
    worthNow: stats.worthUsd,
    changePercent: stats.changePercent
  }
}

const isGhostPet = (pet) => pet?.stage === STAGE.GHOST

// Only a pet whose appetite says 'none' (SOL, USDC, a stablecoin, an egg, no price) can't eat.
// A pet with no appetite worked out yet is not paused.
const cantEat = (pet) => pet?.appetite?.level === APPETITE.NONE

// "Paused: SOL is never bought here." The appetite's own reason says why there is no meal.
const pausedReasonOf = (pet) => {
  if (isGhostPet(pet) || !cantEat(pet)) return null

  return `Paused: ${ pet.appetite.reason }`
}

// Whether a pet's plan is paused: a ghost, or a pet that can't eat. No meal is due then.
export const isPlanPausedFor = (pet) => isGhostPet(pet) || pausedReasonOf(pet) !== null

/**
 * A pet's meal plan for the screens, or null when it has none: the plan (`pretend` when no
 * money moves), whether a meal is due now, when the next one is, the streak, what the meals
 * bought (mealBuysOf), `lines` that are true whatever the market did, and `lookBacks`, from 7
 * meals on the price range over every meal so far: [{ meals, line }].
 * With `pet` (its PetState) a ghost's plan is `paused`: no meal is due, there is no next one,
 * no price or worth (its coins can't be sold), and `pausedLine` says why, also last in `lines`.
 * A pet that can't eat (appetite 'none', for example SOL) is paused the same way, but keeps its
 * price and worth, and `pausedLine` is its appetite reason: "Paused: SOL is never bought here."
 * @param {Object|null} record
 * @param {number|null} priceUsd
 * @param {number} now
 * @param {Object|null} [pet]
 * @returns {Object|null}
 */
export const mealPlanViewOf = (record, priceUsd, now, pet = null) => {
  const plan = record?.plan ?? null
  if (!plan) return null

  const ghost = isGhostPet(pet)
  const pausedReason = pausedReasonOf(pet)
  const paused = isPlanPausedFor(pet)
  const price = ghost ? null : priceUsd
  const { meals, averagePriceUsd } = mealStatsOf(record, price)
  const bought = mealBuysOf(record, price)
  const fed = (record.log ?? []).filter(isFed)
  const sameAmounts = fed.every((entry) => entry.amountUsd === fed[0].amountUsd)
  const pretend = plan.pretend === true

  const lines = mealLinesOf({
    ...bought,
    meals,
    pretend,
    sameAmounts,
    feeRate: PRETEND_FEE_RATE,
    paused,
    pausedReason,
    symbol: pet?.symbol ?? null
  })

  return {
    amountUsd: plan.amountUsd,
    every: plan.every,
    pretend,
    paused,
    pausedLine: paused ? lines.at(-1) : null,
    due: !paused && isMealDue(record, now),
    nextAt: paused ? null : nextMealAt(record, now),
    streak: mealStreakOf(record, now),
    meals,
    averagePriceUsd,
    priceUsd: bought.priceNow,
    ...bought,
    lines,
    lookBacks: mealLookBacksOf({ entries: fed, meals })
  }
}

// When the pet last ate, or null.
export const lastFedAt = (record) => record?.log.findLast(isFed)?.at ?? null

/**
 * What the meals add up to, priced at `priceUsd` (the coin's price now, or null). `worthUsd` is
 * the coins times the price as both print (shownWorthOf), so it matches its parts on screen.
 * @returns {{ meals: number, fedUsd: number, tokens: number, averagePriceUsd: number|null,
 *   worthUsd: number|null, changePercent: number|null }}
 */
export const mealStatsOf = (record, priceUsd) => {
  const { meals, fedUsd, tokens } = foldInto(recordOrNew(record).earlier, record?.log ?? [])
  const averagePriceUsd = tokens > 0 ? fedUsd / tokens : null
  const priced = Number.isFinite(priceUsd) && meals > 0
  const worthUsd = priced ? shownWorthOf(tokens, priceUsd) : null

  const changePercent = worthUsd !== null && fedUsd > 0
    ? (worthUsd - fedUsd) / fedUsd * 100
    : null

  return { meals, fedUsd, tokens, averagePriceUsd, worthUsd, changePercent }
}

const isDueAt = (value) => value === null || Number.isFinite(value)

const isFlagOrNone = (value) => value === undefined || typeof value === 'boolean'

const isFedEntry = (entry) => {
  const amounts = isPositive(entry.amountUsd) && isPositive(entry.tokens)

  return entry.type === 'fed' && amounts && Number.isFinite(entry.priceUsd) &&
    isFlagOrNone(entry.pretend)
}

const isSkippedEntry = (entry) => entry.type === 'skipped' && typeof entry.sick === 'boolean'

const isMealEntry = (entry) => {
  if (!isPlainObject(entry)) return false

  const timed = Number.isFinite(entry.at) && isDueAt(entry.dueAt)

  return timed && (isFedEntry(entry) || isSkippedEntry(entry))
}

const earlierOf = (earlier) => {
  if (!isPlainObject(earlier)) return NOTHING_EARLIER

  const { meals, fedUsd, tokens } = earlier
  const valid = [meals, fedUsd, tokens].every(isCount)

  return valid
    ? { meals, fedUsd, tokens }
    : NOTHING_EARLIER
}

/**
 * A meal record read back from storage. Anything broken is dropped piece by piece: a bad plan
 * becomes no plan, bad entries leave the log, and the log keeps its last MAX_MEAL_LOG.
 * @returns {import('@/app/lib/pet/contract').MealRecord}
 */
export const mealRecordOf = (saved) => {
  if (!isPlainObject(saved)) return newMealRecord()

  const log = Array.isArray(saved.log) ? saved.log.filter(isMealEntry) : []
  const extra = Math.max(0, log.length - MAX_MEAL_LOG)

  return {
    plan: mealPlanOf(saved.plan),
    log: log.slice(extra),
    earlier: foldInto(earlierOf(saved.earlier), log.slice(0, extra))
  }
}
