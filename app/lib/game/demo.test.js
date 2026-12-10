import { describe, expect, it } from 'vitest'
import { DAY } from '@/app/lib/format'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { parseGameBook } from '@/app/lib/game/book'
import { lookLadderOf } from '@/app/lib/game/levels'
import { demoStartOf } from '@/app/lib/game/demo'
import { giveTreatIn, guessIn } from '@/app/lib/game/rules'
import { clockOf, nextDayIn, realDayIn, sampleDayOf } from '@/app/lib/game/sample'
import { gameViewOf } from '@/app/lib/game/view'
import { visitIn } from '@/app/lib/game/visit'
import { newCareRecord } from '@/app/lib/pet/care'

const NOW = Date.UTC(2026, 11, 7, 12)
const HAPPY = DEMO_CARDS.happyToken.state.address
const GUESSED = DEMO_CARDS.moonToken.state.address

const petsOn = (day) => {
  return new Map(Object.values(demoCardsOn(day)).map((card) => [card.state.address, card.state]))
}

// What the hook does: the rules see the sample's clock, and a visit uses that day's pets.
const visitOn = (start, now) => {
  const day = sampleDayOf(start.game)
  const game = visitIn({ ...start, pets: petsOn(day), now: clockOf(start.game, now) })

  return { ...start, game }
}

const act = (start, rule, now, ...args) => {
  const pets = petsOn(sampleDayOf(start.game))
  const result = rule({ ...start, pets, now: clockOf(start.game, now) }, ...args)

  return { game: result.game, care: result.care, change: result.change }
}

describe('the sample habitat on day 1', () => {
  it('starts fresh: no welcome back card, 3 treats, nothing done', () => {
    const start = visitOn(demoStartOf({ care: {}, now: NOW }), NOW)
    const view = gameViewOf({ ...start, pets: petsOn(1), now: NOW })

    expect(sampleDayOf(start.game)).toBe(1)
    expect(view.treats).toBe(3)
    expect(view.welcome).toBeNull()
    expect(view.gift.packed).toBe(false)
    expect(view.school.doneKeys).toEqual([])
    expect(view.flame.days).toBe(0)
  })

  it('has the happy coin 2 treats from its first look', () => {
    const start = demoStartOf({ care: {}, now: NOW })
    const once = act(start, giveTreatIn, NOW, HAPPY)
    const twice = act({ ...start, ...once }, giveTreatIn, NOW, HAPPY)

    expect(once.change.look).toBeNull()
    expect(twice.change).toMatchObject({ levelAfter: 2, look: lookLadderOf(HAPPY)[0] })
  })

  it('saves as a valid game book', () => {
    const { game } = demoStartOf({ care: {}, now: NOW })

    expect(parseGameBook(JSON.stringify(game))).toEqual(game)
  })
})

describe('next day in the sample', () => {
  it('moves the clock 24 hours, so a guess settles and the welcome back card shows', () => {
    const start = visitOn(demoStartOf({ care: {}, now: NOW }), NOW)
    const guessed = act(start, guessIn, NOW, GUESSED, 'flat')
    const moved = nextDayIn({ ...start, game: guessed.game, pets: new Map(), now: NOW })
    const later = NOW + 10 * 60 * 1000
    const next = visitOn({ game: moved.game, care: guessed.care }, later)

    expect(moved.change).toEqual({ ok: true, day: 2 })
    expect(clockOf(moved.game, NOW)).toBe(NOW + DAY)
    expect(next.game.pets[GUESSED].result).not.toBeNull()
    expect(next.game.welcome.guesses).toHaveLength(1)
    expect(next.game.welcome.moods.length).toBeGreaterThan(0)
    expect(next.game.flame.days).toBe(1)
  })
})

// The tester came back the next real day without pressing "Next day": the sample stayed on
// day 1, so the guess settled on the same day 1 price it was made on, flat every time.
describe('the next real day in the sample', () => {
  const opened = (start, now) => ({ ...start, game: realDayIn(start.game, now) })
  const start = visitOn(opened(demoStartOf({ care: {}, now: NOW }), NOW), NOW)
  const guessed = act(start, guessIn, NOW, GUESSED, 'flat')
  const back = NOW + DAY + 60 * 60 * 1000
  const priceOn = (day) => petsOn(day).get(GUESSED).priceUsd

  it('settled flat when the sample stayed on day 1', () => {
    const stayed = visitOn({ game: guessed.game, care: guessed.care }, back)

    expect(stayed.game.pets[GUESSED].result).toMatchObject({ move: 0, outcome: 'flat' })
  })

  it('moves on one sample day, so the guess settles on the next day\'s price', () => {
    const next = visitOn(opened({ game: guessed.game, care: guessed.care }, back), back)
    const move = Math.round((priceOn(2) / priceOn(1) - 1) * 100)

    expect(sampleDayOf(next.game)).toBe(2)
    expect(move).not.toBe(0)
    expect(next.game.pets[GUESSED].result).toMatchObject({ move, since: 'guess' })
    expect(next.game.welcome.guesses).toHaveLength(1)
  })
})

describe('the ready-made day 2, for screenshots', () => {
  it('opens with a welcome back card, a right guess and a jar, and a pet in its level 4 look', () => {
    const start = demoStartOf({ care: {}, now: NOW, day: 2 })
    const visited = visitOn(start, NOW)
    const view = gameViewOf({ ...visited, pets: petsOn(2), now: clockOf(start.game, NOW) })

    expect(sampleDayOf(start.game)).toBe(2)
    expect(view.treats).toBe(4)
    expect(view.gift).toMatchObject({ ready: true, treats: 5 })
    expect(view.welcome.moods.length).toBeGreaterThan(0)
    expect(view.welcome.guesses).toEqual([expect.objectContaining({ mint: GUESSED, right: true })])
    expect(view.pets[HAPPY]).toMatchObject({ wear: lookLadderOf(HAPPY)[2], levelUp: null })
    expect(view.pets[HAPPY].level.level).toBe(4)
    expect(view.school.doneKeys).toEqual(['average'])
    expect(parseGameBook(JSON.stringify(start.game))).toEqual(start.game)
  })

  it('never lowers a returning visitor\'s own bond', () => {
    const care = { [HAPPY]: { ...newCareRecord(NOW), bond: 90, daysTogether: 6 } }

    expect(demoStartOf({ care, now: NOW, day: 2 }).care[HAPPY])
      .toMatchObject({ bond: 90, daysTogether: 6 })

    expect(demoStartOf({ care, now: NOW }).care[HAPPY]).toMatchObject({ bond: 90 })
  })
})
