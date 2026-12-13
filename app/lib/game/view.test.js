import { describe, expect, it } from 'vitest'
import { fedIn, plannedIn } from '@/app/lib/care/meals'
import { DAY, HOUR, MINUTE } from '@/app/lib/format'
import { newGameBook, newPetGame } from '@/app/lib/game/book'
import { lookLadderOf } from '@/app/lib/game/levels'
import { gameViewOf, mealsViewOf, openCheckupsOf } from '@/app/lib/game/view'
import { newCareRecord } from '@/app/lib/pet/care'

const NOON = Date.UTC(2026, 11, 7, 12)

const EATS = { level: 'hungry' }

const pets = new Map([
  [
    'A',
    { address: 'A', mood: 'calm', move24h: 0, stage: 'adult', isStablecoin: false, appetite: EATS }
  ],
  ['EGG', { address: 'EGG', mood: 'calm', stage: 'egg', isStablecoin: false }]
])

describe('gameViewOf', () => {
  it('is empty and not ready before the books load', () => {
    const view = gameViewOf({ game: null, care: null, pets, now: null })

    expect(view.ready).toBe(false)
    expect(view.treats).toBe(0)
    expect(view.welcome).toBeNull()
    expect(view.pets.A.level.level).toBe(1)
  })

  it('shows the month ladder on the game\'s day: rows by number until cleared', () => {
    const day = Math.floor(NOON / DAY)
    const cleared = { plays: 1, cleared: true, best: { edge: 0.02, paid: 1, planPaid: 1.02 } }
    const ladder = { from: day - 1, months: { climb: cleared } }
    const game = { ...newGameBook(), plan: { ...newGameBook().plan, ladder } }
    const view = gameViewOf({ game, care: {}, pets, now: NOON }).school.ladder

    expect(view).toMatchObject({ open: 2, cleared: 1, of: 6, started: true, day })
    expect(view.rows.map((row) => row.title).slice(0, 3))
      .toEqual(['Month 1: The slow climb', 'Month 2', 'Month 3'])

    expect(gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON }).school.ladder)
      .toMatchObject({ open: 0, cleared: 0, started: false })
  })

  it('shows the second ladder as months 7 to 12, locked until it starts', () => {
    const day = Math.floor(NOON / DAY)
    const cleared = { plays: 1, cleared: true, best: { edge: 0.02, paid: 1, planPaid: 1.02 } }
    const ladderTwo = { from: day, months: {} }
    const game = { ...newGameBook(), plan: { ...newGameBook().plan, ladderTwo } }
    const view = gameViewOf({ game, care: {}, pets, now: NOON }).school.ladderTwo
    const fresh = gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON }).school.ladderTwo
    const done = { from: day - 1, months: { doubleDip: cleared } }
    const doneGame = { ...game, plan: { ...game.plan, ladderTwo: done } }
    const after = gameViewOf({ game: doneGame, care: {}, pets, now: NOON }).school.ladderTwo

    expect(view).toMatchObject({ open: 1, cleared: 0, of: 6, started: true, day })
    expect(view.rows.map((row) => row.number)).toEqual([7, 8, 9, 10, 11, 12])
    expect(fresh).toMatchObject({ open: 0, cleared: 0, started: false })
    expect(fresh.rows[0].note).toBe('Clear all six months above to open these.')
    expect(after).toMatchObject({ open: 2, cleared: 1 })
  })

  it('shows each pet\'s level, looks, treats left and walk', () => {
    const game = {
      ...newGameBook(),
      treats: 2,
      pets: { A: { ...newPetGame(), seenLevel: 3, treatDay: '2026-12-07', treatsToday: 2 } }
    }

    const care = { A: { ...newCareRecord(NOON), bond: 31, daysTogether: 4 } }
    const view = gameViewOf({ game, care, pets, now: NOON })
    const ladder = lookLadderOf('A')

    expect(view.ready).toBe(true)
    expect(view.pets.A).toMatchObject({
      bond: 31,
      level: { level: 4, name: 'Good pal', into: 1, need: 20, nextLook: ladder[3] },
      looks: ladder.slice(0, 3),
      daysTogether: 4,
      treatsToday: 2,
      treatsLeft: 3,
      canTreat: true,
      canGuess: true,
      guessStop: null,
      walkPays: true,
      levelUp: {
        from: 3,
        to: 4,
        look: ladder[2],
        lookWorn: true,
        line: 'Level 4 reached! The bond bar starts again for level 5.'
      }
    })

    expect(view.pets.EGG).toMatchObject({ treatsLeft: 0, canTreat: false, canGuess: false })
  })

  it('shows each pet\'s guess band and where it comes from, and its own look ladder', () => {
    const moves = [5, -7, 6, -4, 9].map((move, index) => ({ day: `2026-12-0${ index + 1 }`, move }))
    const look = lookLadderOf('A')[4]
    const game = { ...newGameBook(), pets: { A: { ...newPetGame(), moves, firstLook: look } } }
    const pond = new Map([['A', { ...pets.get('A'), symbol: 'POND' }], ['EGG', pets.get('EGG')]])
    const view = gameViewOf({ game, care: {}, pets: pond, now: NOON })

    expect(view.pets.A.guessBand).toMatchObject({
      band: 4,
      usual: 6,
      line: 'POND usually moves about 6% a day. Flat: under 4% either way.'
    })

    expect(view.pets.A.guessBand.rule).toMatch(/rises 4% or more/)
    expect(view.pets.A.ladder[0]).toBe(look)
    expect(view.pets.A.level.nextLook).toBe(look)

    expect(view.pets.EGG.guessBand.line)
      .toBe('It\'s usual day is not known yet. Flat: under 7% either way.')
  })

  it('shows which pets ask to be quizzed and whether a right answer pays bond', () => {
    const askable = new Set(['A'])
    const fresh = gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON, askable })

    expect(fresh.pets.A.quiz).toEqual({ open: true, asking: true, paysBond: true })
    expect(fresh.pets.EGG.quiz).toEqual({ open: false, asking: false, paysBond: false })

    const asked = {
      ...newGameBook(),
      pets: { A: { ...newPetGame(), quizDay: '2026-12-07' } }
    }

    const spent = {
      ...newGameBook(),
      today: { ...newGameBook().today, day: '2026-12-07', quizBonds: 5 }
    }

    expect(gameViewOf({ game: asked, care: {}, pets, now: NOON, askable }).pets.A.quiz)
      .toEqual({ open: false, asking: false, paysBond: false })

    expect(gameViewOf({ game: spent, care: {}, pets, now: NOON, askable }).pets.A.quiz)
      .toEqual({ open: true, asking: true, paysBond: false })

    expect(gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON }).pets.A.quiz.open)
      .toBe(false)
  })

  it('picks one asking pet a day for the bubble and Next, the same all day', () => {
    const mints = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']
    const many = new Map(mints.map((mint) => [mint, { address: mint, stage: 'adult' }]))
    const askable = new Set(mints)
    const viewAt = (now) => gameViewOf({ game: newGameBook(), care: {}, pets: many, now, askable })

    const days = Array.from({ length: 10 }, (_, index) => viewAt(NOON + index * DAY).askingPet)
    const morning = viewAt(NOON - 11 * HOUR)
    const noon = viewAt(NOON)
    const asking = Object.entries(noon.pets).filter(([, pet]) => pet.quiz.asking)

    expect(morning.askingPet).toBe(noon.askingPet)
    expect(asking.map(([mint]) => mint)).toEqual([noon.askingPet])
    expect(noon.next).toMatchObject({ kind: 'petQuiz', mint: noon.askingPet })
    expect(new Set(days).size).toBeGreaterThan(2)
  })

  it('never has a copycat ask, and has nobody ask once no question is open', () => {
    const fake = new Map([['F', { address: 'F', stage: 'adult', cantSell: true }]])
    const askable = new Set(['F'])

    expect(gameViewOf({ game: newGameBook(), care: {}, pets: fake, now: NOON, askable }).askingPet)
      .toBeNull()

    expect(gameViewOf({ game: newGameBook(), care: {}, pets, now: NOON }).askingPet).toBeNull()
  })

  it('keeps a pet\'s check-up open until today\'s check-up is answered', () => {
    const checkups = new Set(['A'])
    const answeredAt = (at) => ({ A: { ...newCareRecord(NOON - DAY), answered: { checkup: at } } })
    const openFor = (care) => {
      return gameViewOf({ game: newGameBook(), care, pets, now: NOON, checkups }).pets
    }

    expect(openFor({}).A.checkup).toEqual({ open: true, answeredToday: false })
    expect(openFor(answeredAt(NOON - DAY)).A.checkup).toEqual({ open: true, answeredToday: false })
    expect(openFor(answeredAt(NOON - HOUR)).A.checkup).toEqual({ open: false, answeredToday: true })
    expect(openFor({}).EGG.checkup).toEqual({ open: false, answeredToday: false })
  })

  it('lists the open check-ups the same as each pet\'s checkup.open', () => {
    const checkups = new Set(['A', 'B'])
    const care = { B: { ...newCareRecord(NOON - DAY), answered: { checkup: NOON - HOUR } } }
    const view = gameViewOf({ game: newGameBook(), care, pets, now: NOON, checkups })

    expect(openCheckupsOf({ care, checkups, now: NOON })).toEqual(['A'])
    expect(view.pets.A.checkup.open).toBe(true)
    expect(openCheckupsOf({ care: null, checkups, now: NOON })).toEqual(['A', 'B'])
  })

  it('says why a pet takes no guess, an asleep one included', () => {
    const sleepy = new Map([
      ['S', { address: 'S', stage: 'adult', move24h: 0, asleep: true }],
      ['U', { address: 'U', stage: 'adult', move24h: 0, isStablecoin: true }]
    ])

    const view = gameViewOf({ game: newGameBook(), care: {}, pets: sleepy, now: NOON })

    expect(view.pets.S).toMatchObject({
      canGuess: false,
      guessStop: 'Asleep: too few trades to move its price. No guesses until it wakes up.'
    })

    expect(view.pets.U.guessStop).toBe('Pegged to $1, so there is nothing to guess.')
  })

  it('says what a right pet answer pays, and the cap', () => {
    const today = { ...newGameBook().today, day: '2026-12-07', quizBonds: 3 }
    const spent = { ...today, quizBonds: 5 }
    const viewOf = (day) => {
      return gameViewOf({ game: { ...newGameBook(), today: day }, care: {}, pets, now: NOON })
    }

    expect(viewOf(today).petQuizPay).toEqual({
      bond: 2,
      perDay: 5,
      paidToday: 3,
      line: 'A right answer gives +2 bond, 5 times a day. 2 left today.'
    })

    expect(viewOf(spent).petQuizPay.line)
      .toBe('A right answer gives +2 bond, 5 times a day. No more today. Tomorrow again.')
  })

  it('shows the things and why a pet takes no more treats', () => {
    const game = {
      ...newGameBook(),
      treats: 9,
      pets: { A: { ...newPetGame(), treatDay: '2026-12-07', treatsToday: 5 } }
    }

    const view = gameViewOf({ game, care: {}, pets, now: NOON })

    expect(view.things.next).toMatchObject({ key: 'ball', toGo: 0 })
    expect(view.pets.A.treatStop).toBe('Full of treats today. More tomorrow.')
    expect(view.pets.EGG.treatStop).toBe('Still an egg. Treats once it hatches.')
  })

  it('says what the plan record means from the first round', () => {
    const recordOf = (plan) => {
      return gameViewOf({ game: { ...newGameBook(), plan }, care: {}, pets, now: NOON })
        .school.planRecord.line
    }

    const plan = { you: 0, plan: 0, rounds: 0, best: null, worst: null }

    expect(recordOf(plan)).toBeNull()
    expect(recordOf({ ...plan, plan: 1, rounds: 1 })).toMatch(/^You 0, the plan 1\. /)
    expect(recordOf({ ...plan, you: 3, plan: 3, rounds: 6 })).toMatch(/^You 3, the plan 3\. /)
  })

  it('has a pet suggest a pretend meal plan after the Plans lesson, while there is no plan', () => {
    const lessons = { plans: { days: 1, firstDay: '2026-12-06', lastDay: '2026-12-06' } }
    const school = { ...newGameBook().school, lessons }
    const game = { ...newGameBook(), school }
    const noPlans = { due: [], plans: {} }
    const planned = { due: [], plans: { A: {} } }
    const askOf = (book, meals) => {
      return gameViewOf({ game: book, care: {}, pets, now: NOON, meals }).planAsk
    }

    expect(askOf(game, noPlans)).toEqual({
      mint: 'A',
      pretend: true,
      line: 'Try a pretend meal plan on me?'
    })

    expect(askOf(game, planned)).toBeNull()
    expect(askOf(newGameBook(), noPlans)).toBeNull()
    expect(askOf(game, null)).toBeNull()
  })

  it('has the healthiest pet ask for the pretend plan, not a sick one', () => {
    const lessons = { plans: { days: 1, firstDay: '2026-12-06', lastDay: '2026-12-06' } }
    const game = { ...newGameBook(), school: { ...newGameBook().school, lessons } }
    const petOf = (address, health) => {
      return { address, symbol: address, stage: 'adult', health, appetite: EATS }
    }

    const three = [petOf('SICK', 0), petOf('WELL', 92), petOf('SOSO', 60)]
    const view = gameViewOf({
      game,
      care: {},
      pets: new Map(three.map((pet) => [pet.address, pet])),
      now: NOON,
      meals: { due: [], plans: {} }
    })

    expect(view.planAsk.mint).toBe('WELL')
  })

  // The tester's SOL asked "Try a pretend meal plan on me?", but SOL never eats, so Start led
  // nowhere.
  it('never has a pet that does not eat, or a ghost, ask for the pretend plan', () => {
    const lessons = { plans: { days: 1, firstDay: '2026-12-06', lastDay: '2026-12-06' } }
    const game = { ...newGameBook(), school: { ...newGameBook().school, lessons } }
    const sol = { address: 'SOL', symbol: 'SOL', stage: 'elder', health: 100 }
    const ghost = { address: 'GHOST', stage: 'ghost', health: 100, appetite: EATS }
    const eater = { address: 'EATS', stage: 'adult', health: 40, appetite: EATS }
    const askOf = (list) => {
      const map = new Map(list.map((pet) => [pet.address, pet]))

      return gameViewOf({ game, care: {}, pets: map, now: NOON, meals: { due: [], plans: {} } })
        .planAsk
    }

    expect(askOf([sol, ghost])).toBeNull()
    expect(askOf([sol, ghost, eater]).mint).toBe('EATS')
  })

  it('counts the goals done today only', () => {
    const today = { day: '2026-12-06', paidPlays: 0, gm: true, walk: true, guess: false }
    const view = gameViewOf({ game: { ...newGameBook(), today }, care: {}, pets, now: NOON })

    expect(view.goals).toEqual({ learn: false, care: false, guess: false, done: 0 })
  })

  it('shows the school, the flame and the school looks on every pet', () => {
    const lessons = Object.fromEntries(['average', 'plans', 'dips'].map((key) => {
      return [key, { days: 3, lastDay: '2026-12-06', perfect: key === 'average' }]
    }))

    const game = {
      ...newGameBook(),
      school: { lessons, quizDay: '2026-12-07' },
      plan: { you: 1, plan: 2, rounds: 3 },
      flame: { days: 3, lastDay: '2026-12-06' }
    }

    const view = gameViewOf({ game, care: {}, pets, now: NOON })

    expect(view.flame).toEqual({ days: 3, litToday: false, next: 7 })
    expect(view.school).toMatchObject({
      rank: { name: 'Helper', done: 3, next: { name: 'Keeper', at: 6 } },
      doneKeys: ['average', 'plans', 'dips'],
      quiz: {
        open: false,
        doneToday: true,
        line: 'Done today. New quiz tomorrow.',
        paysToday: false,
        answers: []
      },
      planOpen: true,
      planAskOpen: true,
      planRecord: { you: 1, plan: 2, rounds: 3 },
      looks: ['chefHat']
    })

    expect(view.school.path[1]).toMatchObject({ unit: 2, done: true, look: 'chefHat' })
    expect(view.school.path[1].lessons[0])
      .toMatchObject({ key: 'average', perfect: true, stars: 2 })

    expect(view.school.path[0]).toMatchObject({ unit: 1, done: false, look: 'gradCap' })
    expect(view.school.path[2].done).toBe(false)
    expect(view.pets.A.looks).toEqual(['chefHat'])
  })
})

describe('mealsViewOf', () => {
  const START = Date.UTC(2026, 11, 1, 12)
  const plan = { amountUsd: 5, every: 'day', startAt: START }
  const planned = plannedIn({}, 'A', plan)

  const fed = [0, 1].reduce((book, day) => {
    const at = START + day * DAY + MINUTE
    const tokens = day === 0 ? '500' : '250'

    return fedIn(book, 'A', { outcome: 'confirmed', at, usd: '5', tokens })
  }, planned)

  const pets = [{ address: 'A', priceUsd: 0.02 }, { address: 'B', priceUsd: 1 }]

  it('lists the pets with a planned meal due and the plan average next to the price now', () => {
    const view = mealsViewOf(fed, pets, START + 2 * DAY + HOUR)

    expect(view.due).toEqual(['A'])
    expect(view.plans.A).toMatchObject({
      amountUsd: 5,
      every: 'day',
      due: true,
      meals: 2,
      streak: 2,
      priceUsd: 0.02,
      line: 'Plan average before fees: $0.01333. Price now: $0.02.'
    })

    expect(view.plans.A.averagePriceUsd).toBeCloseTo(10 / 750)
    expect(view.plans.B).toBeUndefined()
  })

  it('is empty before the books load', () => {
    expect(mealsViewOf(null, pets, START)).toEqual({ due: [], plans: {} })
  })

  // The tester's MRKT turned ghost on day 7 and still got "Meal time for MRKT" each day.
  it('never has a meal due on a ghost: its plan is paused', () => {
    const ghost = [{ address: 'A', priceUsd: 0.02, stage: 'ghost' }]
    const view = mealsViewOf(fed, ghost, START + 2 * DAY + HOUR)

    expect(view.due).toEqual([])
    expect(view.plans.A).toMatchObject({ due: false, paused: true, meals: 2, priceUsd: null })
    expect(mealsViewOf(fed, pets, START + 2 * DAY + HOUR).plans.A.paused).toBe(false)
  })

  // A plan saved on SOL before the gate made "Go to meal" lead to "No planned meal yet".
  it('never has a meal due on a pet that can\'t eat, and says why', () => {
    const appetite = { level: 'none', reason: 'SOL is never bought here.' }
    const sol = [{ address: 'A', priceUsd: 0.02, stage: 'adult', appetite }]
    const view = mealsViewOf(fed, sol, START + 2 * DAY + HOUR)

    expect(view.due).toEqual([])
    expect(view.plans.A).toMatchObject({
      due: false,
      paused: true,
      nextAt: null,
      priceUsd: 0.02,
      pausedLine: 'Paused: SOL is never bought here.'
    })

    expect(view.plans.A.lines.at(-1)).toBe('Paused: SOL is never bought here.')
  })
})
