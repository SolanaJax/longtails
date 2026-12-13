import { describe, expect, it } from 'vitest'
import { demoHabitat } from '@/app/lib/demo'
import { DAY, HOUR, MINUTE } from '@/app/lib/format'
import { newGameBook, newPetGame, parseGameBook } from '@/app/lib/game/book'
import { demoStartOf } from '@/app/lib/game/demo'
import { clockOf, nextDayIn } from '@/app/lib/game/sample'
import { LOOKS, lookLadderOf } from '@/app/lib/game/levels'
import { MOVES_KEPT } from '@/app/lib/game/rules'
import { LADDER } from '@/app/lib/plan/ladder'
import { closeWelcomeIn, visitIn } from '@/app/lib/game/visit'
import { newCareRecord } from '@/app/lib/pet/care'

const NOON = Date.UTC(2026, 11, 7, 12)

const petsOf = (moods) => {
  return new Map(Object.entries(moods).map(([address, mood]) => [address, { address, mood }]))
}

const visited = (moods, now = NOON) => visitIn({
  game: newGameBook(),
  care: {},
  pets: petsOf(moods),
  now
})

describe('visitIn', () => {
  it('saves the moods and shows no card on a first visit', () => {
    const game = visited({ A: 'calm' })

    expect(game.lastVisit).toEqual({
      at: NOON,
      moods: { A: 'calm' },
      seen: { A: { health: null, stage: null, asleep: false, troubles: [] } }
    })

    expect(game.welcome).toBeNull()
  })

  it('shows the 3 biggest mood changes 6 hours or more after the last visit', () => {
    const before = visited({ A: 'calm', B: 'calm', C: 'happy', D: 'sad', E: 'calm' })
    const now = NOON + 6 * HOUR
    const pets = petsOf({ A: 'ecstatic', B: 'worried', C: 'devastated', D: 'happy', E: 'calm' })
    const game = visitIn({ game: before, care: {}, pets, now })

    expect(game.welcome).toEqual({
      since: NOON,
      news: [],
      moods: [
        { mint: 'C', from: 'happy', to: 'devastated' },
        { mint: 'D', from: 'sad', to: 'happy' },
        { mint: 'A', from: 'calm', to: 'ecstatic' }
      ],
      guesses: [],
      gift: null,
      quiet: false,
      line: null
    })
  })

  it('shows nothing sooner than 6 hours, or when nothing changed in under a day', () => {
    const before = visited({ A: 'calm' })
    const soon = visitIn({ game: before, care: {}, pets: petsOf({ A: 'sad' }), now: NOON + HOUR })
    const later = NOON + 9 * HOUR
    const same = visitIn({ game: before, care: {}, pets: petsOf({ A: 'calm' }), now: later })

    expect(soon.welcome).toBeNull()
    expect(same.welcome).toBeNull()
  })

  // The tester came back to the real wallet 25 hours later, with the same prices: no card.
  it('says all was quiet after a day or more away with nothing changed', () => {
    const before = visited({ A: 'calm' })
    const pets = petsOf({ A: 'calm' })
    const almost = visitIn({ game: before, care: {}, pets, now: NOON + DAY - MINUTE })
    const back = visitIn({ game: before, care: {}, pets, now: NOON + 25 * HOUR })

    expect(almost.welcome).toBeNull()
    expect(back.welcome).toMatchObject({
      since: NOON,
      news: [],
      moods: [],
      guesses: [],
      gift: null,
      quiet: true,
      line: 'All quiet while you were away.'
    })
  })

  it('settles due guesses and lists them, with a gift ready to open', () => {
    const game = {
      ...visited({ A: 'calm' }),
      gift: { step: 2, packedDay: '2026-12-07' },
      pets: { A: { ...newPetGame(), guess: { choice: 'flat', at: NOON } } }
    }

    const tomorrow = Date.UTC(2026, 11, 8, 9)
    const pets = new Map([['A', { address: 'A', mood: 'calm', move24h: 2 }]])
    const next = visitIn({ game, care: {}, pets, now: tomorrow })

    expect(next.pets.A.result).toMatchObject({ right: true, treats: 2, outcome: 'flat' })
    expect(next.welcome.guesses).toEqual([{ mint: 'A', ...next.pets.A.result }])
    expect(next.welcome.gift).toEqual({ treats: 5 })
  })

  it('starts the second ladder for a player who cleared the first before it existed', () => {
    const cleared = { plays: 1, cleared: true, best: null }
    const months = Object.fromEntries(LADDER.map((month) => [month.key, cleared]))
    const before = visited({ A: 'calm' })
    const plan = { ...before.plan, ladder: { from: 1, months } }
    const pets = petsOf({ A: 'calm' })
    const game = visitIn({ game: { ...before, plan }, care: {}, pets, now: NOON })

    expect(game.plan.ladderTwo.from).toBe(Math.floor(NOON / DAY))
    expect(before.plan.ladderTwo.from).toBeNull()
  })

  it('keeps the moods of pets not loaded yet', () => {
    const before = visited({ A: 'calm', B: 'happy' })
    const game = visitIn({ game: before, care: {}, pets: petsOf({ A: 'sad' }), now: NOON + HOUR })

    expect(game.lastVisit.moods).toEqual({ A: 'sad', B: 'happy' })
  })

  it('notes the level of a pet seen for the first time, so old bond is no level-up', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 60 } }
    const game = visitIn({ game: newGameBook(), care, pets: petsOf({ A: 'calm' }), now: NOON })

    expect(game.pets.A.seenLevel).toBe(5)
  })

  it('does nothing before any pet is loaded', () => {
    const game = newGameBook()

    expect(visitIn({ game, care: {}, pets: new Map(), now: NOON })).toBe(game)
  })
})

describe('closeWelcomeIn', () => {
  it('closes the card', () => {
    const world = { game: { ...newGameBook(), welcome: { since: 1 } }, care: {} }
    const closed = closeWelcomeIn(world)

    expect(closed.game.welcome).toBeNull()
    expect(closed.change).toEqual({ ok: true, treats: 0, right: 0, collected: 0 })
  })

  // A result left on the card used to stay on its pet for days ("rose 29%" on days 4 to 7).
  it('takes the guesses it showed, so no result waits on a pet after', () => {
    const result = { choice: 'up', outcome: 'up', right: true, treats: 4 }
    const pets = { A: { ...newPetGame(), result }, B: newPetGame() }
    const game = { ...newGameBook(), welcome: { since: 1 }, pets }
    const closed = closeWelcomeIn({ game, care: {} })

    expect(closed.game.pets.A.result).toBeNull()
    expect(closed.game.treats).toBe(4)
    expect(closed.change).toEqual({ ok: true, treats: 4, right: 1, collected: 1 })
  })
})

describe('what a visit keeps for the guess band and the looks', () => {
  const pet = (address, fields) => ({ address, mood: 'calm', stage: 'adult', ...fields })
  const mapOf = (list) => new Map(list.map((item) => [item.address, item]))
  const visit = (game, pets, now) => visitIn({ game, care: {}, pets: mapOf(pets), now })

  it('keeps each living pet\'s 24 hour move once a UTC day, the last 14', () => {
    const pets = [pet('A', { move24h: 4 }), pet('G', { stage: 'ghost', move24h: 0 })]
    const first = visit(newGameBook(), pets, NOON)
    const sameDay = visit(first, [pet('A', { move24h: 9 })], NOON + HOUR)
    const nextDay = visit(sameDay, [pet('A', { move24h: -2 })], NOON + DAY)

    expect(nextDay.pets.A.moves).toEqual([
      { day: '2026-12-07', move: 4 },
      { day: '2026-12-08', move: -2 }
    ])

    expect(nextDay.pets.G.moves).toEqual([])

    const days = Array.from({ length: MOVES_KEPT + 3 }, (_, index) => index)
    const long = days.reduce((game, index) => {
      return visit(game, [pet('A', { move24h: index })], NOON + index * DAY)
    }, newGameBook())

    expect(long.pets.A.moves).toHaveLength(MOVES_KEPT)
    expect(long.pets.A.moves.at(-1).move).toBe(MOVES_KEPT + 2)
  })

  it('keeps the day a pet\'s meal plan was first seen paused, and clears it once it is not', () => {
    const cantEat = { appetite: { level: 'none', reason: 'SOL is never bought here.' } }
    const first = visit(newGameBook(), [pet('A'), pet('G', { stage: 'ghost' })], NOON)
    const later = visit(first, [pet('G', { stage: 'ghost' }), pet('S', cantEat)], NOON + DAY)
    const back = visit(later, [pet('S')], NOON + 2 * DAY)

    expect(first.pets.A.mealPausedDay).toBeNull()
    expect(later.pets.G.mealPausedDay).toBe('2026-12-07')
    expect(later.pets.S.mealPausedDay).toBe('2026-12-08')
    expect(back.pets.S.mealPausedDay).toBeNull()
  })

  it('gives the first 9 living pets of a wallet 9 different first looks, once', () => {
    const mints = Array.from({ length: 12 }, (_, index) => `Mint${ index }`)
    const pets = [...mints.map((mint) => pet(mint)), pet('Ghost', { stage: 'ghost' })]
    const game = visit(newGameBook(), pets, NOON)
    const firstNine = [...mints].sort().slice(0, 9).map((mint) => game.pets[mint].firstLook)

    expect(new Set(firstNine).size).toBe(LOOKS.length)
    expect(game.pets.Ghost.firstLook).toBeNull()

    const again = visit(game, [...pets].reverse(), NOON + DAY)

    expect(mints.map((mint) => again.pets[mint].firstLook))
      .toEqual(mints.map((mint) => game.pets[mint].firstLook))
  })

  it('leaves a pet seen before first looks were saved on its own order, and avoids its look', () => {
    const old = { ...newGameBook().pets, Old: { ...newPetGame(), seenLevel: 1 } }
    const oldFirst = lookLadderOf('Old')[0]
    const candidates = Array.from({ length: 200 }, (_, index) => `New${ index }`)
    const twin = candidates.find((mint) => lookLadderOf(mint)[0] === oldFirst)
    const game = visit({ ...newGameBook(), pets: old }, [pet('Old'), pet(twin)], NOON)

    expect(game.pets.Old.firstLook).toBeNull()
    expect(game.pets[twin].firstLook).toBe(lookLadderOf(twin)[1])
  })
})

describe('the welcome back news', () => {
  const pet = (address, fields) => ({ address, symbol: address, mood: 'calm', ...fields })
  const mapOf = (list) => new Map(list.map((item) => [item.address, item]))
  const backAfter = (before, after) => {
    const first = visitIn({ game: newGameBook(), care: {}, pets: mapOf(before), now: NOON })

    return visitIn({ game: first, care: {}, pets: mapOf(after), now: NOON + DAY }).welcome
  }

  it('says what changed, most important first, at most 3, without naming a problem', () => {
    const before = [
      pet('OAK', { stage: 'adult', health: 90 }),
      pet('DRIP', { stage: 'adult', health: 70, conditions: ['thin'] }),
      pet('MRKT', { stage: 'kid', health: 0 }),
      pet('PEBL', { stage: 'egg', health: null }),
      pet('SNOOZE', { stage: 'adult', health: 80, conditions: ['asleep'] })
    ]

    const after = [
      pet('OAK', { stage: 'adult', health: 60, mood: 'sad' }),
      pet('DRIP', { stage: 'adult', health: 70 }),
      pet('MRKT', { stage: 'ghost', health: 0 }),
      pet('PEBL', { stage: 'baby', health: 80 }),
      pet('SNOOZE', { stage: 'adult', health: 80 })
    ]

    const welcome = backAfter(before, after)

    expect(welcome.news).toEqual([
      {
        mint: 'MRKT',
        symbol: 'MRKT',
        kind: 'ghost',
        line: 'MRKT stopped trading. It is a ghost now.'
      },
      { mint: 'OAK', symbol: 'OAK', kind: 'worse', line: 'OAK feels worse than last time.' },
      { mint: 'PEBL', symbol: 'PEBL', kind: 'hatched', line: 'PEBL hatched from its egg.' }
    ])

    expect(welcome.moods).toEqual([])
  })

  it('tells a new trouble as worse, a lost one as better, and a waking pet', () => {
    const welcome = backAfter([
      pet('A', { stage: 'adult', health: 80 }),
      pet('B', { stage: 'adult', health: 60, conditions: ['packing'] }),
      pet('C', { stage: 'adult', health: 80, conditions: ['asleep'] })
    ], [
      pet('A', { stage: 'adult', health: 80, conditions: ['stuck'] }),
      pet('B', { stage: 'adult', health: 60 }),
      pet('C', { stage: 'adult', health: 80 })
    ])

    expect(welcome.news.map((item) => item.line)).toEqual([
      'A feels worse than last time.',
      'C woke up.',
      'B feels better than last time.'
    ])
  })

  // MRKT on sample day 2: its troubles went and its health went from 0 to 25, but it still
  // asks for a check-up on its way to a ghost.
  it('never says better for a pet that still wants a check-up or whose health fell', () => {
    const statesOn = (day) => {
      const habitat = demoHabitat(day)

      return [...habitat.pets, ...habitat.ghosts].map((card) => card.state)
    }

    const news = backAfter(statesOn(1), statesOn(2)).news
    const isMrkt = (item) => item.symbol === 'MRKT'

    expect(news.filter(isMrkt)).toEqual([])

    const fell = backAfter([pet('B', { stage: 'adult', health: 70, conditions: ['packing'] })], [
      pet('B', { stage: 'adult', health: 65 })
    ])

    expect(fell.news).toEqual([])
    expect(fell.quiet).toBe(true)
  })

  it('says nothing for a small health move, and nothing about a pet not seen before', () => {
    const welcome = backAfter([pet('A', { stage: 'adult', health: 80 })], [
      pet('A', { stage: 'adult', health: 70 }),
      pet('NEW', { stage: 'ghost', health: 0 })
    ])

    expect(welcome.news).toEqual([])
    expect(welcome.quiet).toBe(true)
  })

  it('tells the sample story on days 5, 7 and 10', () => {
    const statesOn = (day) => {
      const habitat = demoHabitat(day)

      return [...habitat.pets, ...habitat.ghosts].map((card) => card.state)
    }

    const linesOn = (day) => backAfter(statesOn(day - 1), statesOn(day)).news.map((n) => n.line)

    expect(linesOn(5)).toContain('SUNNY feels worse than last time.')
    expect(linesOn(7)[0]).toBe('MRKT stopped trading. It is a ghost now.')
    expect(linesOn(10)).toContain('SNOOZE woke up.')
  })
})

// The tester's B2: after "Let's play" the card came back on every reload of the same day.
// Each step goes through the saved text, as a reload does.
describe('the welcome back card after "Let\'s play"', () => {
  const saved = (game) => parseGameBook(JSON.stringify(game))

  const sampleOn = (day) => {
    const habitat = demoHabitat(day)

    return new Map([...habitat.pets, ...habitat.ghosts].map((card) => {
      return [card.state.address, card.state]
    }))
  }

  const reloads = (game, pets, clock, from) => {
    return [1, 2, 3].map((step) => {
      return saved(visitIn({ game, care: {}, pets, now: clock(from + step * 2 * MINUTE) }))
    })
  }

  const hasCard = (game) => game.welcome !== null

  it('stays closed on reloads the same day, in a real wallet', () => {
    const away = visited({ A: 'happy' })
    const pets = petsOf({ A: 'sad' })
    const back = saved(visitIn({ game: away, care: {}, pets, now: NOON + DAY }))
    const closed = saved(closeWelcomeIn({ game: back, care: {} }).game)

    expect(back.welcome).not.toBeNull()
    expect(reloads(closed, pets, (at) => at, NOON + DAY).map(hasCard)).toEqual([
      false,
      false,
      false
    ])
  })

  it('stays closed on reloads the same day, in the sample after "Next day"', () => {
    const start = demoStartOf({ care: {}, now: NOON })
    const dayOne = saved(visitIn({ ...start, pets: sampleOn(1), now: NOON }))
    const dayTwo = saved(nextDayIn({ game: dayOne, care: {} }).game)
    const clock = (at) => clockOf(dayTwo, at)
    const back = saved(visitIn({ game: dayTwo, care: {}, pets: sampleOn(2), now: clock(NOON) }))
    const closed = saved(closeWelcomeIn({ game: back, care: {} }).game)

    expect(back.welcome).not.toBeNull()
    expect(reloads(closed, sampleOn(2), clock, NOON).map(hasCard)).toEqual([false, false, false])
  })
})

describe('return after a week away', () => {
  const pets = petsOf({ A: 'calm' })
  const visit = (game, now, realNow) => {
    return parseGameBook(JSON.stringify(visitIn({ game, care: {}, pets, now, realNow })))
  }

  it('offers one return round even on a quiet day and respects dismissal', () => {
    const first = visit(newGameBook(), NOON)
    expect(visit(first, NOON + 7 * DAY - 1).welcome.returning).toBeUndefined()
    const back = visit(first, NOON + 7 * DAY)
    expect(back.welcome).toMatchObject({ returning: true, quiet: true })
    const closed = closeWelcomeIn({ game: back, care: {}, now: NOON + 7 * DAY }).game
    expect(visit(closed, NOON + 7 * DAY + MINUTE).welcome).toBeNull()
  })

  it('uses real elapsed time when the sample ran ahead and then skipped a week', () => {
    const first = visit(newGameBook(), NOON)
    const advanced = visit(first, NOON + 8 * DAY, NOON)
    expect(advanced.welcome.returning).toBeUndefined()
    const back = visit(advanced, NOON + 9 * DAY, NOON + 7 * DAY)
    expect(back.welcome.returning).toBe(true)
  })
})
