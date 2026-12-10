import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import {
  BOTS,
  cheapestBot,
  copyBot,
  dearestBot,
  playRound,
  randomBot,
  viewOf
} from '@/app/lib/plan/bots'
import { SAMPLE_MONTHS, randomMonth, sampleMonthOf } from '@/app/lib/plan/charts'
import {
  PLAN,
  averageOf,
  planDaysOf,
  plainAverageOf,
  windowOf
} from '@/app/lib/plan/round'

// The scoring is the lesson, so it must be right on any chart: the 10 cheapest days always beat
// the plan, the 10 dearest always lose to it, and copying it is a tie.

const MONTHS = 300

const months = Array.from({ length: MONTHS }, (_, index) => randomMonth(index + 1))

const samples = Object.values(SAMPLE_MONTHS).map((sample) => windowOf(sample.points(), 0))

const problemsOf = (days, seed) => {
  const cheapest = playRound(days, cheapestBot(days))
  const dearest = playRound(days, dearestBot(days))
  const copied = playRound(days, copyBot(days))
  const volatile = Math.max(...days.map((day) => day.close)) > 1.01 * days[0].close

  return [
    volatile && cheapest.outcome !== 'won' && `${ seed }: the cheapest days did not win`,
    volatile && dearest.outcome !== 'lost' && `${ seed }: the dearest days did not lose`,
    cheapest.paid > copied.paid && `${ seed }: the cheapest days paid more than the plan`,
    copied.paid !== copied.planPaid && `${ seed }: copying the plan paid a different price`,
    copied.outcome !== 'tie' && `${ seed }: copying the plan was not a tie`
  ].filter(Boolean)
}

describe('the scoring on random months', () => {
  it('lets the 10 cheapest days win, the 10 dearest lose and a copy of the plan tie', () => {
    const problems = months.flatMap(problemsOf)

    expect(problems).toEqual([])
  })

  it('holds on the lab samples, and a flat stablecoin month is a tie for everyone', () => {
    expect(samples.flatMap(problemsOf)).toEqual([])

    const calm = windowOf(SAMPLE_MONTHS.calm.points(), 0)

    expect(playRound(calm, BOTS.dip()).outcome).toBe('tie')
  })

  it('always spends all 10 meals, on the days the round allows', () => {
    months.slice(0, 60).forEach((days) => {
      Object.values(BOTS).forEach((make) => {
        const { round } = playRound(days, make(days))

        expect(round.buys).toHaveLength(PLAN.MEALS)
        expect(round.planBuys).toHaveLength(PLAN.MEALS)
        expect(new Set(round.buys.slice(0, PLAN.MEALS - round.forced)).size)
          .toBe(PLAN.MEALS - round.forced)
      })
    })
  })

  // The lesson on the end card: equal dollars on a schedule pay a price at or under the plain
  // average of the days, on every chart.
  it('makes the plan pay no more than the plain average of its days', () => {
    const above = [...months, ...samples].filter((days) => {
      const planDays = planDaysOf(days.length)

      return averageOf(days, planDays) > plainAverageOf(days, planDays) * (1 + 1e-12)
    })

    expect(above).toEqual([])
  })

  it('never shows a player the days to come', () => {
    const days = months[0]
    const seen = []

    playRound(days, (view) => {
      seen.push(view)

      return false
    })

    seen.forEach((view, day) => {
      expect(view.closes).toHaveLength(day + 1)
      expect(view.closes.at(-1)).toBe(days[day].close)
    })
  })

  it('makes timing the market lose to the plan most of the time', () => {
    const lossShare = (key) => {
      const lost = months.filter((days) => playRound(days, BOTS[key](days)).outcome === 'lost')

      return lost.length / months.length
    }

    expect(lossShare('dip')).toBeGreaterThan(0.6)
    expect(lossShare('bottom')).toBeGreaterThan(0.6)
  })

  // Picking days wins when the month goes your way and loses when it does not, so over a
  // fortnight of daily rounds on the sample a player who picks at random wins about half the
  // rounds that are not ties, and no month gives every way of playing the same result.
  it('lets random days win 35% to 60% of a fortnight of sample rounds', () => {
    const NOON = Date.UTC(2026, 11, 9, 12)
    const pets = Object.values(demoCardsOn(1)).filter((card) => card.state.priceUsd > 0)
    const fortnight = Array.from({ length: 14 }, (_, round) => round)

    const rounds = pets.flatMap((card) => fortnight.map((round) => {
      const days = windowOf(sampleMonthOf(card.state, round, NOON), NOON, round)
      const players = Array.from({ length: 40 }, (_, seed) => randomBot(seed * 31 + round + 1))
      const bots = ['dip', 'bottom', 'chase', 'eager'].map((key) => BOTS[key](days))

      return [...players, ...bots].map((bot) => playRound(days, bot).outcome)
    }))

    const random = rounds.flatMap((outcomes) => outcomes.slice(0, 40))
    const won = random.filter((outcome) => outcome === 'won').length
    const lost = random.filter((outcome) => outcome === 'lost').length
    const isAllSame = (outcomes) => new Set(outcomes).size === 1

    expect(won / (won + lost)).toBeGreaterThan(0.35)
    expect(won / (won + lost)).toBeLessThan(0.6)
    expect(rounds.filter(isAllSame)).toEqual([])
  })

  it('gives the same view of a day as the round has', () => {
    const days = months[1]
    const view = viewOf(days, { day: 4, buys: [1, 2], planBuys: [] })

    expect(view).toMatchObject({ day: 4, mealsLeft: 8, daysLeft: 26 })
  })
})
