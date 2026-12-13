import { describe, expect, it } from 'vitest'
import { dailyDayOf, dailyNumberOf } from '@/app/lib/daily'
import { finishDailyIn } from '@/app/lib/daily/game'
import { demoCardsOn } from '@/app/lib/demo'
import { DAY } from '@/app/lib/format'
import { newGameBook, newPetGame, todayIn } from '@/app/lib/game/book'
import { demoStartOf } from '@/app/lib/game/demo'
import { buyThingIn, seeShopIn } from '@/app/lib/game/things'
import {
  collectGuessIn,
  finishWalkIn,
  giveTreatIn,
  guessIn,
  openGiftIn
} from '@/app/lib/game/rules'
import { lightPetOf } from '@/app/lib/game/lightPet'
import { laterStepIn, newsTeachersOf } from '@/app/lib/game/next'
import { gameViewOf } from '@/app/lib/game/view'
import { visitIn } from '@/app/lib/game/visit'
import { LESSONS, LESSON_KEYS, lessonOf, practiceLessonOf } from '@/app/lib/school/lessons'
import {
  answerCheckupIn,
  answerPetQuizIn,
  askingPetsOf,
  checkupPicksOf,
  checkupQuizOf,
  petQuizOf
} from '@/app/lib/school/petQuiz'
import {
  dayNumberOf,
  finishLadderIn,
  finishLessonIn,
  finishPlanIn,
  finishPracticeIn,
  finishQuizIn,
  seeLadderIn
} from '@/app/lib/school/rules'
import { finishWeekTestIn } from '@/app/lib/school/weekTest'
import { needsCheckup, utcDayOf } from '@/app/lib/pet/care'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'

const NOON = Date.UTC(2026, 11, 7, 12)

const petsOn = (day) => {
  const cards = Object.values(demoCardsOn(day))

  return new Map(cards.map((card) => [card.state.address, card.state]))
}

const askableIn = (world) => {
  const pets = [...world.pets.values()]

  return askingPetsOf({ school: world.game.school, pets, day: utcDayOf(world.now) })
}

const viewIn = (world) => gameViewOf({ ...world, askable: askableIn(world) })

// The day 1 pets with no news a lesson is about: no pools draining, no big move.
const calmPetsOn = (day) => {
  const calm = [...petsOn(day).values()].map((pet) => ({ ...pet, conditions: [], move24h: 0 }))

  return new Map(calm.map((pet) => [pet.address, pet]))
}

const apply = (world, result) => ({ ...world, game: result.game, care: result.care })

// What the player does for each step, the way a careful player would.
const PLAY = {
  collect: (world, step) => {
    return step.key === 'jar' ? openGiftIn(world) : collectGuessIn(world, step.mint)
  },
  petQuiz: (world, step) => {
    const day = utcDayOf(world.now)
    const pet = world.pets.get(step.mint)
    const pets = [...world.pets.values()]
    const { id } = petQuizOf({ school: world.game.school, pet, day, pets })

    return answerPetQuizIn(world, step.mint, { right: true, id })
  },
  lesson: (world, step) => finishLessonIn(world, step.key, { mistakes: 0, missed: [] }),
  quiz: (world) => finishQuizIn(world, { right: 3, missed: [], asked: [] }),
  practice: (world, step) => finishPracticeIn(world, step.key, { mistakes: 0, missed: [] }),
  treat: (world, step) => giveTreatIn(world, step.mint),
  guess: (world, step) => guessIn(world, step.mint, 'up'),
  walk: (world, step) => {
    return finishWalkIn(world, step.mint, { treats: 3, streak: 5, crumbs: 10, total: 20 })
  },
  plan: (world, step) => finishPlanIn(world, step.mint, { paid: 1, planPaid: 1, fed: 5 }),
  thing: (world, step) => buyThingIn(world, step.key),
  ladder: (world, step) => {
    const result = { paid: 1, planPaid: 1.05, fed: 3 }

    return finishLadderIn(world, step.mint ?? 'none', step.key, result)
  },
  checkup: (world, step) => answerCheckupIn(world, step.mint, { right: true }),
  weekTest: (world) => finishWeekTestIn(world, { right: 6, of: 8, missed: [], asked: [] }),
  daily: (world, step) => {
    const number = Number(step.key)
    const result = { paid: 1, planPaid: 1.05, fed: 4, spend: [{ day: 3, usd: 4 }] }

    return finishDailyIn(world, { number, day: dailyDayOf(number), result })
  }
}

// Today's daily month played, so a test about the steps after it sees them.
const withDailyDone = (world) => {
  const key = String(dailyNumberOf(utcDayOf(world.now)))

  return apply(world, PLAY.daily(world, { key }))
}

// Follows game.next until it says done, and lists the kinds on the way.
const followNext = (start, most = 40) => {
  const steps = []
  let world = start

  for (let count = 0; count < most; count += 1) {
    const step = viewIn(world).next

    steps.push(step)
    if (step.kind === 'done') break

    world = apply(world, PLAY[step.kind](world, step))
  }

  return { steps, world }
}

// Consecutive repeats count once: three treats in a row are one treat stretch.
const kindsOf = (steps) => {
  return steps.map((step) => step.kind).filter((kind, index, kinds) => kind !== kinds[index - 1])
}

const firstSession = () => {
  const start = demoStartOf({ care: {}, now: NOON })
  const pets = petsOn(1)
  const game = visitIn({ ...start, pets, now: NOON })

  return followNext({ game, care: start.care, pets, now: NOON })
}

describe('game.next', () => {
  const { steps, world } = firstSession()

  // A tester lost interest at minute 4 on chores in a row: after the first lesson the fun steps
  // come first (the guess, the ladder the first round opened, the walk), then the treats.
  it('runs the first session: a pet quiz, a plan round, a lesson, then the fun, then treats', () => {
    expect(kindsOf(steps).slice(0, 8))
      .toEqual(['petQuiz', 'plan', 'lesson', 'guess', 'ladder', 'daily', 'walk', 'treat'])

    expect(steps.at(-1).kind).toBe('done')
  })

  it('starts with a pet asking the player to read two faces, then a plan round', () => {
    expect(steps[0]).toMatchObject({ kind: 'petQuiz', line: 'OAK wants a quiz.' })
    expect(steps[1]).toMatchObject({ kind: 'plan', line: 'Beat the plan: 30 seconds.' })
  })

  it('offers one plan round a day after the first, after the guess, with the running score', () => {
    const tomorrow = { ...world, now: NOON + DAY, pets: petsOn(2) }
    const { steps: next } = followNext(tomorrow)
    const plan = next.filter((step) => step.kind === 'plan')
    const indexOf = (kind) => next.findIndex((step) => step.kind === kind)

    expect(plan).toHaveLength(1)
    expect(plan[0].line).toMatch(/^Beat the plan\. You \d+, the plan \d+\.$/)
    expect(indexOf('plan')).toBeGreaterThan(indexOf('guess'))
    expect(indexOf('plan')).toBeLessThan(indexOf('walk'))
  })

  it('gives treats only when they reach a look, never one at a time to use them up', () => {
    const treats = steps.filter((step) => step.kind === 'treat')
    const reachesALook = (step) => /^Give \w+ \d+ more treats? for its next look\.$/.test(step.line)

    expect(treats.length).toBeGreaterThan(0)
    expect(treats.every(reachesALook)).toBe(true)
  })

  it('offers the walk only once the three goals are done, as a bonus', () => {
    const walk = steps.findIndex((step) => step.kind === 'walk')
    const goals = ['petQuiz', 'lesson', 'guess'].map((kind) => {
      return steps.findIndex((step) => step.kind === kind)
    })

    const isBeforeWalk = (index) => index >= 0 && index < walk

    expect(goals.every(isBeforeWalk)).toBe(true)

    // Day 1 still has open lessons, so the walk does not say "Goals done".
    expect(steps[walk].line).toMatch(/^Bonus: walk \w+\.$/)
  })

  it('never sends the player to a pet that likely can\'t be sold', () => {
    const start = demoStartOf({ care: {}, now: NOON })
    const marked = [...petsOn(1).values()].map((pet) => ({ ...pet, cantSell: true }))
    const pets = new Map(marked.map((pet) => [pet.address, pet]))
    const game = visitIn({ ...start, pets, now: NOON })
    const { steps } = followNext({ game, care: start.care, pets, now: NOON })

    expect(steps.filter((step) => step.mint !== null)).toEqual([])
  })

  describe('the shop step, once the treats in hand buy a thing', () => {
    const full = { ...newPetGame(), treatDay: utcDayOf(NOON), treatsToday: 5 }
    const pets = Object.fromEntries([...world.pets.keys()].map((mint) => [mint, full]))
    const SMALL = ['ball', 'flowers', 'puddle', 'mushrooms', 'tree', 'swing', 'campfire', 'tent']
    const richWith = (treats, things) => {
      return { ...world, game: { ...world.game, treats, pets, things, shopSeenDay: null } }
    }

    it('says what the treats are saving up for', () => {
      expect(viewIn(richWith(20, [])).next).toEqual({
        kind: 'thing',
        mint: null,
        key: 'ball',
        line: 'Saving for the tree: 20 of 22 treats.'
      })

      expect(viewIn(richWith(144, [...SMALL, 'slide'])).next).toMatchObject({
        key: 'rainbow',
        line: 'Saving for the treehouse: 144 of 300 treats.'
      })
    })

    it('says the treats are there once they reach all things left, never asks to buy', () => {
      const allButBalloon = [...SMALL, 'slide', 'rainbow', 'treehouse', 'fountain']
      const lines = [
        viewIn(richWith(20, [])).next.line,
        viewIn(richWith(144, [...SMALL, 'slide'])).next.line,
        viewIn(richWith(520, allButBalloon)).next.line
      ]

      expect(lines[2]).toBe('You have the treats for the hot-air balloon.')
      expect(lines.join(' ')).not.toMatch(/buy|get it|go to|\d+ of \d+ treats\.$/i)
    })

    it('leaves Next alone while the cheapest thing is out of reach', () => {
      expect(viewIn(richWith(150, [...SMALL, 'slide', 'rainbow'])).next.kind).not.toBe('thing')
    })
  })

  // The month ladder: once a day, a month open and not cleared, by number only.
  it('leads to the open ladder month once a day, before the shop, by its number only', () => {
    const full = { ...newPetGame(), treatDay: utcDayOf(NOON), treatsToday: 5 }
    const pets = Object.fromEntries([...world.pets.keys()].map((mint) => [mint, full]))
    const ladder = { from: dayNumberOf(utcDayOf(NOON)) - 1, months: {} }
    const plan = { ...world.game.plan, rounds: 1, ladder }
    const today = { ...world.game.today, day: utcDayOf(NOON), plan: true }
    const book = {
      ...world.game,
      treats: 20,
      pets,
      things: [],
      plan,
      today,
      ladderSeenDay: null,
      shopSeenDay: null
    }

    const rich = { ...world, game: book }
    const cleared = finishLadderIn(rich, 'A', 'climb', { paid: 1, planPaid: 1.1, fed: 2 })
    const afterClear = { ...rich, game: { ...cleared.game, ladderSeenDay: null } }
    const seen = { ...rich, game: seeLadderIn(rich).game }

    expect(viewIn(rich).next).toEqual({
      kind: 'ladder',
      mint: null,
      key: 'climb',
      line: 'Month 1 of the ladder is still open.'
    })

    expect(viewIn(afterClear).next).toMatchObject({ kind: 'ladder', key: 'crash' })
    expect(viewIn(afterClear).next.line).toBe('New month: Month 2 of the ladder.')
    expect(viewIn(seen).next.kind).toBe('thing')
    expect(viewIn({ ...rich, game: cleared.game }).next.kind).toBe('thing')
  })

  it('leads to the second ladder once no month of the first waits, numbered on from 7', () => {
    const full = { ...newPetGame(), treatDay: utcDayOf(NOON), treatsToday: 5 }
    const pets = Object.fromEntries([...world.pets.keys()].map((mint) => [mint, full]))
    const cleared = { plays: 1, cleared: true, best: { edge: 0.05, paid: 1, planPaid: 1.05 } }
    const dayNumber = dayNumberOf(utcDayOf(NOON))
    const months = Object.fromEntries(LADDER.map((month) => [month.key, cleared]))
    const ladder = { from: dayNumber - 10, months }
    const ladderTwo = { from: dayNumber - 1, months: { [LADDER_TWO[0].key]: cleared } }
    const plan = { ...world.game.plan, rounds: 1, ladder, ladderTwo }
    const today = { ...world.game.today, day: utcDayOf(NOON), plan: true }
    const book = { ...world.game, pets, plan, today, ladderSeenDay: null, shopSeenDay: null }
    const firstOpen = { ...plan, ladder: { ...ladder, months: {} } }
    const both = { ...world, game: { ...book, plan: firstOpen } }

    expect(viewIn({ ...world, game: book }).next).toEqual({
      kind: 'ladder',
      mint: null,
      key: LADDER_TWO[1].key,
      line: 'New month: Month 8 of the ladder.'
    })

    expect(viewIn(both).next).toMatchObject({ kind: 'ladder', key: LADDER[0].key })
  })

  // A tester saw "You have the treats for a ball." stay on Next until a buy, blocking the end,
  // and the tester got the shop on Next every day.
  it('leads to the shop at most once in 3 days, after the player opened it or bought', () => {
    const full = { ...newPetGame(), treatDay: utcDayOf(NOON), treatsToday: 5 }
    const pets = Object.fromEntries([...world.pets.keys()].map((mint) => [mint, full]))
    const book = { ...world.game, treats: 20, pets, things: [], shopSeenDay: null }
    const rich = { ...world, game: book }
    const seen = { ...rich, game: seeShopIn(rich).game }

    expect(seen.game.shopSeenDay).toBe(utcDayOf(NOON))
    expect(viewIn(seen).next.kind).not.toBe('thing')
    const seenAgo = (days) => ({ ...rich, game: { ...rich.game, shopSeenDay: dayAgo(days) } })
    const dayAgo = (days) => utcDayOf(NOON - days * DAY)
    const bought = buyThingIn(rich, 'ball').game

    expect(viewIn(seenAgo(1)).next.kind).not.toBe('thing')
    expect(viewIn(seenAgo(2)).next.kind).not.toBe('thing')
    expect(viewIn(seenAgo(3)).next.kind).toBe('thing')
    expect(bought.shopSeenDay).toBe(utcDayOf(NOON))
    expect(viewIn({ ...rich, game: bought }).next.kind).not.toBe('thing')
  })

  it('names the lesson, the pet and how many treats to go', () => {
    const lesson = steps.find((step) => step.kind === 'lesson')
    const treat = steps.find((step) => step.kind === 'treat')

    expect(lesson).toMatchObject({
      key: 'mood',
      line: 'Next lesson: Mood. Up to 3 treats.'
    })

    expect(treat.line).toBe('Give OAK 1 more treat for its next look.')
  })

  it('ends the day saying what waits tomorrow', () => {
    expect(steps.at(-1).line).toMatch(/^All done for today\. Tomorrow .+\.$/)
    expect(viewIn(world).tomorrow.map((item) => item.kind))
      .toEqual(['guess', 'jar', 'thing', 'lesson'])
  })

  // A tester saw "All done for today" on day 1 with Average price open and not done.
  it('offers two more lessons as a bonus once the goals are done, before saying all done', () => {
    const isBonus = (step) => step.kind === 'lesson' && step.line.startsWith('Goals done.')
    const bonus = steps.filter(isBonus)
    const walkAt = steps.findIndex((step) => step.kind === 'walk')

    expect(bonus).toHaveLength(2)
    expect(bonus[0].line).toMatch(/^Goals done\. Bonus: the .+ lesson\.$/)
    expect(steps.indexOf(bonus[0])).toBeGreaterThan(walkAt)
  })

  // With no locks a lesson is always open: a reviewer's Next offered "Bonus: the X lesson" 20
  // times on day one and never said the day was done.
  it('leads to three new lessons a day at most, then says all done and names the next one', () => {
    const lessonKeys = steps.filter((step) => step.kind === 'lesson').map((step) => step.key)
    const view = viewIn(world)
    const promised = view.tomorrow.find((item) => item.kind === 'lesson')

    expect(lessonKeys).toEqual(['mood', 'average', 'pools'])
    expect(view.school.doneKeys).toEqual(['mood', 'average', 'pools'])
    expect(view.next.kind).toBe('done')
    expect(promised).toEqual({ kind: 'lesson', mint: null, line: 'Your next lesson: Trims.' })
  })

  it('goes on round the units the day after, three more', () => {
    const tomorrow = { ...world, now: NOON + DAY, pets: calmPetsOn(2) }
    const next = followNext(tomorrow)
    const lessonKeys = next.steps.filter((step) => step.kind === 'lesson').map((step) => step.key)

    expect(lessonKeys).toEqual(['trims', 'comebacks', 'slippage'])
    expect(next.steps.at(-1).kind).toBe('done')
  })

  it('says "Goals done" on the walk once the day\'s three lessons are taken', () => {
    const day = utcDayOf(NOON + DAY)
    const taken = Object.fromEntries(['trims', 'comebacks', 'slippage'].map((key) => {
      return [key, { days: 1, firstDay: day, lastDay: day, perfect: true }]
    }))

    const school = { ...world.game.school, lessons: { ...world.game.school.lessons, ...taken } }
    const tomorrow = { ...world, game: { ...world.game, school }, now: NOON + DAY }
    const next = followNext({ ...tomorrow, pets: calmPetsOn(2) })
    const walk = next.steps.find((step) => step.kind === 'walk')

    expect(next.steps.some((step) => step.kind === 'lesson')).toBe(false)
    expect(walk.line).toMatch(/^Goals done\. Bonus: walk \w+\.$/)
    expect(next.steps.at(-1).kind).toBe('done')
  })

  it('walks the pet walked longest ago', () => {
    const tomorrow = { ...world, now: NOON + DAY, pets: petsOn(2) }
    const walks = followNext(tomorrow).steps.filter((step) => step.kind === 'walk')
    const walkedYesterday = steps.find((step) => step.kind === 'walk').mint

    expect(walks[0].mint).not.toBe(walkedYesterday)
  })

  it('makes the daily quiz the learn goal once all 21 lessons are done', () => {
    const lessons = Object.fromEntries(LESSON_KEYS.map((key) => {
      return [key, { days: 1, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true }]
    }))

    const school = { ...newGameBook().school, lessons }
    const game = { ...newGameBook(), school, today: { ...newGameBook().today } }
    const done = followNext({ game, care: {}, pets: calmPetsOn(1), now: NOON })
    const quiz = done.steps.find((step) => step.kind === 'quiz')

    expect(done.steps.some((step) => step.kind === 'lesson')).toBe(false)
    expect(quiz.line).toBe(
      'All 21 lessons done. The daily quiz is your learn goal now. Up to 3 treats.'
    )
  })

  // Every lesson done, Mood longest ago and on 1 day only: its next star is the second.
  it('offers practice once the day\'s quiz is played and learn is still open', () => {
    const practiced = Object.fromEntries(LESSON_KEYS.map((key) => {
      return [key, { days: 3, firstDay: '2026-11-02', lastDay: '2026-11-05', perfect: true }]
    }))

    const mood = { days: 1, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true }
    const lessons = { ...practiced, mood }

    const day = utcDayOf(NOON)
    const school = { ...newGameBook().school, lessons, quizDay: day }
    const today = { ...newGameBook().today, day, care: true, plan: true }
    const game = { ...newGameBook(), school, today }
    const world = { game, care: {}, pets: calmPetsOn(1), now: NOON }
    const step = viewIn(world).next

    expect(step).toEqual({
      kind: 'practice',
      mint: null,
      key: 'mood',
      line: 'Practice: Mood. Stars come from coming back: day 2 of 3.'
    })

    const after = apply(world, PLAY.practice(world, step))

    expect(after.game.today.learn).toBe(true)
    expect(after.game.treats).toBe(1)
    expect(viewIn(after).next.kind).not.toBe('practice')
  })

  it('offers practice every day once nothing new is left, for one round, paid or not', () => {
    const practiced = Object.fromEntries(LESSON_KEYS.map((key) => {
      return [key, { days: 3, firstDay: '2026-11-02', lastDay: '2026-11-05', perfect: true }]
    }))

    const mood = { days: 1, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true }
    const lessons = { ...practiced, mood }

    const day = utcDayOf(NOON)
    const school = { ...newGameBook().school, lessons, quizDay: day }
    const today = { ...newGameBook().today, day, care: true, learn: true, plan: true }
    const game = { ...newGameBook(), school: { ...school, practiceDay: day }, today }
    const world = { game, care: {}, pets: petsOn(1), now: NOON }
    const view = viewIn(world)

    expect(view.school.practice).toMatchObject({ paysToday: false, doneToday: false })
    expect(view.next).toMatchObject({ kind: 'practice', key: 'mood' })

    const after = apply(world, PLAY.practice(world, view.next))

    expect(after.game.treats).toBe(0)
    expect(after.game.school.practicedDay).toBe(day)
    expect(viewIn(after).school.practice.doneToday).toBe(true)
    expect(viewIn(after).next.kind).not.toBe('practice')
  })

  it('leads with treats once a day: after the first treat given, they wait in the sheet', () => {
    expect(steps.filter((step) => step.kind === 'treat')).toHaveLength(1)

    const treated = steps.findIndex((step) => step.kind === 'treat')

    expect(steps.slice(treated + 1).some((step) => step.kind === 'treat')).toBe(false)
  })

  // The tester was sent to treats while MRKT's check-up waited.
  it('leads to an open check-up before treats', () => {
    const start = demoStartOf({ care: {}, now: NOON })
    const pets = petsOn(1)
    const game = visitIn({ ...start, pets, now: NOON })
    const mrkt = [...pets.values()].find((pet) => pet.symbol === 'MRKT').address
    const checkups = new Set([mrkt])
    const { steps: kinds } = followNext({ game, care: start.care, pets, now: NOON, checkups })
    const indexOf = (kind) => kinds.findIndex((step) => step.kind === kind)

    expect(indexOf('checkup')).toBeGreaterThan(-1)
    expect(indexOf('checkup')).toBeLessThan(indexOf('treat'))
  })

  // Every lesson is open from the first day, so "no lesson left" comes only after all 21.
  // Practice follows the day's lesson instead, and never repeats the lesson just played.
  it('offers practice once the day\'s lesson is done, of a lesson from another day', () => {
    const day = utcDayOf(NOON)
    const mood = { days: 1, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true }
    const today = { days: 1, firstDay: day, lastDay: day, perfect: true }
    const worldWith = (lessons) => {
      const school = { ...newGameBook().school, lessons, quizDay: day }
      const goals = { ...newGameBook().today, day, care: true, learn: true, plan: true }
      const game = { ...newGameBook(), school, today: goals }

      return { game, care: {}, pets: calmPetsOn(1), now: NOON }
    }

    const kindsOf = (lessons) => followNext(worldWith(lessons)).steps.map((step) => step.kind)
    const first = viewIn(worldWith({ mood, average: today })).next

    expect(first).toMatchObject({ kind: 'practice', key: 'mood' })
    expect(kindsOf({ average: today })).not.toContain('practice')
  })

  it('offers no practice while the quiz still pays or a lesson is open', () => {
    const mood = { days: 1, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true }
    const day = utcDayOf(NOON)
    const school = { ...newGameBook().school, lessons: { mood } }
    const today = { ...newGameBook().today, day, care: true }
    const game = { ...newGameBook(), school, today }
    const world = { game, care: {}, pets: petsOn(1), now: NOON }

    expect(viewIn(world).next.kind).not.toBe('practice')
  })
})

describe('game.next after the day\'s news', () => {
  const day = utcDayOf(NOON)
  const long = (days) => ({ days, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true })
  const OTHERS = LESSON_KEYS.filter((key) => !['pools', 'dips', 'chasing'].includes(key))

  const worldWith = ({ lessons, change = () => ({}), practicedDay = null, learn = false }) => {
    const school = { ...newGameBook().school, lessons, practicedDay, quizDay: day }
    const today = { ...newGameBook().today, day, care: true, plan: true, learn }
    const game = { ...newGameBook(), school, today }
    const calm = [...calmPetsOn(1).values()].map((pet) => ({ ...pet, ...change(pet) }))
    const pets = new Map(calm.map((pet) => [pet.address, pet]))

    return { game, care: {}, pets, now: NOON }
  }

  const done = Object.fromEntries(OTHERS.map((key) => [key, long(3)]))
  const due = long(2)
  const mrkt = (pet) => (pet.symbol === 'MRKT' ? { conditions: ['thin'] } : {})
  const fall = (pet) => (pet.symbol === 'FALL' ? { move24h: -12 } : {})
  const sunny = (pet) => (pet.symbol === 'SUNNY' ? { move24h: 31 } : {})

  it('starts a new player on the first lesson, whatever the news', () => {
    const world = worldWith({ lessons: {}, change: mrkt })

    expect(viewIn(world).next).toMatchObject({ kind: 'lesson', key: 'mood', mint: null })
  })

  it('sends the player to the lesson the news is about, and says why', () => {
    const world = worldWith({ lessons: done, change: mrkt })
    const mint = [...world.pets.values()].find((pet) => pet.symbol === 'MRKT').address

    expect(viewIn(world).next).toEqual({
      kind: 'lesson',
      mint,
      key: 'pools',
      about: mint,
      line: 'MRKT\'s pools are draining. Today: Pools.'
    })
  })

  it('keeps a cue that names the check-up\'s answer back while that check-up is open', () => {
    const both = (pet) => ({ ...mrkt(pet), ...fall(pet) })
    const world = worldWith({ lessons: { ...done, dips: due }, change: both })
    const checkupsOf = (symbol) => {
      const pets = [...world.pets.values()].filter((pet) => pet.symbol === symbol)

      return new Set(pets.map((pet) => pet.address))
    }

    const nextWith = (checkups) => {
      return gameViewOf({ ...world, askable: askableIn(world), checkups }).next
    }

    expect(nextWith(new Set()).key).toBe('pools')
    expect(nextWith(checkupsOf('MRKT')).line).toBe('FALL fell 12% in a day. Practice: Dips.')
    const onlyFall = worldWith({ lessons: { ...done, dips: due }, change: fall })
    const fallOpen = gameViewOf({
      ...onlyFall,
      askable: askableIn(onlyFall),
      checkups: checkupsOf('FALL')
    })

    expect(fallOpen.next.line).toBe('FALL fell 12% in a day. Practice: Dips.')
  })

  it('offers its practice once the lesson is done, while a round today earns a star', () => {
    const lessons = { ...done, dips: due, chasing: due, pools: long(10) }
    const dips = viewIn(worldWith({ lessons, change: fall })).next
    const chasing = viewIn(worldWith({ lessons, change: sunny })).next
    const allStars = viewIn(worldWith({ lessons, change: mrkt })).next
    const practiced = viewIn(worldWith({ lessons, change: fall, practicedDay: day })).next

    expect(dips).toMatchObject({
      kind: 'practice',
      key: 'dips',
      line: 'FALL fell 12% in a day. Practice: Dips.'
    })

    expect(chasing.line).toBe('SUNNY rose 31% in a day. Practice: Chasing.')
    expect(allStars.key).not.toBe('pools')
    expect(practiced.kind).not.toBe('practice')
  })

  // The tester's Next led to Dips practice on 7 of 11 days, and on falls of 33% to 54%.
  it('sends a crash to Comebacks, never to Dips', () => {
    const crash = (pet) => (pet.symbol === 'FALL' ? { move24h: -40 } : {})
    const lessons = { ...done, dips: due, comebacks: due }

    expect(viewIn(worldWith({ lessons, change: crash })).next).toMatchObject({
      kind: 'practice',
      key: 'comebacks',
      line: 'FALL crashed 40% in a day. Practice: Comebacks.'
    })
  })

  it('leads to a news practice only when a round today earns a star, never two days running', () => {
    const yesterday = utcDayOf(NOON - DAY)
    const notDue = { ...done, dips: long(1) }
    const playedYesterday = { ...done, dips: { ...due, days: 2, lastDay: yesterday } }

    expect(viewIn(worldWith({ lessons: notDue, change: fall })).next.key).not.toBe('dips')
    expect(viewIn(worldWith({ lessons: playedYesterday, change: fall })).next.key).not.toBe('dips')
  })

  it('follows the news only once its lesson is open, and only while the learn goal waits', () => {
    const fresh = viewIn(worldWith({ lessons: {}, change: mrkt })).next
    const learned = viewIn(worldWith({ lessons: done, change: mrkt, learn: true })).next

    expect(fresh.line).not.toMatch(/draining/)
    expect(learned.line).not.toMatch(/draining/)
  })
})

// The tester's Next said "FALL fell 55% in a day. Today: Dips." and the round opened on GLUM's
// idea card: the right pet on only 5 of 12 sample days.
describe('game.next after the news on every sample day', () => {
  const CUE_KEYS = ['pools', 'dips', 'chasing', 'comebacks']
  const OTHERS = LESSON_KEYS.filter((key) => !CUE_KEYS.includes(key))
  const long = (days) => ({ days, firstDay: '2026-11-01', lastDay: '2026-11-01', perfect: true })
  const done = Object.fromEntries(OTHERS.map((key) => [key, long(3)]))
  const cueDone = Object.fromEntries(CUE_KEYS.map((key) => [key, long(2)]))

  const stepOn = (sampleDay, lessons) => {
    const now = NOON + (sampleDay - 1) * DAY
    const day = utcDayOf(now)
    const full = [...petsOn(sampleDay).values()]
    const pets = new Map(full.map((pet) => [pet.address, lightPetOf(pet)]))
    const school = { ...newGameBook().school, lessons, quizDay: day }
    const today = { ...newGameBook().today, day, care: true, plan: true }
    const game = { ...newGameBook(), school, today }
    const view = gameViewOf({ game, care: {}, pets, now, teachers: newsTeachersOf(full, day) })

    return { step: view.next, full, day }
  }

  const DAYS = Array.from({ length: 12 }, (_, index) => index + 1)

  const teacherOf = ({ step, full, day }) => {
    const build = step.kind === 'practice' ? practiceLessonOf : lessonOf

    return build(step.key, full, day, 0, {}, { about: step.about }).teacher
  }

  const isNews = ({ step }) => Boolean(step.about)

  const allStars = { pools: long(10), chasing: long(10) }

  const CASES = [
    { name: 'news lesson', kind: 'lesson', lessons: done },
    { name: 'news practice', kind: 'practice', lessons: { ...done, ...cueDone } },
    { name: 'Dips or Comebacks lesson', kind: 'lesson', lessons: { ...done, ...allStars } },
    {
      name: 'Dips or Comebacks practice',
      kind: 'practice',
      lessons: { ...done, ...allStars, dips: long(2), comebacks: long(2) }
    }
  ]

  for (const { name, kind, lessons } of CASES) {
    it(`opens a ${ name } on the pet it names, on sample days 1 to 12`, () => {
      const steps = DAYS.map((sampleDay) => stepOn(sampleDay, lessons)).filter(isNews)

      expect(steps).toHaveLength(DAYS.length)

      for (const found of steps) {
        const teacher = teacherOf(found)

        expect(found.step.kind).toBe(kind)
        expect(teacher.mint).toBe(found.step.about)
        expect(found.step.line.startsWith(teacher.name)).toBe(true)
      }
    })
  }
})

describe('game.next with a check-up open', () => {
  const day = utcDayOf(NOON)
  const lessons = Object.fromEntries(LESSON_KEYS.map((key) => [key, { days: 10, perfect: true }]))
  const goals = { ...newGameBook().today, day, care: true, learn: true, guess: true, plan: true }

  const worldOf = (checkups) => {
    const school = { ...newGameBook().school, lessons, quizDay: day, practicedDay: day }
    const game = { ...newGameBook(), school, today: goals }

    return { game, care: {}, pets: calmPetsOn(1), now: NOON, checkups }
  }

  const mrkt = [...calmPetsOn(1).values()].find((pet) => pet.symbol === 'MRKT').address

  // The tester saw "All done for today" while the header said "3 need a look".
  it('leads to it before the walk and before saying all done', () => {
    const view = gameViewOf(worldOf(new Set([mrkt])))

    expect(view.next).toEqual({
      kind: 'checkup',
      mint: mrkt,
      key: null,
      line: 'MRKT wants a check-up.'
    })
  })

  it('moves on once it is answered', () => {
    const world = worldOf(new Set([mrkt]))
    const answered = answerCheckupIn(world, mrkt, { right: true })
    const after = gameViewOf({ ...world, care: answered.care }).next

    expect(after.kind).not.toBe('checkup')
    expect(gameViewOf(worldOf(new Set())).next.kind).not.toBe('checkup')
  })

  // A tester: closing a step and pressing Next reopened the same step, so nothing could be
  // skipped. "Later" sends it to the end of today's list, and it comes back after the others.
  it('puts a step off with "later": Next moves on, and it comes back after the others', () => {
    const world = worldOf(new Set([mrkt]))
    const first = gameViewOf(world).next
    const putOff = { ...world, game: laterStepIn(world, first).game }
    const { steps } = followNext(putOff)
    const isFirst = (step) => step.kind === first.kind && step.mint === first.mint

    expect(first).toMatchObject({ kind: 'checkup', mint: mrkt })
    expect(steps[0]).not.toMatchObject({ kind: 'checkup', mint: mrkt })
    expect(steps.filter(isFirst)).toHaveLength(1)
    expect(steps.at(-2)).toMatchObject({ kind: 'checkup', mint: mrkt })
    expect(steps.at(-1).kind).toBe('done')
    expect(laterStepIn(world, { kind: 'done', mint: null, key: null }).change.ok).toBe(false)

    expect(todayIn(putOff.game, utcDayOf(NOON + DAY)).later).toEqual([])
  })

  it('brings a step put off twice back after one put off once', () => {
    const world = withDailyDone(worldOf(new Set([mrkt])))
    const nextIn = (here) => gameViewOf(here).next
    const later = (here) => ({ ...here, game: laterStepIn(here, nextIn(here)).game })
    const once = later(world)
    const twice = later(once)
    const thrice = later(twice)

    expect(nextIn(once).kind).toBe('walk')
    expect(nextIn(twice)).toEqual(nextIn(world))
    expect(nextIn(thrice)).toEqual(nextIn(once))
    expect(thrice.game.today.later).toHaveLength(2)
  })

  it('says "Goals done" before a walk only when no check-up or lesson waits', () => {
    const world = worldOf(new Set([mrkt]))
    const putOff = { ...world, game: laterStepIn(world, gameViewOf(world).next).game }
    const { steps } = followNext(putOff)
    const checkupAt = steps.findIndex((step) => step.kind === 'checkup')
    const isWalk = (step) => step.kind === 'walk'
    const walksBefore = steps.slice(0, checkupAt).filter(isWalk)
    const walksAfter = steps.slice(checkupAt).filter(isWalk)

    expect(walksBefore.length).toBeGreaterThan(0)
    expect(walksBefore.every((step) => /^Bonus: walk \w+\.$/.test(step.line))).toBe(true)
    expect(walksAfter.every((step) => step.line.startsWith('Goals done.'))).toBe(true)
  })
})

describe('game.next with a meal due', () => {
  const pets = petsOn(1)
  const [first, second] = [...pets.keys()]
  const plan = { due: true, paused: false, nextAt: NOON, amountUsd: 5 }

  const nextWith = (plans) => {
    const world = { game: newGameBook(), care: {}, pets, now: NOON }

    return gameViewOf({ ...world, meals: { due: [], plans } }).next
  }

  it('asks for the meal as care, right after the first plan round, never for a paused plan', () => {
    const symbol = pets.get(second).symbol
    const step = nextWith({ [first]: { ...plan, paused: true }, [second]: plan })

    // The first session still starts with the pet's question and the first plan round.
    expect(step.kind).toBe(nextWith({}).kind)

    const done = { ...newGameBook().today, day: utcDayOf(NOON), care: true }
    const rounds = { ...newGameBook().plan, rounds: 1 }
    const played = { ...newGameBook(), today: done, plan: rounds }
    const world = { game: played, care: {}, pets, now: NOON, meals: { due: [], plans: {} } }
    const nextFor = (secondPlan) => {
      return gameViewOf({ ...world, meals: { due: [], plans: { [second]: secondPlan } } }).next
    }

    const due = nextFor(plan)
    const paused = nextFor({ ...plan, paused: true })

    const line = `${ symbol }'s meal is due.`

    expect(due).toEqual({ kind: 'meal', mint: second, key: null, line })
    expect(paused.kind).not.toBe('meal')
  })
})

describe('game.next with a basket meal due', () => {
  const pets = petsOn(1)
  const done = { ...newGameBook().today, day: utcDayOf(NOON), care: true }
  const played = { ...newGameBook(), today: done, plan: { ...newGameBook().plan, rounds: 1 } }
  const world = { game: played, care: {}, pets, now: NOON }

  const nextWith = (basket) => gameViewOf({ ...world, meals: { due: [], plans: {}, basket } }).next

  it('offers the basket meal as one step, and nothing when it is not due', () => {
    const due = nextWith({ due: true, usd: 10, count: 5 })

    expect(due).toEqual({
      kind: 'basket',
      mint: null,
      key: null,
      line: 'Basket meal: $10 across 5 pets.'
    })

    expect(nextWith({ due: false, usd: 10, count: 5 }).kind).not.toBe('basket')
    expect(nextWith(null).kind).not.toBe('basket')
  })

  it('can be put off with Later like any step', () => {
    const step = nextWith({ due: true, usd: 10, count: 5 })
    const later = laterStepIn({ ...world }, step).game
    const after = gameViewOf({
      ...world,
      game: later,
      meals: { due: [], plans: {}, basket: { due: true, usd: 10, count: 5 } }
    }).next

    expect(after.kind).not.toBe('basket')
  })
})

describe('game.next with the mood question', () => {
  const pets = petsOn(1)
  const done = { ...newGameBook().today, day: utcDayOf(NOON), care: true }
  const played = { ...newGameBook(), today: done, plan: { ...newGameBook().plan, rounds: 1 } }
  const world = { game: played, care: {}, pets, now: NOON, realNow: NOON }

  // Every other step put off, so the list shows where the frog's step is.
  const stepsOf = (settings) => {
    const steps = []
    let game = settings.game

    for (let index = 0; index < 30; index += 1) {
      const next = gameViewOf({ ...settings, game }).next
      if (!next || next.kind === 'done' || steps.some((step) => step.kind === next.kind)) break

      steps.push(next)
      game = laterStepIn({ ...settings, game }, next).game
    }

    return steps
  }

  it('offers the question once the habitat has it, with its line', () => {
    const frog = stepsOf({ ...world, frogAsks: true }).find((step) => step.kind === 'frog')

    expect(frog).toEqual({ kind: 'frog', mint: null, key: null, line: 'Mood question: one tap.' })
    expect(stepsOf(world).some((step) => step.kind === 'frog')).toBe(false)
  })

  it('comes after the day\'s goals and play', () => {
    const kinds = stepsOf({ ...world, frogAsks: true }).map((step) => step.kind)
    const at = kinds.indexOf('frog')

    expect(at).toBeGreaterThan(-1)
    expect(kinds.slice(at + 1).every((kind) => ['thing', 'share', 'lesson'].includes(kind)))
      .toBe(true)
  })

  it('is done for the day once answered', () => {
    const answered = { ...played, frogQuizDay: utcDayOf(NOON) }
    const steps = stepsOf({ ...world, game: answered, frogAsks: true })

    expect(steps.some((step) => step.kind === 'frog')).toBe(false)
  })
})

describe('game.tomorrow', () => {
  it('says how many goals until the jar before it is packed', () => {
    const pets = petsOn(1)
    const world = { game: newGameBook(), care: {}, pets, now: NOON }
    const jar = viewIn(world).tomorrow.find((item) => item.kind === 'jar')

    expect(jar).toEqual({ kind: 'jar', mint: null, line: '3 goals to go: the jar opens tomorrow.' })
  })

  it('lists the jar with its treats once packed, and each guess that settles', () => {
    const { world } = firstSession()
    const items = viewIn(world).tomorrow
    const lines = items.map((item) => item.line)

    expect(lines).toContain('The treat jar opens: 5 treats.')
    expect(lines.some((line) => /^\w+'s guess settles\.$/.test(line))).toBe(true)
  })

  it('lists a planned meal due tomorrow, never a paused one (a ghost\'s)', () => {
    const pets = petsOn(1)
    const [first, second] = [...pets.keys()]
    const plan = { due: false, paused: false, nextAt: NOON + DAY, amountUsd: 5 }
    const plans = { [first]: plan, [second]: { ...plan, paused: true } }
    const world = { game: newGameBook(), care: {}, pets, now: NOON }
    const meals = gameViewOf({ ...world, meals: { due: [], plans } }).tomorrow
      .filter((item) => item.kind === 'meal')

    expect(meals.map((item) => item.mint)).toEqual([first])
  })

  it('says how many treats the next thing still takes', () => {
    const game = { ...newGameBook(), treats: 10, things: ['ball', 'flowers', 'puddle'] }
    const items = viewIn({ game, care: {}, pets: petsOn(1), now: NOON }).tomorrow

    expect(items.find((item) => item.kind === 'thing'))
      .toEqual({ kind: 'thing', mint: null, line: '8 more treats: mushrooms.' })
  })

  it('never says a unit opens tomorrow: every unit is open from the start', () => {
    const today = utcDayOf(NOON)
    const firstTwo = LESSONS.filter((lesson) => lesson.unit <= 2).map((lesson) => lesson.key)

    const lessons = Object.fromEntries(firstTwo.map((key) => {
      return [key, { days: 1, firstDay: today, lastDay: today, perfect: true }]
    }))

    const game = { ...newGameBook(), school: { ...newGameBook().school, lessons } }
    const view = viewIn({ game, care: {}, pets: petsOn(1), now: NOON })

    expect(view.tomorrow.map((item) => item.kind)).not.toContain('unit')
    expect(view.school.path.every((unit) => !('locked' in unit))).toBe(true)
  })
})

// The tester's Next led to Dips on 7 of 11 days (a lesson, then practice), even on falls of
// 33% to 54%, which the game's own rule calls a crash.
describe('game.next over 14 sample days', () => {
  const START = Date.UTC(2026, 11, 1, 12)

  const playDays = () => {
    const start = demoStartOf({ care: {}, now: START })
    let world = { game: start.game, care: start.care }
    const offered = []

    for (let sampleDay = 1; sampleDay <= 14; sampleDay += 1) {
      const now = START + (sampleDay - 1) * DAY
      const day = utcDayOf(now)
      const full = [...petsOn(sampleDay).values()]
      const fullOf = new Map(full.map((pet) => [pet.address, pet]))
      const pets = new Map(full.map((pet) => [pet.address, lightPetOf(pet)]))
      const hasCheckup = (pet) => needsCheckup(pet) && checkupQuizOf({ pet, day }) !== null
      const checkups = new Set(full.filter(hasCheckup).map((pet) => pet.address))
      const teachers = newsTeachersOf(full, day)
      const askable = askingPetsOf({ school: world.game.school, pets: full, day })
      const game = visitIn({ game: world.game, care: world.care, pets, now })

      world = { game, care: world.care, pets, now }

      const play = {
        ...PLAY,
        petQuiz: (here, step) => {
          const pet = fullOf.get(step.mint)
          const { id } = petQuizOf({ school: here.game.school, pet, day, pets: full })

          return answerPetQuizIn(here, step.mint, { right: true, id })
        }
      }

      for (let count = 0; count < 40; count += 1) {
        const view = gameViewOf({ ...world, askable, checkups, teachers })
        const step = view.next
        if (step.kind === 'done') break

        if (['lesson', 'practice'].includes(step.kind)) offered.push({ sampleDay, key: step.key })
        world = { ...world, ...apply(world, play[step.kind](world, step)) }
      }
    }

    return offered
  }

  const offered = playDays()

  it('offers no lesson on more than 3 of 14 days', () => {
    const daysOf = (key) => {
      const rows = offered.filter((row) => row.key === key)

      return new Set(rows.map((row) => row.sampleDay))
    }

    const keys = [...new Set(offered.map((row) => row.key))]
    const isOver = (key) => daysOf(key).size > 3
    const over = keys.filter(isOver).map((key) => `${ key }: ${ [...daysOf(key)] }`)

    expect(over).toEqual([])
  })
})

// The whole sample fortnight as the hook plays it: at most 3 check-ups a day (checkupPicksOf),
// every step Next gives taken, the ladder and the shop only opened.
describe('game.next over the sample fortnight', () => {
  const START = Date.UTC(2026, 11, 1, 12)
  const FUN = ['guess', 'plan', 'ladder', 'walk']
  const CHORES = ['checkup', 'treat', 'thing']

  const playFortnight = () => {
    const start = demoStartOf({ care: {}, now: START })
    let world = { game: start.game, care: start.care }
    const days = []

    for (let sampleDay = 1; sampleDay <= 14; sampleDay += 1) {
      const now = START + (sampleDay - 1) * DAY
      const day = utcDayOf(now)
      const full = [...petsOn(sampleDay).values()]
      const fullOf = new Map(full.map((pet) => [pet.address, pet]))
      const pets = new Map(full.map((pet) => [pet.address, lightPetOf(pet)]))
      const hasCheckup = (pet) => needsCheckup(pet) && checkupQuizOf({ pet, day }) !== null
      const wanting = full.filter(hasCheckup).map((pet) => pet.address)
      const { game: book, care } = world
      const picks = { checkups: wanting, care, game: book, pets: full, day }
      const checkups = checkupPicksOf(picks)
      const teachers = newsTeachersOf(full, day)
      const askable = askingPetsOf({ school: world.game.school, pets: full, day })
      const game = visitIn({ game: world.game, care: world.care, pets, now })
      const steps = []
      const asking = []

      world = { game, care: world.care, pets, now }

      const play = {
        ...PLAY,
        petQuiz: (here, step) => {
          const pet = fullOf.get(step.mint)
          const { id } = petQuizOf({ school: here.game.school, pet, day, pets: full })

          return answerPetQuizIn(here, step.mint, { right: true, id })
        },
        ladder: (here) => ({ game: seeLadderIn(here).game, care: here.care }),
        thing: (here) => ({ game: seeShopIn(here).game, care: here.care })
      }

      for (let count = 0; count < 40; count += 1) {
        const view = gameViewOf({ ...world, askable, checkups, teachers })
        const step = view.next

        steps.push(step)
        asking.push({ care: view.goals.care, askingPet: view.askingPet })
        if (step.kind === 'done') break

        world = { ...world, ...apply(world, play[step.kind](world, step)) }
      }

      days.push({ sampleDay, steps, asking })
    }

    return days
  }

  const days = playFortnight()

  it('never gives two chores in a row while a fun step is still to come that day', () => {
    const isChore = (step) => CHORES.includes(step.kind)
    const isFun = (step) => FUN.includes(step.kind)

    const chainsOf = ({ sampleDay, steps }) => steps.flatMap((step, index) => {
      const pair = index > 0 && isChore(steps[index - 1]) && isChore(step)
      const funLater = steps.slice(index + 1).some(isFun)

      return pair && funLater ? [`day ${ sampleDay }: ${ steps[index - 1].kind }, ${ step.kind }`] : []
    })

    expect(days.flatMap(chainsOf)).toEqual([])
  })

  it('offers the fun steps right after the first lesson and check-up on day 1', () => {
    const [first] = days
    const kinds = first.steps.slice(0, 10).map((step) => step.kind)

    expect(kinds).toEqual([
      'petQuiz',
      'plan',
      'lesson',
      'checkup',
      'guess',
      'ladder',
      'daily',
      'walk',
      'checkup',
      'checkup'
    ])
  })

  it('offers the plan round on another pet each day while another can play', () => {
    const isPlan = (step) => step.kind === 'plan'
    const playedOn = days.map(({ steps }) => steps.find(isPlan)?.mint)
    const isRepeat = (mint, index) => index > 0 && mint && mint === playedOn[index - 1]

    expect(playedOn.filter(Boolean).length).toBeGreaterThan(10)
    expect(new Set(playedOn.filter(Boolean)).size).toBeGreaterThan(5)
    expect(playedOn.filter(isRepeat)).toEqual([])
  })

  it('offers the guess on another pet each day while another can be guessed', () => {
    const isGuess = (step) => step.kind === 'guess'
    const guessedOn = days.map(({ steps }) => steps.find(isGuess)?.mint)
    const isRepeat = (mint, index) => index > 0 && mint && mint === guessedOn[index - 1]
    const repeats = guessedOn.filter(isRepeat)

    expect(guessedOn.filter(Boolean).length).toBeGreaterThan(10)
    expect(repeats).toEqual([])
  })

  it('leads to the shop at most once in 3 days', () => {
    const shopDays = days.filter(({ steps }) => steps.some((step) => step.kind === 'thing'))
    const numbers = shopDays.map(({ sampleDay }) => sampleDay)
    const isTooSoon = (day, index) => index > 0 && day - numbers[index - 1] < 3
    const tooSoon = numbers.filter(isTooSoon)

    expect(numbers.length).toBeGreaterThan(0)
    expect(tooSoon).toEqual([])
  })

  it('puts no "Quiz me?" bubble on a pet once the care goal is done', () => {
    const asks = days.flatMap(({ asking }) => asking)
    const isLate = ({ care, askingPet }) => care && askingPet !== null

    expect(asks.filter(isLate)).toEqual([])
  })

  it('offers the week test on the 7th day of play and the 14th, once each', () => {
    const testDays = days.filter(({ steps }) => steps.some((step) => step.kind === 'weekTest'))

    expect(testDays.map(({ sampleDay }) => sampleDay)).toEqual([7, 14])
  })
})

