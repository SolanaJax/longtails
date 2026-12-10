import { usdText } from '@/app/components/sheet/actions'
import {
  formatChange,
  formatDuration,
  formatLocalDay,
  formatPrice,
  plural
} from '@/app/lib/format'
import {
  dueMealAt,
  isMealAmount,
  mealStatsOf,
  mealStreakOf,
  nextMealAt
} from '@/app/lib/pet/meals'
import { mealUsdText } from '@/app/lib/pet/mealLines'
import { feedUsdOf } from '@/app/lib/solana/amounts'

// The meal plan and meal log in words. Pure, so the sheet and the tests read the same lines.

const PERIOD_WORDS = {
  day: 'every day',
  week: 'every week'
}

export const planText = (plan) => `${ usdText(plan.amountUsd) } ${ PERIOD_WORDS[plan.every] }`

/**
 * A typed plan amount as a number, or null. It has to work as a feed and as a meal plan.
 * @param {string} typed
 */
export const planUsdOf = (typed) => {
  const usd = Number(feedUsdOf(typed) ?? NaN)

  return isMealAmount(usd) ? usd : null
}

const COMPACT = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1
})

const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

const SMALL = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })

/**
 * A rough token amount for people: "1,234", "2.3M", "0.0278".
 * @param {number} tokens
 */
export const tokensText = (tokens) => {
  if (tokens >= 1_000_000) return COMPACT.format(tokens)
  if (tokens >= 100) return WHOLE.format(tokens)

  return SMALL.format(tokens)
}

/**
 * Roughly how many tokens a feed buys at today's price. Null without a price.
 * @param {number} usd
 * @param {number|null} priceUsd
 */
export const aboutTokensOf = (usd, priceUsd) => {
  if (!(priceUsd > 0)) return null

  return tokensText(usd / priceUsd)
}

/**
 * "Fed $5. About 1,234 BONK at $0.0000213." The amounts are the quoted fill, so "about".
 * @param {{ usd: number|string, tokens: number|string, priceUsd: number, symbol: string }} fed
 */
export const fedLineOf = (fed) => `Fed ${ usdText(Number(fed.usd)) }. About ` +
  `${ tokensText(Number(fed.tokens)) } ${ fed.symbol } at ${ formatPrice(fed.priceUsd) }.`

const streakText = (streak) => (streak > 0 ? `Streak ${ streak }.` : 'No streak yet.')

const nextText = (record, now) => {
  if (dueMealAt(record, now) !== null) return 'Meal due now.'

  return `Next meal in ${ formatDuration(nextMealAt(record, now) - now) }.`
}

/**
 * "$5 every week. Next meal in 3 days. Streak 4." Null without a plan.
 * @param {import('@/app/lib/pet/contract').MealRecord|null} record
 * @param {number} now
 */
export const planLineOf = (record, now) => {
  if (!record?.plan) return null

  return `${ planText(record.plan) }. ${ nextText(record, now) } ` +
    streakText(mealStreakOf(record, now))
}

const changeText = (changePercent) => {
  if (changePercent === null) return ''

  return ` (${ formatChange(changePercent) })`
}

/**
 * "Fed $35 over 7 meals. Average price $0.000021. Worth $41.20 now (+18%)." Null before the
 * first meal. Prices are the quoted fill, so they are "about".
 */
export const statsLineOf = (record, priceUsd) => {
  const stats = mealStatsOf(record, priceUsd)
  if (stats.meals === 0) return null

  const fed = `Fed ${ mealUsdText(stats.fedUsd) } over ${ plural(stats.meals, 'meal') }.`
  const average = `Average price about ${ formatPrice(stats.averagePriceUsd) }.`

  const worth = stats.worthUsd === null
    ? ''
    : ` Worth ${ mealUsdText(stats.worthUsd) } now${ changeText(stats.changePercent) }.`

  return `${ fed } ${ average }${ worth }`
}

const ENTRY_WORDS = {
  fed: (entry, symbol) => `Fed ${ usdText(entry.amountUsd) }, about ` +
    `${ tokensText(entry.tokens) } ${ symbol } at ${ formatPrice(entry.priceUsd) }`,
  skipped: (entry) => (entry.sick ? 'Skipped, it was sick. Streak kept.' : 'Skipped.')
}

/**
 * The last few meals, newest first, as { key, day, text, skipped }.
 * @param {import('@/app/lib/pet/contract').MealRecord|null} record
 * @param {string} symbol
 * @param {number} count
 */
export const recentMealsOf = (record, symbol, count = 4) => {
  const log = record?.log ?? []

  return log.slice(-count).reverse().map((entry) => ({
    key: `${ entry.type }-${ entry.at }`,
    day: formatLocalDay(entry.at),
    text: ENTRY_WORDS[entry.type](entry, symbol),
    skipped: entry.type === 'skipped'
  }))
}
