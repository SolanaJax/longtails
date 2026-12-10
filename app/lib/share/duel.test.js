import { describe, expect, it } from 'vitest'
import { longZerosOf } from '@/app/lib/format'
import { priceBesideOf, priceFullOf } from '@/app/lib/plan/price'
import { averageOf, gapPercentOf, planDaysOf } from '@/app/lib/plan/round'
import { duelCardOf, duelDaysOf, duelResultOf, duelWords, isDuelSound } from '@/app/lib/share/duel'
import { sharePriceOf } from '@/app/lib/share/fields'
import { MONTH_KEYS } from '@/app/lib/share/lists'
import { cardOfCode, codeOf } from '@/app/lib/share/payload'

const MONTH = { month: 'crash', price: 0.0234 }

const DAYS = duelDaysOf(MONTH)

const PLAN_PAID = averageOf(DAYS, planDaysOf(DAYS.length))

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

const roundOf = (buys) => ({ paid: averageOf(DAYS, buys), fed: buys.length })

describe('a duel', () => {
  it('is the same 30 days for both players, from the code alone', () => {
    const card = duelCardOf({ ...MONTH, result: roundOf([5, 9, 12]) })
    const back = cardOfCode(codeOf(card))

    expect(back).toEqual(card)
    expect(duelDaysOf(back)).toEqual(DAYS)
    expect(DAYS).toHaveLength(30)
  })

  it('carries the month, its price, the price paid, the meals fed, the buys and the pet', () => {
    const card = duelCardOf({ ...MONTH, result: roundOf([5]) })

    expect(Object.keys(card).sort()).toEqual([
      'buys',
      'fed',
      'kind',
      'month',
      'paid',
      'pet',
      'price'
    ])
  })

  it('needs a known month, a price and at least one meal fed by hand', () => {
    expect(duelCardOf({ ...MONTH, month: 'nope', result: roundOf([5]) })).toBeNull()
    expect(duelCardOf({ ...MONTH, price: 0, result: roundOf([5]) })).toBeNull()
    expect(duelCardOf({ ...MONTH, result: { paid: PLAN_PAID, fed: 0 } })).toBeNull()
  })

  it('turns away a price no round could pay', () => {
    const closes = DAYS.map((day) => day.close)
    const card = { kind: 'duel', ...MONTH, fed: 3 }

    expect(isDuelSound({ ...card, paid: sharePriceOf(Math.min(...closes)) })).toBe(true)
    expect(isDuelSound({ ...card, paid: sharePriceOf(Math.min(...closes) * 0.9996) })).toBe(true)
    expect(isDuelSound({ ...card, paid: sharePriceOf(Math.min(...closes) * 0.998) })).toBe(false)
    expect(isDuelSound({ ...card, paid: sharePriceOf(Math.min(...closes) * 0.9) })).toBe(false)
    expect(isDuelSound({ ...card, paid: sharePriceOf(Math.max(...closes) * 1.1) })).toBe(false)
  })

  it('shows you, your friend and the plan side by side, with the lesson and the luck line', () => {
    const card = duelCardOf({ ...MONTH, result: roundOf([0, 1, 2]) })
    const result = duelResultOf(card, roundOf([20, 21, 22]))

    expect(result.plan.paid).toBeCloseTo(PLAN_PAID, 9)
    expect(result.friend).toMatchObject({ outcome: 'lost', fed: 3 })
    expect(result.you).toMatchObject({ outcome: 'won', fed: 3 })
    expect(result.you.versus).toMatch(/^\d+(\.\d)?% less than the plan$/)
    expect(result.month).toBe('Month 2: The crash')
    expect(result.lesson).toContain('A plan does not stop a fall')
    expect(result.luck).toContain('mostly luck')
  })

  it('prints the three prices with the same decimals, also when one has more digits', () => {
    const decimalsOf = (printed) => longZerosOf(printed).split('.')[1]?.length ?? 0
    const prices = [0.0101, 1.003, 10.02, 0.00000101]

    prices.forEach((price) => MONTH_KEYS.forEach((month) => {
      const days = duelDaysOf({ month, price })

      range(0, 20).forEach((from) => {
        const card = duelCardOf({ month, price, result: { paid: days[from].close, fed: 1 } })
        const mine = { paid: days[29 - from].close, fed: 1 }
        const { you, friend, plan } = duelResultOf(card, mine)
        const beside = [you, friend, plan].map((side) => priceFullOf(side.paid))

        expect([you, friend, plan].map((side) => decimalsOf(side.price))).toEqual([
          ...Array(3).fill(Math.max(...beside.map(decimalsOf)))
        ])
      })
    }))
  })

  it('calls a gap under half a percent the same', () => {
    const card = duelCardOf({ ...MONTH, result: { paid: PLAN_PAID * 1.001, fed: 4 } })

    expect(duelResultOf(card, { paid: PLAN_PAID, fed: 4 }).friend.versus).toBe('Same as the plan')
  })
})

// A printed price read back as a person would: "$0.0₉7602" is 0.0000000007602.
const readOf = (printed) => Number(longZerosOf(printed).replace(/[$,]/g, ''))

const percentOf = (paid, planPaid) => {
  const [you, plan] = [paid, planPaid].map(readOf)

  return gapPercentOf(Number((Math.abs(you - plan) / plan).toPrecision(12)))
}

describe('a duel on a coin with a tiny price', () => {
  const TINY_PRICES = [0.000019, 0.00000000064]

  it('round trips and prints the three prices with the same decimals, never NaN', () => {
    TINY_PRICES.forEach((price) => MONTH_KEYS.forEach((month) => {
      const days = duelDaysOf({ month, price })
      const buysOf = (from) => [from, from + 4, from + 9]
      const mine = { paid: averageOf(days, buysOf(2)), fed: 3 }
      const theirs = { paid: averageOf(days, buysOf(0)), fed: 3 }
      const card = duelCardOf({ month, price, result: theirs })

      expect(days.every((day) => day.close > 0)).toBe(true)
      expect(cardOfCode(codeOf(card))).toEqual(card)

      const { you, friend, plan } = duelResultOf(card, mine)
      const beside = [mine.paid, card.paid, plan.paid]

      expect([you.price, friend.price, plan.price]).toEqual([you, friend, plan].map((side) => {
        return priceBesideOf(side.paid, beside)
      }))

      expect(JSON.stringify({ you, friend, plan })).not.toMatch(/NaN/)
    }))
  })

  it('prints percents that follow from the printed prices, on the result and the card', () => {
    TINY_PRICES.forEach((price) => MONTH_KEYS.forEach((month) => {
      const days = duelDaysOf({ month, price })

      range(0, 20).forEach((from) => {
        const mine = { paid: averageOf(days, [from, from + 3, from + 9]), fed: 3 }
        const theirs = { paid: averageOf(days, [29 - from, 20 - from]), fed: 2 }
        const card = duelCardOf({ month, price, result: theirs })
        const { you, friend, plan } = duelResultOf(card, mine)

        expect(you.percent).toBe(percentOf(you.price, plan.price))
        expect(friend.percent).toBe(percentOf(friend.price, plan.price))

        const words = duelWords(card)
        const onCard = [card.paid, plan.paid]
        const shown = onCard.map((paid) => priceBesideOf(paid, onCard))
        const percent = percentOf(...shown)
        const stats = { won: `${ percent } less`, lost: 'Plan paid less', tie: 'Same as plan' }
        const said = words.tone === 'tie' ? 'the same per coin' : `${ percent } `

        expect(shown.map(readOf)).toEqual([friend.price, plan.price].map(readOf))
        expect(words.stat).toBe(stats[words.tone])
        expect(words.posts.every((text) => text.includes(said))).toBe(true)
        expect(words.line).toContain(`I paid ${ shown[0] } per coin, the plan ${ shown[1] }.`)
        expect(words.posts.every((text) => text.includes(`${ shown[0] } against ${ shown[1] }`)))
          .toBe(true)
      })
    }))
  })
})

describe('a code price', () => {
  it('keeps the price paid as the sender\'s screen printed it', () => {
    range(0, 600).forEach((step) => {
      const month = { month: 'crash', price: sharePriceOf(10 ** (step / 40 - 10)) }
      const paid = averageOf(duelDaysOf(month), [step % 30, (step * 7) % 30])
      const card = duelCardOf({ ...month, result: { paid, fed: 2 } })

      expect(priceBesideOf(card.paid)).toBe(priceBesideOf(paid))
      expect(cardOfCode(codeOf(card))).toEqual(card)
    })
  })

  it('keeps 6 significant figures across the whole range', () => {
    expect(sharePriceOf(0.01234567)).toBe(0.0123457)
    expect(sharePriceOf(152.3)).toBe(152.3)
    expect(sharePriceOf(1e-12)).toBe(1e-12)
    expect(sharePriceOf(1e-13)).toBeNull()
    expect(sharePriceOf(-1)).toBeNull()
    expect(sharePriceOf(Number.NaN)).toBeNull()
  })
})
