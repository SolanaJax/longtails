import { describe, expect, it } from 'vitest'
import { DEMO_CARDS, dayClosesOf, demoCardsOn, demoChart } from '@/app/lib/demo'
import { isLogoPixels } from '@/app/lib/isLogoPixels'

const isPlain = (card) => !card.state.kind?.species

describe('the sample habitat', () => {
  it('gives its plain pets usable logo pictures, and keeps one without to show the letter coin', () => {
    const plain = Object.values(DEMO_CARDS).filter(isPlain)
    const withLogo = plain.filter((card) => card.state.logoPixels)

    expect(withLogo.length).toBeGreaterThan(2)
    expect(withLogo.every((card) => isLogoPixels(card.state.logoPixels))).toBe(true)
    expect(plain.length).toBeGreaterThan(withLogo.length)
  })
})

describe('the sample charts', () => {
  const isChange24h = (vital) => vital.key === 'change24h'

  it('hold each pet\'s 24 hour move on every sample day', () => {
    const problems = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((day) => {
      return Object.values(demoCardsOn(day)).flatMap((card) => {
        const change = card.state.vitals.find(isChange24h)?.value
        if (!Number.isFinite(change) || !card.sample) return []

        const closes = dayClosesOf(card, 7)
        const moved = (closes.at(-1) / closes.at(-2) - 1) * 100
        const isSame = Math.abs(moved - change) < 0.5

        return isSame ? [] : [`${ card.state.symbol } day ${ day }: ${ change }% but ${ moved }%`]
      })
    })

    expect(problems).toEqual([])
  })

  it('end at the price on screen', () => {
    const cards = Object.values(demoCardsOn(3)).filter((card) => card.state.priceUsd)
    const isAtPrice = (card) => {
      const last = demoChart(card, '30d').at(-1)?.close

      return last === undefined || Math.abs(last / card.state.priceUsd - 1) < 1e-9
    }

    expect(cards.filter((card) => !isAtPrice(card)).map((card) => card.state.symbol)).toEqual([])
  })

  // The 1 day line was a straight line plus a wobble, so its low was always the start or the
  // end. It now dips to a low in the day on 3 days in 5, and still starts on the day's start
  // price and ends on the price, so its change is the 24 hour change.
  it('start on the day\'s start price, end on the price and dip in the day on most days', () => {
    const charts = Array.from({ length: 30 }, (_, index) => demoCardsOn(index + 1))
      .flatMap((cards) => Object.values(cards))
      .filter((card) => Number.isFinite(card.facts.priceUsd))
      .map((card) => ({ card, points: demoChart(card, '24h') }))

    const isOnItsEnds = ({ card, points }) => {
      const change = (card.state.vitals.find(isChange24h)?.value ?? 0) / 100
      const start = card.facts.priceUsd / (1 + change)

      return points[0].close === start && points.at(-1).close === card.facts.priceUsd
    }

    const lowPlaceOf = (points) => {
      const low = points.reduce((best, point) => (point.close < best.close ? point : best))

      return (low.t - points[0].t) / (points.at(-1).t - points[0].t)
    }

    const isInTheDay = ({ points }) => lowPlaceOf(points) > 0.15 && lowPlaceOf(points) < 0.85
    const share = charts.filter(isInTheDay).length / charts.length

    expect(charts.filter((chart) => !isOnItsEnds(chart))).toEqual([])
    expect(share).toBeGreaterThan(0.5)
    expect(share).toBeLessThan(0.7)
  })
})
