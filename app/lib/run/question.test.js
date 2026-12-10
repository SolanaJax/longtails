import { describe, expect, it } from 'vitest'
import { demoCardsOn, demoChart } from '@/app/lib/demo'
import { SAMPLE_DAYS, randomDay } from '@/app/lib/run/charts'
import { cleanPoints, lastDayOf } from '@/app/lib/run/level'
import {
  FEWEST_QUESTION,
  FEWEST_WHY,
  FLAT_QUESTION,
  FLAT_RIGHT,
  NO_CHART_QUESTION,
  QUESTION,
  QUESTION_WHY,
  partOfDayOf,
  questionOf
} from '@/app/lib/run/question'

const HOUR = 60 * 60 * 1000

const dayOf = (closes, from = 0) => {
  return closes.map((close, index) => ({ t: (from + index) * HOUR, close }))
}

const SPOT_PROMPTS = [QUESTION, FEWEST_QUESTION]

const isSpotsQuestion = (question) => question?.kind === 'spots'
const priceOf = (spot) => spot.price

const rangeOf = (points) => {
  const closes = lastDayOf(cleanPoints(points)).map((point) => point.close)

  return (Math.max(...closes) - Math.min(...closes)) / Math.min(...closes)
}

describe('the walk question', () => {
  it('marks the start, the low and the end of a day that dipped, and the low is right', () => {
    const question = questionOf(dayOf([10, 9, 8, 6, 7, 8, 9, 10, 11]), { ask: 'most' })

    expect(question.spots.map((spot) => spot.key)).toEqual(['start', 'low', 'end'])
    expect(question.answer).toBe('low')
    expect(question.spots[1].v).toBe(0)
    expect([question.prompt, question.why]).toEqual([QUESTION, QUESTION_WHY])
  })

  it('asks for the fewest coins too, and then the dearest spot is right', () => {
    const dipped = questionOf(dayOf([10, 9, 8, 6, 7, 8, 9, 10, 11]), { ask: 'fewest' })
    const peaked = questionOf(dayOf([10, 11, 12, 14, 13, 12, 11, 10, 9]), { ask: 'fewest' })

    expect([dipped.prompt, dipped.why]).toEqual([FEWEST_QUESTION, FEWEST_WHY])
    expect(dipped.answer).toBe('end')
    expect(peaked.spots.map((spot) => spot.key)).toEqual(['start', 'high', 'end'])
    expect(peaked.answer).toBe('high')
  })

  it('uses the middle of the day when the low and the high are at the ends', () => {
    const question = questionOf(dayOf([10, 9.5, 9, 8.5, 8, 7.5, 7]), { ask: 'most' })

    expect(question.spots.map((spot) => spot.key)).toEqual(['start', 'middle', 'end'])
    expect(question.answer).toBe('end')
  })

  it('finds a clear middle on a day that moved with its low and high near the ends', () => {
    const closes = [10, 9.95, 10, 10.02, 10.01, 10, 10.03, 10.1, 10.3, 10.5, 10.6]
    const question = questionOf(dayOf(closes), { ask: 'most' })

    expect(question.kind).toBe('spots')
    expect(question.spots.map((spot) => spot.close)).toEqual([10, 10.3, 10.6])
    expect(question.answer).toBe('start')
  })

  it('asks for a spot on a calm day with a clear dip', () => {
    const question = questionOf(dayOf([10, 10.05, 9.85, 9.9, 10, 10.1, 10.12]), { ask: 'most' })

    expect(question.kind).toBe('spots')
    expect(question.answer).toBe('low')
  })

  it('asks if the time mattered on a flat day, with its high and low in the why', () => {
    const question = questionOf(dayOf([1, 1.001, 0.999, 1, 1.002, 1]))
    const isRight = (choice) => choice.key === question.answer

    expect(question.kind).toBe('choices')
    expect(question.prompt).toBe(FLAT_QUESTION)
    expect(question.answer).toBe(FLAT_RIGHT)
    expect(question.choices.map((choice) => choice.key).sort()).toEqual(['end', 'same', 'start'])
    expect(question.choices.find(isRight).label).toBe(
      'Hardly: start, middle and end cost about the same'
    )

    expect(question.why).toBe(
      'High $1.002, low $0.999: under 1% apart, so any time cost about the same.'
    )

    expect(questionOf(dayOf([10, 10.1, 10.25, 10.05, 10.02]), { ask: 'most' }).why).toBe(
      'High $10.25, low $10.00: only 2.5% apart, so any time cost about the same.'
    )

    expect(questionOf(SAMPLE_DAYS.calm.points()).kind).toBe('choices')
    expect(questionOf([])).toBeNull()
  })

  it('asks on a short chart too', () => {
    const still = questionOf(dayOf([0.5, 0.5]))
    const moved = questionOf(dayOf([10, 11]), { ask: 'most' })

    expect(still.kind).toBe('choices')
    expect(moved.spots.map((spot) => spot.key)).toEqual(['start', 'end'])
    expect(moved.answer).toBe('start')
    expect(questionOf([])).toBeNull()
    expect(questionOf(null, { price: 0 })).toBeNull()
  })

  // With no chart only two prices are known: now, and a day ago from the 24 hour change.
  it('asks a missing chart about a day ago and now, from the pet\'s 24 hour change', () => {
    const down = questionOf([], { price: 1.1, change: -1.1 })
    const up = questionOf([{ t: 5, close: 0.9 }], { change: 10 })
    const same = questionOf([], { price: 2, change: 0.3 })

    expect(down.prompt).toBe(NO_CHART_QUESTION)
    expect(down.why).toBe(
      'A day ago $1.112, now $1.100: down 1.1%. Cheaper now, so $1 buys more coins.'
    )

    expect([down.answer, up.answer, same.answer]).toEqual(['now', 'ago', 'same'])
    expect(same.why).toBe('A day ago $1.994, now $2.000: under 1% apart.')

    const tiny = questionOf([], { price: 0.00000000064, change: -5 })

    expect(tiny.why).toMatch(/^A day ago \$0\.0₉6737, now \$0\.0₉6400: down 5%\./)
    expect([down, up, same].every((question) => question.dashed)).toBe(true)
    expect(down.line).toHaveLength(2)
    expect(questionOf([], { price: 1 })).toBeNull()
  })

  it('never says high, low, barely or any time about a day with no chart', () => {
    const changes = [-60, -10, -3, -1.1, -0.2, 0, 0.4, 1, 2.9, 7, 45, 300]
    const prices = [0.000012, 0.0173, 1.1, 59.89, 2400]
    const claims = /\bhigh\b|\blow\b|barely|any time|today/i

    const questions = prices.flatMap((price) => changes.map((change) => {
      return questionOf([], { price, change })
    }))

    const isClaiming = (question) => {
      const labels = question.choices.map(({ label }) => label)
      const prompt = question.prompt.replace('No chart today.', '')

      return [prompt, question.why, ...labels].some((text) => claims.test(text))
    }

    const isDashedChoices = (question) => question.kind === 'choices' && question.dashed

    expect(questions.filter(isClaiming)).toEqual([])
    expect(questions.every(isDashedChoices)).toBe(true)
  })

  it('moves the right answer round from hour to hour', () => {
    const closes = [1, 1.001, 0.999, 1, 1.002, 1]
    const rightAt = (hour) => {
      const { choices } = questionOf(dayOf(closes, hour))

      return choices.findIndex((choice) => choice.key === FLAT_RIGHT)
    }

    expect(new Set([0, 1, 2].map(rightAt))).toEqual(new Set([0, 1, 2]))
  })

  // A spot named "low" would give the answer away: they are named by when they are.
  it('names the spots by when they are, never by what the price did', () => {
    const days = Array.from({ length: 200 }, (_, index) => randomDay(index + 1))
    const spotsOf = (day) => questionOf(day.points).spots ?? []
    const labels = new Set(days.flatMap(spotsOf).map((spot) => spot.label))
    const WHEN = ['Start', 'End', 'Morning', 'Afternoon', 'Evening', 'Night']

    expect([...labels].every((label) => WHEN.includes(label))).toBe(true)
    expect(labels.has('Start') && labels.has('End')).toBe(true)

    days.forEach((day) => {
      const spots = spotsOf(day)
      if (spots.length === 0) return

      expect(spots[0].label).toBe('Start')
      expect(spots.at(-1).label).toBe('End')
    })
  })

  it('says the time of day on the player\'s own clock', () => {
    const at = (hour) => new Date(2026, 11, 8, hour, 30).getTime()

    expect([3, 5, 11, 12, 16, 17, 20, 21, 23].map((hour) => partOfDayOf(at(hour)))).toEqual([
      'Night',
      'Morning',
      'Morning',
      'Afternoon',
      'Afternoon',
      'Evening',
      'Evening',
      'Night',
      'Night'
    ])
  })

  it('always calls the cheapest (or dearest) of the three spots right, nearly always by 1%', () => {
    const days = Array.from({ length: 400 }, (_, index) => randomDay(index + 1))
    const isSpots = (day) => questionOf(day.points).kind === 'spots'
    const spotDays = days.filter(isSpots)

    // The right spot's price and the next best one's, 1% apart or more.
    const isClear = (day) => {
      const { spots, answer, prompt } = questionOf(day.points)
      const right = spots.find((spot) => spot.key === answer).close
      const others = spots.filter((spot) => spot.key !== answer).map((spot) => spot.close)
      const next = prompt === FEWEST_QUESTION ? Math.max(...others) : Math.min(...others)

      return Math.abs(right - next) >= Math.min(right, next) * 0.01
    }

    const problems = spotDays
      .flatMap((day) => {
        const question = questionOf(day.points)

        const { spots, answer, prompt } = question
        const isAnswer = (spot) => spot.key === answer
        const right = spots.find(isAnswer)
        const isOther = (spot) => spot !== right
        const others = spots.filter(isOther)
        const fewest = prompt === FEWEST_QUESTION
        const isDearer = (spot) => (fewest ? spot.close < right.close : spot.close > right.close)
        const isAfterLast = (spot, at) => at === 0 || spot.p > spots[at - 1].p
        const inOrder = spots.every(isAfterLast)

        return [
          !others.every(isDearer) && `${ day.seed }: ${ answer } is not the right spot`,
          !inOrder && `${ day.seed }: spots out of order`,
          new Set(spots.map((spot) => spot.key)).size !== 3 && `${ day.seed }: a spot twice`
        ].filter(Boolean)
      })

    expect(problems).toEqual([])
    expect(spotDays.filter(isClear).length / spotDays.length).toBeGreaterThan(0.99)
  })

  it('asks every day: the flat question on calm days, never on a day that moved 3%', () => {
    const days = Array.from({ length: 400 }, (_, index) => randomDay(index + 1))
    const isCalm = (day) => day.kind === 'calm'
    const isFlatAsked = (day) => questionOf(day.points).prompt === FLAT_QUESTION
    const isSpotsAsked = (day) => SPOT_PROMPTS.includes(questionOf(day.points).prompt)
    const moving = days.filter((day) => !isCalm(day))
    const isWide = (day) => rangeOf(day.points) >= 0.03
    const isAsked = (day) => isFlatAsked(day) || isSpotsAsked(day)

    expect(days.every(isAsked)).toBe(true)
    expect(days.filter(isCalm).every(isFlatAsked)).toBe(true)
    expect(days.filter(isWide).some(isFlatAsked)).toBe(false)
    expect(moving.filter(isSpotsAsked).length / moving.length).toBeGreaterThan(0.95)
  })

  // On a day that climbed the cheapest spot is the start, so asking only for the most coins made
  // "Start" right nearly every time. Over the sample pets' days and random days, no place is right
  // more than half the time, and both questions are asked.
  it('moves the right spot round the start, the middle and the end', () => {
    const petDays = Array.from({ length: 30 }, (_, index) => demoCardsOn(index + 1))
      .flatMap((cards) => Object.values(cards).map((card) => demoChart(card, '24h')))

    const randomDays = Array.from({ length: 400 }, (_, index) => randomDay(index + 1).points)

    const placeOf = ({ answer }) => (['start', 'end'].includes(answer) ? answer : 'middle')
    const isSpots = (question) => question?.kind === 'spots'
    const isFewest = (question) => question.prompt === FEWEST_QUESTION

    const sharesOf = (charts) => {
      const asked = charts.map((points) => questionOf(points)).filter(isSpots)
      const shareOf = (isIt) => asked.filter(isIt).length / asked.length
      const places = ['start', 'middle', 'end'].map((place) => shareOf((q) => placeOf(q) === place))

      return { places, fewest: shareOf(isFewest) }
    }

    const charts = [petDays, randomDays]

    charts.map(sharesOf).forEach(({ places, fewest }) => {
      expect(Math.max(...places)).toBeLessThan(0.5)
      expect(Math.min(...places)).toBeGreaterThan(0.15)
      expect(fewest).toBeGreaterThan(0.35)
      expect(fewest).toBeLessThan(0.65)
    })
  })

  // On a day that moved a lot, two spots 1% apart sit nearly level in the drawing.
  it('prints each spot\'s price, so the right spot reads apart from the others', () => {
    const days = Array.from({ length: 400 }, (_, index) => randomDay(index + 1))
    const questions = days.map((day) => questionOf(day.points)).filter(isSpotsQuestion)

    const problemsOf = ({ spots, answer }) => {
      const right = spots.find((spot) => spot.key === answer)
      const isSameText = (spot) => spot !== right && spot.price === right.price

      return spots.some(isSameText) ? [`${ right.price } printed twice`] : []
    }

    expect(questions.length).toBeGreaterThan(200)
    expect(questions.flatMap(problemsOf)).toEqual([])
    expect(questionOf(dayOf([10, 9, 8, 6, 7, 8, 9, 10, 11]), { ask: 'most' }).spots.map(priceOf))
      .toEqual(['$10.00', '$6.00', '$11.00'])
  })

  it('asks the same chart the same way every time', () => {
    const day = randomDay(7).points

    expect(questionOf(day)).toEqual(questionOf([...day].reverse()))
  })
})
