import { DAY } from '@/app/lib/format'
import { utcDayOf } from '@/app/lib/pet/care'
import {
  UNDER_AVERAGE,
  milestoneLine,
  plainLine,
  skippedLine,
  spentLine
} from '@/app/lib/practice/words'
import { isPlanAskOpen } from '@/app/lib/school/rules'

// The practice plan: after the Plans lesson, one plan per wallet on one pet, buying 1 pretend
// dollar of it a UTC day at that day's price. No money moves and it pays no treats. Pure, like
// school/rules.js: each action takes a world { game, care, pets, now } and returns
// { game, care, change }. The plan is the game book's `practice`:
// { mint, startedDay, buys: [{ day, price, coins }], skipped: [day] }.

export const PRACTICE_DOLLARS = 1

// The plan days that get a look back.
export const PRACTICE_MILESTONES = [7, 30]

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const isPrice = (value) => Number.isFinite(value) && value > 0

const buyOf = (day, price) => ({ day, price, coins: PRACTICE_DOLLARS / price })

const dayAfter = (day) => utcDayOf(Date.parse(`${ day }T00:00:00Z`) + DAY)

// The days after `from` and before `to`, oldest first.
const daysBetween = (from, to) => {
  const days = []

  for (let day = dayAfter(from); day < to; day = dayAfter(day)) days.push(day)

  return days
}

// Buys and skips are one per day from the start, so the last is the latest of them.
const lastDayOf = (practice) => {
  const days = [...practice.buys.map((buy) => buy.day), ...practice.skipped]

  return days.reduce((last, day) => (day > last ? day : last), practice.startedDay)
}

const planDaysOf = (practice) => practice.buys.length + practice.skipped.length

const isPoint = (point) => Number.isFinite(point?.t) && isPrice(point?.close)

// A day's close: the last price inside that UTC day.
const dayClosesOf = (closes) => {
  const points = (Array.isArray(closes) ? closes : []).filter(isPoint)
  const byTime = [...points].sort((a, b) => a.t - b.t)

  return new Map(byTime.map((point) => [utcDayOf(point.t), point.close]))
}

/**
 * Starts the plan on a pet, with today's buy at `price`. Opens with the Plans lesson. One plan
 * at a time: stop it to start another.
 */
export const startPracticeIn = (world, mint, price) => {
  const { game } = world
  if (!isPlanAskOpen(game.school)) return refused(world, 'locked')
  if (game.practice !== null) return refused(world, 'running')
  if (!world.pets.has(mint)) return refused(world, 'unknown')
  if (!isPrice(price)) return refused(world, 'noPrice')

  const day = utcDayOf(world.now)
  const buy = buyOf(day, price)
  const practice = { mint, startedDay: day, buys: [buy], skipped: [] }

  return {
    game: { ...game, practice },
    care: world.care,
    change: { ok: true, bought: [buy], skipped: [], milestone: null }
  }
}

const milestoneCrossed = (before, after) => {
  const isCrossed = (days) => before < days && after >= days
  const crossed = PRACTICE_MILESTONES.filter(isCrossed)

  return crossed.at(-1) ?? null
}

/**
 * Catches the plan up. Each day since the last buy buys at that day's close from `closes`
 * ([{ t, close }], any order), or is skipped when there is none. Today buys at `priceNow` on
 * the first sync of the day. With no `priceNow` today waits for a later sync. `change.milestone`
 * is the plan day count just reached (7 or 30), or null.
 */
export const syncPracticeIn = (world, closes, priceNow) => {
  const { game } = world
  const { practice } = game
  if (practice === null) return refused(world, 'none')

  const today = utcDayOf(world.now)
  const last = lastDayOf(practice)
  const closeOn = dayClosesOf(closes)
  const missed = daysBetween(last, today)
  const hasClose = (day) => closeOn.has(day)
  const pastBuys = missed.filter(hasClose).map((day) => buyOf(day, closeOn.get(day)))
  const skipped = missed.filter((day) => !hasClose(day))
  const buysToday = last < today && isPrice(priceNow) ? [buyOf(today, priceNow)] : []
  const bought = [...pastBuys, ...buysToday]

  if (bought.length === 0 && skipped.length === 0) {
    return { game, care: world.care, change: { ok: true, bought, skipped, milestone: null } }
  }

  const synced = {
    ...practice,
    buys: [...practice.buys, ...bought],
    skipped: [...practice.skipped, ...skipped]
  }

  const milestone = milestoneCrossed(planDaysOf(practice), planDaysOf(synced))

  return {
    game: { ...game, practice: synced },
    care: world.care,
    change: { ok: true, bought, skipped, milestone }
  }
}

export const stopPracticeIn = (world) => {
  if (world.game.practice === null) return refused(world, 'none')

  return { game: { ...world.game, practice: null }, care: world.care, change: { ok: true } }
}

const sumOf = (values) => values.reduce((sum, value) => sum + value, 0)

const isOnePrice = (prices) => prices.every((price) => price === prices[0])

// The look back of the furthest milestone reached, over its first days only.
const milestoneOf = (practice) => {
  const days = PRACTICE_MILESTONES.findLast((count) => planDaysOf(practice) >= count)
  if (!days) return null

  const end = utcDayOf(Date.parse(`${ practice.startedDay }T00:00:00Z`) + days * DAY)
  const buys = practice.buys.filter((buy) => buy.day < end)
  const prices = buys.map((buy) => buy.price)

  const numbers = {
    days,
    spent: buys.length * PRACTICE_DOLLARS,
    coins: sumOf(buys.map((buy) => buy.coins)),
    low: Math.min(...prices),
    high: Math.max(...prices)
  }

  return { days, line: milestoneLine(numbers) }
}

const linesOf = (view) => {
  const { buys, skipped, average, priceNow } = view
  const prices = buys.map((buy) => buy.price)
  const showsPlain = prices.length > 1 && !isOnePrice(prices)
  const isUnder = priceNow !== null && priceNow < average

  return [
    spentLine(view),
    showsPlain ? plainLine({ prices: prices.length, plainAverage: view.plainAverage }) : null,
    isUnder ? UNDER_AVERAGE : null,
    skipped.length > 0 ? skippedLine(skipped.length) : null
  ].filter(Boolean)
}

/**
 * The plan as the screens show it, or null with no plan: { mint, startedDay, days, spent,
 * coins, average, plainAverage, priceNow, worthNow, buys, skipped, lines, milestone }.
 * `average` is spent / coins, never above `plainAverage`, the plain average of the prices.
 * `milestone` is { days, line } once 7 plan days are done, the 30 day one from day 30.
 * @param {Object|null} practice The game book's `practice`
 * @param {number|null} priceNow The pet's price now
 */
export const practiceViewOf = (practice, priceNow) => {
  if (!practice) return null

  const { buys, skipped } = practice
  const spent = buys.length * PRACTICE_DOLLARS
  const coins = sumOf(buys.map((buy) => buy.coins))
  const plainAverage = sumOf(buys.map((buy) => buy.price)) / buys.length
  const now = isPrice(priceNow) ? priceNow : null

  // With every price the same, rounding can put spent / coins a hair over the plain average.
  const average = Math.min(spent / coins, plainAverage)

  const view = {
    mint: practice.mint,
    startedDay: practice.startedDay,
    days: planDaysOf(practice),
    spent,
    coins,
    average,
    plainAverage,
    priceNow: now,
    worthNow: now === null ? null : coins * now,
    buys,
    skipped
  }

  return { ...view, lines: linesOf(view), milestone: milestoneOf(practice) }
}
