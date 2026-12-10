import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MealPlanCard } from '@/app/components/sheet/MealCards'
import { addMeal, newMealRecord, setMealPlan } from '@/app/lib/pet/meals'

const NOW = Date.UTC(2026, 11, 8, 12)
const PLAN = { amountUsd: 5, every: 'day', startAt: NOW - 60_000, pretend: true }

const DAY_MS = 24 * 60 * 60 * 1000

// Started a day earlier, with that day's meal fed: a streak of 1, and today's meal due.
const STREAK_PLAN = { ...PLAN, startAt: NOW - DAY_MS - 60_000 }
const fedOnce = addMeal(setMealPlan(newMealRecord(), STREAK_PLAN), {
  at: STREAK_PLAN.startAt + 1000,
  amountUsd: 5,
  tokens: 10
})

const sickCardOf = (reason, record = setMealPlan(newMealRecord(), PLAN)) => {
  return renderToStaticMarkup(createElement(MealPlanCard, {
    record,
    view: null,
    now: NOW,
    sick: true,
    reason,
    pretend: true,
    ask: null,
    canSet: true,
    state: null,
    onStart: () => {},
    onSave: () => {},
    onStop: () => {},
    onFeed: () => {},
    onSkip: () => {}
  }))
}

const sickLineOf = (html) => html.match(/Meal due, but it&#x27;s sick\.[^<]*/)?.[0] ?? null

describe('the sick meal line', () => {
  it('gives the reason when it may show', () => {
    expect(sickLineOf(sickCardOf('Its pools are draining.'))).toBe(
      'Meal due, but it&#x27;s sick. Its pools are draining.'
    )
  })

  it('points to the check-up while the reason is held back, never a gap', () => {
    expect(sickLineOf(sickCardOf(null))).toBe(
      'Meal due, but it&#x27;s sick. Its check-up shows why.'
    )
  })

  it('says skipping keeps the streak only when there is one', () => {
    expect(sickLineOf(sickCardOf('Its pools are draining.', fedOnce))).toBe(
      'Meal due, but it&#x27;s sick. Its pools are draining. Skipping now keeps the streak.'
    )
  })
})
