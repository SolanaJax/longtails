import {
  addMeal,
  addPretendMeal,
  isMealDue,
  mealRecordOf,
  setMealPlan,
  skipMeal,
  stopMealPlan
} from '@/app/lib/pet/meals'

// A meal book holds the meal plan and log of every pet in one place (a wallet, or 'demo'),
// keyed by mint. Pure: storage lives in store.js, the meal rules in pet/meals.js.

export const MEALS_PREFIX = 'longtails:meals:'

export const mealsKeyOf = (scope) => `${ MEALS_PREFIX }${ scope }`

const isPlainObject = (value) => {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Anything broken in storage is cleaned record by record, never the whole book.
export const parseMealBook = (text) => {
  try {
    const saved = JSON.parse(text ?? '{}')
    if (!isPlainObject(saved)) return {}

    const entries = Object.entries(saved).map(([mint, record]) => [mint, mealRecordOf(record)])

    return Object.fromEntries(entries)
  } catch {
    return {}
  }
}

export const mealRecordIn = (book, mint) => book?.[mint] ?? null

const withRecord = (book, mint, change) => ({
  ...book,
  [mint]: change(mealRecordIn(book, mint))
})

// A finished feed. Only a confirmed buy is logged: an unsure one may not have landed.
// `pretend` marks a sample feed, where nothing was bought.
export const fedIn = (book, mint, fed) => {
  const { outcome, at, usd, tokens, signature = null, pretend = false } = fed
  if (outcome !== 'confirmed') return book

  // The feed flow reports amounts as decimal strings.
  return withRecord(book, mint, (record) => addMeal(record, {
    at,
    amountUsd: Number(usd),
    tokens: Number(tokens),
    signature,
    pretend
  }))
}

// A pretend meal: { at, priceUsd, amountUsd?, liquidityUsd? }, the plan's amount by default,
// after the pool fee and slip (pretendBuyOf). No money moves.
export const pretendFedIn = (book, mint, meal) => {
  return withRecord(book, mint, (record) => addPretendMeal(record, meal))
}

export const skippedIn = (book, mint, skip) => {
  return withRecord(book, mint, (record) => skipMeal(record, skip))
}

export const plannedIn = (book, mint, plan) => {
  return withRecord(book, mint, (record) => setMealPlan(record, plan))
}

export const stoppedIn = (book, mint) => withRecord(book, mint, stopMealPlan)

// Which need a feed answers: the planned meal when one is due, else a plain feed.
export const feedNeedOf = (record, at) => (isMealDue(record, at) ? 'meal' : 'feed')

// A pretend meal moves no money, so it never comes out of the bowl.
const isFedAfter = (since) => (entry) => {
  return entry.type === 'fed' && entry.pretend !== true && entry.at > since
}

/**
 * Real USDC fed since `since` across the whole book. The habitat's bowl balance only updates on
 * the next load, so this comes off it in the meantime. Pretend meals (the sample, a wallet only
 * looked at) never count, so they never run out of food. Sample mode passes -Infinity.
 */
export const spentSince = (book, since) => {
  const records = Object.values(book ?? {})
  const fed = records.flatMap((record) => record.log.filter(isFedAfter(since)))
  const cents = fed.reduce((total, entry) => total + Math.round(entry.amountUsd * 100), 0)

  return cents / 100
}

export const bowlLeftOf = ({ bowlUsd, book, since }) => {
  if (!Number.isFinite(bowlUsd)) return bowlUsd ?? null

  return Math.max(0, bowlUsd - spentSince(book, since))
}
