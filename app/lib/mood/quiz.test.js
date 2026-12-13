import { describe, expect, it } from 'vitest'
import {
  FALLBACK_COIN,
  MIN_QUIZ_DAYS,
  frogQuizOf,
  indexDaysOf,
  indexNowOf,
  isRightPick,
  quizCoinOf,
  stripOf
} from '@/app/lib/mood/quiz'
import { DAY } from '@/app/lib/format'

const START = Date.parse('2025-12-01T00:00:00Z')

const indexOf = (values) => values.map((value, index) => ({ t: START + index * DAY, value }))

const pricesOf = (closes) => closes.map((close, index) => ({ t: START + index * DAY, close }))

// 60 days: the index climbs 0 to 59 while the price climbs too, so the low days were cheaper.
const CLIMB = [...Array(60).keys()]

describe('reading CoinGecko', () => {
  it('reads the chart rows one per day, oldest first, and drops what does not read', () => {
    const rows = [
      [START + DAY, 20, 'extreme_fear'],
      [START, 14, 'extreme_fear'],
      [START + DAY + 1000, 22, 'extreme_fear'],
      [START + 2 * DAY, 'x', 'fear'],
      [START + 3 * DAY, 140, 'greed'],
      null
    ]

    expect(indexDaysOf(rows)).toEqual([
      { t: START, value: 14 },
      { t: START + DAY + 1000, value: 22 }
    ])

    expect(indexDaysOf(null)).toEqual([])
  })

  it('reads the value now from /global', () => {
    const body = { data: { fear_and_greed_index: { value: 14, sentiment: 'extreme_fear' } } }

    expect(indexNowOf(body)).toEqual({ value: 14 })
    expect(indexNowOf({ data: {} })).toBe(null)
    expect(indexNowOf(null)).toBe(null)
  })

  it('distinguishes missing readings from a real zero and rejects unusable dates', () => {
    const current = (value) => indexNowOf({ data: { fear_and_greed_index: { value } } })
    for (const value of [null, '', '  ', false, [], {}]) {
      expect(current(value)).toBeNull()
      expect(indexDaysOf([[START, value]])).toEqual([])
    }
    expect(current('0')).toEqual({ value: 0 })
    expect(indexDaysOf([[1e20, 1], [START, 0]])).toEqual([{ t: START, value: 0 }])
  })

  it('keeps the last 30 days for the strip', () => {
    const days = indexOf([...Array(40).keys()])

    expect(stripOf(days)).toHaveLength(30)
    expect(stripOf(days)[0].value).toBe(10)
  })
})

describe('frogQuizOf', () => {
  it('compares $1 meals on the 30 lowest and 30 highest days with the plan', () => {
    const quiz = frogQuizOf({ index: indexOf(CLIMB), prices: pricesOf(CLIMB.map((d) => d + 1)) })

    expect(quiz.answer).toBe('low')
    expect(quiz.days).toBe(60)
    expect(quiz.from).toBe('2025-12-01')
    expect(quiz.to).toBe('2026-01-29')
    expect(quiz.low.paid).toBeLessThan(quiz.plan.paid)
    expect(quiz.plan.paid).toBeLessThan(quiz.high.paid)
  })

  it('pays the average price of $1 meals: dollars over coins', () => {
    const closes = [...Array(30).fill(1), ...Array(30).fill(4)]
    const quiz = frogQuizOf({ index: indexOf(CLIMB), prices: pricesOf(closes) })

    expect(quiz.low.paid).toBeCloseTo(1, 9)
    expect(quiz.high.paid).toBeCloseTo(4, 9)

    // $60 bought 30 + 7.5 coins.
    expect(quiz.plan.paid).toBeCloseTo(60 / 37.5, 9)
  })

  it('says high when the highest days were cheaper', () => {
    const closes = CLIMB.map((day) => 100 - day)
    const quiz = frogQuizOf({ index: indexOf(CLIMB), prices: pricesOf(closes) })

    expect(quiz.answer).toBe('high')
    expect(isRightPick(quiz.answer, 'high')).toBe(true)
    expect(isRightPick(quiz.answer, 'low')).toBe(false)
  })

  it('calls equal averages a tie, where both taps are right', () => {
    const quiz = frogQuizOf({ index: indexOf(CLIMB), prices: pricesOf(Array(60).fill(2)) })

    expect(quiz.answer).toBe('tie')
    expect(isRightPick(quiz.answer, 'low')).toBe(true)
    expect(isRightPick(quiz.answer, 'high')).toBe(true)
  })

  it('splits equal index values by date, older first', () => {
    const flat = Array(60).fill(25)
    const closes = [...Array(30).fill(1), ...Array(30).fill(3)]
    const quiz = frogQuizOf({ index: indexOf(flat), prices: pricesOf(closes) })

    expect(quiz.low.paid).toBeCloseTo(1, 9)
    expect(quiz.high.paid).toBeCloseTo(3, 9)
  })

  it('only uses days that have both a value and a price', () => {
    const index = indexOf([...Array(70).keys()])
    const prices = pricesOf([...Array(70).keys()].map((day) => day + 1))
    const gappy = prices.filter((point, day) => day % 7 !== 3)

    const quiz = frogQuizOf({ index, prices: gappy })

    expect(quiz.days).toBe(60)
  })

  it('works with a coin younger than a year', () => {
    const index = indexOf([...Array(365).keys()].map((day) => day % 100))
    const young = pricesOf([...Array(365).keys()].map((day) => day + 1)).slice(-90)

    expect(frogQuizOf({ index, prices: young }).days).toBe(90)
  })

  it('has no question with fewer than 60 days', () => {
    const short = [...Array(MIN_QUIZ_DAYS - 1).keys()]
    const prices = pricesOf(short.map((day) => day + 1))
    const shortQuiz = frogQuizOf({ index: indexOf(short), prices })

    expect(shortQuiz).toBe(null)
    expect(frogQuizOf({ index: indexOf(CLIMB), prices: [] })).toBe(null)
    expect(frogQuizOf({ index: null, prices: null })).toBe(null)
  })
})

describe('quizCoinOf', () => {
  const petOf = (address, coinId, extra = {}) => ({
    state: {
      address,
      symbol: address.toUpperCase(),
      stage: 'adult',
      appetite: { level: 'hungry' },
      ...extra
    },
    card: { coinId }
  })

  it('takes turns by day through the pets that eat and have a coin id', () => {
    const ghost = petOf('g', 'gh', { stage: 'ghost' })
    const pets = [petOf('b', 'bee'), petOf('a', 'ay'), petOf('c', null), ghost]

    const today = Date.parse('2026-12-10T12:00:00Z')
    const coins = [quizCoinOf(pets, today), quizCoinOf(pets, today + DAY)]

    expect(coins.map((coin) => coin.coinId).sort()).toEqual(['ay', 'bee'])
  })

  it('falls back to SOL', () => {
    expect(quizCoinOf([petOf('c', null)], Date.now())).toEqual(FALLBACK_COIN)
    expect(quizCoinOf([], Date.now())).toEqual({ coinId: 'solana', symbol: 'SOL' })
  })
})
