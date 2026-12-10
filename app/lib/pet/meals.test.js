import { describe, expect, it } from 'vitest'
import { DAY, HOUR, formatCents, formatPrice, formatPriceFull } from '@/app/lib/format'
import {
  FEED_AMOUNTS_USD,
  MAX_MEAL_LOG,
  MEAL_EVERY,
  MEAL_LIMITS,
  addMeal,
  addPretendMeal,
  dueMealAt,
  isMealAmount,
  isMealDue,
  lastFedAt,
  mealPlanOf,
  mealPlanViewOf,
  mealRecordOf,
  mealStatsOf,
  mealStreakOf,
  newMealRecord,
  nextMealAt,
  planWarningOf,
  pretendBuyOf,
  SICK_PLAN_LINE,
  setMealPlan,
  skipMeal,
  stopMealPlan
} from '@/app/lib/pet/meals'
import { mealUsdText } from '@/app/lib/pet/mealLines'
import { rngOf } from '@/app/lib/seeded'

const START = Date.UTC(2026, 11, 1, 9)
const WEEK = MEAL_EVERY.week

const weekly = (amountUsd = 5) => {
  return setMealPlan(newMealRecord(), { amountUsd, every: 'week', startAt: START })
}

const daily = () => setMealPlan(newMealRecord(), { amountUsd: 5, every: 'day', startAt: START })

const feed = (record, at, amountUsd = 5, tokens = 100) => {
  return addMeal(record, { at, amountUsd, tokens, signature: 'sig' })
}

// Feeds or skips each planned meal in turn: 'fed', 'sick' (skipped while sick), 'skip'
// (skipped while well) or 'miss' (nothing), an hour after it was due.
const playMeals = (record, steps) => steps.reduce((current, step, index) => {
  const at = START + index * WEEK + HOUR
  const actions = {
    fed: () => feed(current, at),
    sick: () => skipMeal(current, { at, sick: true }),
    skip: () => skipMeal(current, { at, sick: false }),
    miss: () => current
  }

  return actions[step]()
}, record)

describe('the meal plan', () => {
  it('keeps the amount in cents, the period and the start', () => {
    expect(mealPlanOf({ amountUsd: 5.004, every: 'week', startAt: START })).toEqual({
      amountUsd: 5,
      every: 'week',
      startAt: START,
      pretend: false
    })
  })

  it('marks a pretend plan', () => {
    const plan = mealPlanOf({ amountUsd: 1, every: 'day', startAt: START, pretend: true })

    expect(plan.pretend).toBe(true)
  })

  it.each([
    [{ amountUsd: 0.99, every: 'week', startAt: START }],
    [{ amountUsd: 1000.01, every: 'week', startAt: START }],
    [{ amountUsd: Number.NaN, every: 'week', startAt: START }],
    [{ amountUsd: '5', every: 'week', startAt: START }],
    [{ amountUsd: 5, every: 'month', startAt: START }],
    [{ amountUsd: 5, every: 'toString', startAt: START }],
    [{ amountUsd: 5, every: 'week', startAt: null }],
    [null],
    [undefined]
  ])('refuses %j', (plan) => {
    expect(mealPlanOf(plan)).toBeNull()
    expect(setMealPlan(newMealRecord(), plan)).toEqual(newMealRecord())
  })

  it.each([
    [MEAL_LIMITS.minUsd, true],
    [MEAL_LIMITS.maxUsd, true],
    [0.995, true],
    [0.994, false],
    [1000.004, true],
    [1000.005, false]
  ])('an amount of %s is %s', (usd, valid) => {
    expect(isMealAmount(usd)).toBe(valid)
  })

  it('offers $1, $5 and $20 in the bowl', () => {
    expect(FEED_AMOUNTS_USD).toEqual([1, 5, 20])
    expect(FEED_AMOUNTS_USD.every(isMealAmount)).toBe(true)
  })

  it('keeps the log when the plan changes or stops', () => {
    const record = feed(weekly(), START)
    const changed = setMealPlan(record, { amountUsd: 20, every: 'day', startAt: START })

    expect(changed.log).toEqual(record.log)
    expect(changed.plan.amountUsd).toBe(20)
    expect(stopMealPlan(changed)).toEqual({ ...changed, plan: null })
  })
})

describe('when a meal is due', () => {
  it('is due from its time until it is answered or the next one is due', () => {
    const record = weekly()

    expect(dueMealAt(record, START - 1)).toBeNull()
    expect(dueMealAt(record, START)).toBe(START)
    expect(dueMealAt(record, START + WEEK - 1)).toBe(START)
    expect(dueMealAt(record, START + WEEK)).toBe(START + WEEK)
  })

  it('is not due once fed or skipped', () => {
    expect(isMealDue(feed(weekly(), START + HOUR), START + 2 * HOUR)).toBe(false)
    expect(isMealDue(skipMeal(weekly(), { at: START + HOUR }), START + 2 * HOUR)).toBe(false)
  })

  it('is never due without a plan', () => {
    expect(isMealDue(null, START)).toBe(false)
    expect(isMealDue(newMealRecord(), START)).toBe(false)
    expect(nextMealAt(newMealRecord(), START)).toBeNull()
  })

  it('works every day too', () => {
    const record = feed(daily(), START + HOUR)

    expect(isMealDue(record, START + DAY - 1)).toBe(false)
    expect(dueMealAt(record, START + DAY)).toBe(START + DAY)
  })

  it('gives the next meal time', () => {
    const record = weekly()

    expect(nextMealAt(record, START - DAY)).toBe(START)
    expect(nextMealAt(record, START + HOUR)).toBe(START)
    expect(nextMealAt(feed(record, START + HOUR), START + 2 * HOUR)).toBe(START + WEEK)
  })
})

describe('the meal log', () => {
  it('logs a feed with the price paid, and ties it to the meal that was due', () => {
    const record = addMeal(weekly(), {
      at: START + HOUR,
      amountUsd: 5,
      tokens: 250,
      signature: 'abc'
    })

    expect(record.log).toEqual([{
      type: 'fed',
      at: START + HOUR,
      dueAt: START,
      amountUsd: 5,
      tokens: 250,
      priceUsd: 0.02,
      signature: 'abc',
      pretend: false
    }])
  })

  it('logs a pretend meal at the price shown now, after the pool fee, for the plan\'s amount', () => {
    const pretend = setMealPlan(null, { amountUsd: 2, every: 'day', startAt: START, pretend: true })
    const record = addPretendMeal(pretend, { at: START + HOUR, priceUsd: 0.5 })

    expect(record.log).toEqual([{
      type: 'fed',
      at: START + HOUR,
      dueAt: START,
      amountUsd: 2,
      tokens: 3.988,
      priceUsd: 2 / 3.988,
      signature: null,
      pretend: true
    }])

    expect(isMealDue(record, START + 2 * HOUR)).toBe(false)
    expect(addPretendMeal(pretend, { at: START, priceUsd: null })).toBe(pretend)
    expect(addPretendMeal(null, { at: START, priceUsd: 1 }).log).toEqual([])
  })

  it('logs a feed with no meal due as an extra', () => {
    const extra = feed(newMealRecord(), START)
    const second = feed(feed(weekly(), START + HOUR), START + 2 * HOUR)

    expect(extra.log[0].dueAt).toBeNull()
    expect(second.log.map((entry) => entry.dueAt)).toEqual([START, null])
  })

  it.each([
    [{ at: null, amountUsd: 5, tokens: 1 }],
    [{ at: START, amountUsd: 0, tokens: 1 }],
    [{ at: START, amountUsd: 5, tokens: 0 }],
    [{ at: START, amountUsd: 5, tokens: Number.POSITIVE_INFINITY }],
    [null]
  ])('does not log %j', (meal) => {
    expect(addMeal(weekly(), meal)).toEqual(weekly())
  })

  it('logs a skip with whether the pet was sick, only when a meal is due', () => {
    const skipped = skipMeal(weekly(), { at: START + HOUR, sick: true })

    expect(skipped.log).toEqual([{ type: 'skipped', at: START + HOUR, dueAt: START, sick: true }])
    expect(skipMeal(weekly(), { at: START - HOUR, sick: true })).toEqual(weekly())
    expect(skipMeal(skipped, { at: START + 2 * HOUR })).toEqual(skipped)
  })

  it('never changes the record it was given', () => {
    const record = Object.freeze({ ...weekly(), log: Object.freeze([]) })

    expect(() => feed(record, START)).not.toThrow()
    expect(() => skipMeal(record, { at: START })).not.toThrow()
    expect(record.log).toEqual([])
  })

  it('keeps the last entries and folds the older ones into the totals', () => {
    const many = Array.from({ length: MAX_MEAL_LOG + 3 }, (_, index) => index)
    const record = many.reduce((current, index) => feed(current, START + index, 1, 10), null)

    expect(record.log).toHaveLength(MAX_MEAL_LOG)
    expect(record.log[0].at).toBe(START + 3)
    expect(record.earlier).toEqual({ meals: 3, fedUsd: 3, tokens: 30 })
    expect(mealStatsOf(record, 0.1).meals).toBe(MAX_MEAL_LOG + 3)
    expect(mealStatsOf(record, 0.1).fedUsd).toBe(MAX_MEAL_LOG + 3)
  })

  it('knows when the pet last ate', () => {
    const record = skipMeal(feed(weekly(), START + HOUR), { at: START + WEEK })

    expect(lastFedAt(record)).toBe(START + HOUR)
    expect(lastFedAt(weekly())).toBeNull()
    expect(lastFedAt(null)).toBeNull()
  })
})

describe('the feeding streak', () => {
  const now = (meals) => START + meals * WEEK + 2 * HOUR

  it.each([
    [['fed', 'fed', 'fed'], 3],
    [['fed', 'sick', 'fed'], 3],
    [['fed', 'miss', 'fed'], 1],
    [['fed', 'skip', 'fed'], 1],
    [['fed', 'fed', 'miss'], 2],
    [['fed', 'fed', 'miss', 'miss'], 0],
    [['fed', 'miss', 'fed', 'fed'], 2],
    [['fed', 'skip', 'miss', 'fed'], 1],
    [['sick', 'sick'], 2],
    [[], 0]
  ])('%j gives %s', (steps, streak) => {
    expect(mealStreakOf(playMeals(weekly(), steps), now(steps.length - 1))).toBe(streak)
  })

  it('does not count or break on the meal that is still due', () => {
    const record = playMeals(weekly(), ['fed', 'fed'])

    expect(mealStreakOf(record, START + 2 * WEEK + HOUR)).toBe(2)
  })

  it('breaks on days away: missed meals are not bought and end the streak', () => {
    const record = playMeals(weekly(), ['fed', 'fed'])
    const back = feed(record, START + 9 * WEEK + HOUR)

    expect(mealStreakOf(record, START + 2 * WEEK + HOUR)).toBe(2)
    expect(mealStreakOf(record, START + 3 * WEEK + HOUR)).toBe(0)
    expect(back.log.filter((entry) => entry.type === 'fed')).toHaveLength(3)
    expect(mealStreakOf(back, START + 9 * WEEK + 2 * HOUR)).toBe(1)
  })

  it('counts days in a row on a daily plan, and a skipped day breaks it', () => {
    const daily = setMealPlan(null, { amountUsd: 3, every: 'day', startAt: START })
    const fedOn = (days) => days.reduce((current, day) => feed(current, START + day * DAY), daily)

    expect(mealStreakOf(fedOn([0, 1, 2, 3]), START + 3 * DAY + HOUR)).toBe(4)
    expect(mealStreakOf(fedOn([0, 1, 2, 3]), START + 4 * DAY + HOUR)).toBe(4)
    expect(mealStreakOf(fedOn([0, 1, 2, 3]), START + 5 * DAY + HOUR)).toBe(0)
    expect(mealStreakOf(fedOn([0, 1, 3, 4]), START + 4 * DAY + HOUR)).toBe(2)
  })

  it('counts nothing before the first meal or without a plan', () => {
    expect(mealStreakOf(weekly(), START - 1)).toBe(0)
    expect(mealStreakOf(feed(newMealRecord(), START), START)).toBe(0)
    expect(mealStreakOf(null, START)).toBe(0)
  })

  it('counts extra feeds only once per meal', () => {
    const record = feed(feed(weekly(), START + HOUR), START + 2 * HOUR)

    expect(mealStreakOf(record, START + 3 * HOUR)).toBe(1)
  })
})

describe('meal stats', () => {
  it('adds up the meals and prices them now', () => {
    const record = feed(feed(weekly(), START, 5, 100), START + WEEK, 15, 500)

    expect(mealStatsOf(record, 0.04)).toEqual({
      meals: 2,
      fedUsd: 20,
      tokens: 600,
      averagePriceUsd: 20 / 600,
      worthUsd: 24,
      changePercent: 20
    })
  })

  it('counts skips as no meal', () => {
    const record = skipMeal(feed(weekly(), START), { at: START + WEEK, sick: true })

    expect(mealStatsOf(record, 0.05).meals).toBe(1)
  })

  it('leaves the worth unknown without a price', () => {
    const stats = mealStatsOf(feed(weekly(), START), null)

    expect(stats.worthUsd).toBeNull()
    expect(stats.changePercent).toBeNull()
    expect(stats.averagePriceUsd).toBe(0.05)
  })

  it('is all zero and unknown with no meals', () => {
    expect(mealStatsOf(null, 1)).toEqual({
      meals: 0,
      fedUsd: 0,
      tokens: 0,
      averagePriceUsd: null,
      worthUsd: null,
      changePercent: null
    })
  })

  it('keeps cents clean', () => {
    const record = [0.1, 0.2].reduce((current, usd) => feed(current, START, usd, 1), null)

    expect(mealStatsOf(record, 1).fedUsd).toBe(0.3)
  })
})

const COST_LINE = 'Pretend meals pay what a real buy would: the 0.3% pool fee, and a bit more ' +
  'in small pools. So each one buys a little above the price at that moment.'

describe('the plan view', () => {
  const pretendDaily = () => {
    return setMealPlan(null, { amountUsd: 1, every: 'day', startAt: START, pretend: true })
  }

  const PRICES = [0.5, 0.25, 0.5, 1, 0.5, 0.25, 0.5, 0.4]

  // Plain pretend meals of $1 at each price, with no fee, so the sums stay round.
  const fedDays = (record, prices) => prices.reduce((current, priceUsd, index) => {
    const at = START + index * DAY + HOUR

    return addMeal(current, { at, amountUsd: 1, tokens: 1 / priceUsd, pretend: true })
  }, record)

  it('lists the buys, the money and the averages, and labels a pretend plan', () => {
    const record = fedDays(pretendDaily(), PRICES.slice(0, 3))
    const view = mealPlanViewOf(record, 0.4, START + 2 * DAY + 2 * HOUR)

    expect(view).toMatchObject({
      pretend: true,
      due: false,
      streak: 3,
      buys: [
        { day: '2026-12-01', price: 0.5, coins: 2 },
        { day: '2026-12-02', price: 0.25, coins: 4 },
        { day: '2026-12-03', price: 0.5, coins: 2 }
      ],
      spent: 3,
      coins: 8,
      average: 0.375,
      priceNow: 0.4,
      worthNow: 3.2
    })

    expect(view.plainAverage).toBeCloseTo(0.41667, 4)

    expect(view.lines).toEqual([
      'Pretend: $3 bought 8 coins. Average price: $0.375.',
      COST_LINE,
      'Plain average of the 3 prices: $0.4167. Cheap days bought more coins.',
      'Worth $3.20 now (+6.7%).'
    ])
  })

  it('says nothing about the price before the first meal, and no plain average after one', () => {
    expect(mealPlanViewOf(pretendDaily(), 0.4, START).lines).toEqual([])

    expect(mealPlanViewOf(fedDays(pretendDaily(), [0.5]), 0.51, START + HOUR).lines).toEqual([
      'Pretend: $1 bought 2 coins. Average price: $0.50.',
      COST_LINE,
      'Worth $1.02 now (+2%).'
    ])
  })

  it('looks back from 7 meals on, over the same meals as the spent line', () => {
    const seven = mealPlanViewOf(fedDays(pretendDaily(), PRICES.slice(0, 7)), 0.4, START + 7 * DAY)
    const eight = mealPlanViewOf(fedDays(pretendDaily(), PRICES), 0.4, START + 8 * DAY)
    const six = mealPlanViewOf(fedDays(pretendDaily(), PRICES.slice(0, 6)), 0.4, START + 6 * DAY)
    const flat = mealPlanViewOf(fedDays(pretendDaily(), Array(7).fill(0.5)), 0.5, START + 7 * DAY)

    expect(seven.lookBacks).toEqual([
      { meals: 7, line: '7 meals in: prices ran from $0.25 to $1.00.' }
    ])

    expect(eight.lookBacks).toEqual([
      { meals: 8, line: '8 meals in: prices ran from $0.25 to $1.00.' }
    ])

    expect(eight.lines[0]).toBe('Pretend: $8 bought 19.5 coins. Average price: $0.4103.')
    expect(six.lookBacks).toEqual([])
    expect(flat.lookBacks[0].line).toBe('7 meals in: every price was $0.50.')
  })

  it('says no look back once the first meals left the log', () => {
    const prices = Array.from({ length: MAX_MEAL_LOG + 1 }, (_, index) => 0.5 + index / 1000)
    const view = mealPlanViewOf(fedDays(pretendDaily(), prices), 0.5, START + prices.length * DAY)

    expect(view.meals).toBe(MAX_MEAL_LOG + 1)
    expect(view.lookBacks).toEqual([])
  })

  it('writes every amount on the panel the same way', () => {
    const view = mealPlanViewOf(fedDays(pretendDaily(), [0.5, 0.5]), 0.55, START + DAY + HOUR)
    const whole = mealPlanViewOf(fedDays(pretendDaily(), [0.5, 0.5]), 0.5, START + DAY + HOUR)

    expect(view.lines.at(-1)).toBe('Worth $2.20 now (+10%).')
    expect(whole.lines.at(-1)).toBe('Worth $2 now (0%).')
    expect(mealUsdText(15.77)).toBe('$15.77')
    expect(mealUsdText(16)).toBe('$16')
  })
})

describe('reading a record back from storage', () => {
  it('keeps a good record as it is, through JSON', () => {
    const record = playMeals(weekly(), ['fed', 'sick', 'skip'])

    expect(mealRecordOf(JSON.parse(JSON.stringify(record)))).toEqual(record)
  })

  it.each([null, 'text', [], 5])('starts fresh from %j', (saved) => {
    expect(mealRecordOf(saved)).toEqual(newMealRecord())
  })

  it('drops the broken pieces only', () => {
    const good = feed(weekly(), START).log[0]

    const saved = {
      plan: { amountUsd: 5, every: 'year', startAt: START },
      log: [good, { type: 'fed', at: START }, { type: 'skipped', at: START, dueAt: null }, null],
      earlier: { meals: -1, fedUsd: 0, tokens: 0 }
    }

    expect(mealRecordOf(saved)).toEqual({
      plan: null,
      log: [good],
      earlier: { meals: 0, fedUsd: 0, tokens: 0 }
    })
  })

  it('caps a log that grew too long', () => {
    const entry = feed(newMealRecord(), START, 2, 4).log[0]
    const saved = { plan: null, log: Array(MAX_MEAL_LOG + 2).fill(entry), earlier: null }
    const record = mealRecordOf(saved)

    expect(record.log).toHaveLength(MAX_MEAL_LOG)
    expect(record.earlier).toEqual({ meals: 2, fedUsd: 4, tokens: 8 })
  })
})

describe('what the meals are worth now', () => {
  const realDaily = () => setMealPlan(null, { amountUsd: 5, every: 'day', startAt: START })

  const fedWith = (tokensList) => tokensList.reduce((record, tokens, index) => {
    return addMeal(record, { at: START + index * DAY + HOUR, amountUsd: 5, tokens })
  }, realDaily())

  const worthIn = (lines) => lines.find((line) => line.startsWith('Worth '))
  const coinsIn = (lines) => Number(lines[0].match(/bought ([\d,.]+) coin/)[1].replace(/,/g, ''))

  it('is the coins times the price as they print, so 3,062 coins at $0.003428 is $10.50', () => {
    const view = mealPlanViewOf(fedWith([1608.2, 1453.6]), 0.0034276, START + DAY + 2 * HOUR)

    expect(view.lines[0]).toBe('$10 bought 3,062 coins. Average price: $0.003266.')
    expect(formatPrice(view.priceNow)).toBe('$0.003428')
    expect(worthIn(view.lines)).toBe('Worth $10.50 now (+5%).')
  })

  // A tester, day 9: "$20 bought 302 coins. Average price: $0.06625." then "Worth $19.95
  // now (-0.3%)" at $0.06605, where 20 x 0.06605 / 0.06625 is $19.94.
  it('prints the coins to 4 digits, so GLUM\'s $20 meal is worth $19.94 at $0.06605', () => {
    const glum = setMealPlan(null, { amountUsd: 20, every: 'day', startAt: START })
    const fed = addMeal(glum, { at: START + HOUR, amountUsd: 20, tokens: 20 / 1.003 / 0.06605 })
    const view = mealPlanViewOf(fed, 0.06605, START + 2 * HOUR)

    expect(view.lines[0]).toBe('$20 bought 301.9 coins. Average price: $0.06625.')
    expect(worthIn(view.lines)).toBe('Worth $19.94 now (-0.3%).')
  })

  it('always matches its printed parts, over many meals and prices', () => {
    const { next: rng } = rngOf('meal-worth')
    const exponentOf = () => Math.floor(rng() * 9) - 7

    for (let round = 0; round < 400; round += 1) {
      const price = (0.5 + rng() * 9.5) * 10 ** exponentOf()
      const count = 1 + Math.floor(rng() * 6)
      const tokens = Array.from({ length: count }, () => 5 / (price * (0.5 + rng())))
      const view = mealPlanViewOf(fedWith(tokens), price, START + count * DAY)

      // A tiny price shows its zeros counted ($0.0₇64), with the same digits as in full.
      const shownPrice = Number(formatPriceFull(price).replace(/[$,]/g, ''))

      expect(worthIn(view.lines)).toContain(formatCents(coinsIn(view.lines) * shownPrice))
    }
  })
})

describe('a ghost\'s plan', () => {
  const GHOST = { stage: 'ghost', symbol: 'MRKT' }
  const planned = () => setMealPlan(null, { amountUsd: 5, every: 'day', startAt: START })

  it('is paused: nothing due, no next meal, no price and no worth', () => {
    const record = addMeal(planned(), { at: START + HOUR, amountUsd: 5, tokens: 1608 })
    const view = mealPlanViewOf(record, 0.002317, START + 3 * DAY, GHOST)
    const paused = 'Paused: MRKT stopped trading, so there is nothing to buy, and the coins it ' +
      'ate can\'t be sold.'

    expect(isMealDue(record, START + 3 * DAY)).toBe(true)
    expect(view).toMatchObject({ paused: true, pausedLine: paused, due: false, nextAt: null })
    expect(view).toMatchObject({ priceNow: null, worthNow: null, changePercent: null })
    expect(view.lines).toEqual(['$5 bought 1,608 coins. Average price: $0.003109.', paused])
  })

  it('says it is paused before the first meal too, and a living pet\'s plan is not paused', () => {
    const alive = mealPlanViewOf(planned(), 0.0031, START + HOUR, { stage: 'adult', symbol: 'X' })

    expect(mealPlanViewOf(planned(), 0.0031, START + HOUR, GHOST).lines)
      .toEqual(['Paused: MRKT stopped trading, so there is nothing to buy.'])

    expect(alive).toMatchObject({ paused: false, pausedLine: null, due: true })
    expect(mealPlanViewOf(planned(), 0.0031, START + HOUR).paused).toBe(false)
  })
})

describe('planWarningOf', () => {
  it('warns about a plan on a sick pet, without a number or the problem', () => {
    expect(planWarningOf({ appetite: { level: 'sick' }, health: 0 })).toBe(SICK_PLAN_LINE)
    expect(SICK_PLAN_LINE).not.toMatch(/\d|health|pool|sell/i)
    expect(planWarningOf({ appetite: { level: 'peckish' }, health: 80 })).toBeNull()
    expect(planWarningOf(null)).toBeNull()
  })
})

describe('pretendBuyOf', () => {
  it('takes the pool fee off, then the slip in the usual pool', () => {
    const buy = pretendBuyOf({ usd: 5, priceUsd: 0.05, liquidityUsd: 4_985 })

    // $4.985 after the fee is 0.1% of $4,985, so it gets 1 / 1.002 of the 99.7 coins listed.
    expect(buy.coins).toBeCloseTo(99.7 / 1.002, 9)
    expect(buy.outUiAmount).toBe(String(buy.coins))
    expect(buy.pricePerTokenUsd).toBeCloseTo(5 / buy.coins, 12)
    expect(buy.slipPercent).toBeCloseTo(0.2 / 1.002, 9)
    expect(buy.line).toBe('after a 0.3% fee and 0.2% slippage')
  })

  it('says when the slip is tiny, big or not known', () => {
    const line = (liquidityUsd) => pretendBuyOf({ usd: 5, priceUsd: 1, liquidityUsd }).line

    expect(line(10_000_000)).toBe('after a 0.3% fee and under 0.1% slippage')
    expect(line(50)).toBe('after a 0.3% fee and 17% slippage')
    expect(line(null)).toBe('after a 0.3% fee, slippage not known')
    expect(pretendBuyOf({ usd: 5, priceUsd: 1 }).coins).toBeCloseTo(4.985, 12)
  })

  it('needs a price and an amount', () => {
    expect(pretendBuyOf({ usd: 5, priceUsd: 0 })).toBeNull()
    expect(pretendBuyOf({ usd: 0, priceUsd: 1 })).toBeNull()
    expect(pretendBuyOf(null)).toBeNull()
  })
})
