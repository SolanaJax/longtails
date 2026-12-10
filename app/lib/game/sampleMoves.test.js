import { describe, expect, it } from 'vitest'
import { DEMO_CARDS, dayClosesOf, demoCardsOn } from '@/app/lib/demo'
import { guessBandOf, guessMoveOf, guessOutcomeOf, takesGuesses } from '@/app/lib/game/rules'
import { sampleUsualMoveOf } from '@/app/lib/game/sampleMoves'

const isClose = (value) => Number.isFinite(value) && value > 0
const isUsualMove = (usual) => Number.isInteger(usual) && usual >= 1

// A mystery coin has no price, so no usual move: its band stays at 7.
const hasCloses = (card) => {
  return dayClosesOf({ sample: { key: card.sample.key, day: 1 } }, 14).filter(isClose).length > 3
}

const guessable = Object.values(DEMO_CARDS).filter((card) => takesGuesses(card.state))
const priced = guessable.filter(hasCloses)

const dayMoveOf = (card, day) => {
  const [before, after] = dayClosesOf({ sample: { key: card.sample.key, day: day + 1 } }, 1)

  return before && after ? Math.round((after / before - 1) * 100) : null
}

describe('sampleUsualMoveOf', () => {
  it('knows a sample pet\'s usual move from the first day, and no other pet\'s', () => {
    const usuals = priced.map((card) => sampleUsualMoveOf(card.state.address, 1))
    const unpriced = guessable.filter((card) => !hasCloses(card))

    expect(priced.length).toBeGreaterThan(5)
    expect(usuals.every(isUsualMove)).toBe(true)
    expect(new Set(usuals).size).toBeGreaterThan(1)
    expect(unpriced.map((card) => sampleUsualMoveOf(card.state.address, 1)))
      .toEqual(unpriced.map(() => null))

    expect(sampleUsualMoveOf('not-a-sample-pet', 1)).toBeNull()
  })

  it('makes up, flat and down about as likely as each other over the sample\'s days', () => {
    const count = { up: 0, flat: 0, down: 0 }

    for (const card of priced) {
      for (let day = 1; day <= 30; day += 1) {
        const move = dayMoveOf(card, day)
        if (move === null) continue

        const band = guessBandOf(sampleUsualMoveOf(card.state.address, day))

        count[guessOutcomeOf(move, band)] += 1
      }
    }

    const total = count.up + count.flat + count.down
    const shares = Object.values(count).map((value) => value / total)

    expect(total).toBeGreaterThan(100)
    expect(Math.min(...shares)).toBeGreaterThan(0.25)
    expect(Math.max(...shares)).toBeLessThan(0.42)
  })

  // The tester said flat 9 times and lost each time ("flat never happens in sample"). As the
  // game plays it: every pet guessable that day, settled on the next day's price. Flat comes out
  // about a third of the time, and the tester's three last losses are what the prices did.
  it('makes flat right about a third of the time, as a guess settles', () => {
    const count = { up: 0, flat: 0, down: 0 }
    const outcomes = new Map()

    for (let day = 1; day <= 30; day += 1) {
      const tomorrow = demoCardsOn(day + 1)

      for (const [key, card] of Object.entries(demoCardsOn(day))) {
        const pet = card.state
        const next = tomorrow[key]?.state
        const isGuessable = takesGuesses(pet) && guessMoveOf(pet) !== null
        if (!isGuessable || !(pet.priceUsd > 0) || !(next?.priceUsd > 0)) continue

        const move = Math.round((next.priceUsd / pet.priceUsd - 1) * 100)
        const outcome = guessOutcomeOf(move, guessBandOf(sampleUsualMoveOf(pet.address, day)))

        count[outcome] += 1
        outcomes.set(`${ day } ${ pet.symbol }`, outcome)
      }
    }

    const total = count.up + count.flat + count.down

    expect(total).toBeGreaterThan(300)

    for (const value of Object.values(count)) {
      expect(value / total).toBeGreaterThanOrEqual(0.25)
      expect(value / total).toBeLessThanOrEqual(0.42)
    }

    expect(['11 SUNNY', '12 DRIP', '13 SNOOZE'].map((guess) => outcomes.get(guess)))
      .toEqual(['down', 'up', 'up'])
  })
})
