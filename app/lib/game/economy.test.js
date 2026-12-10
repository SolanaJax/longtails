import { describe, expect, it } from 'vitest'
import { demoHabitat } from '@/app/lib/demo'
import { DAY } from '@/app/lib/format'
import { newGameBook, petGameIn } from '@/app/lib/game/book'
import { levelOf, LEVEL_STARTS } from '@/app/lib/game/levels'
import {
  answerWalkIn,
  canGuessFor,
  collectGuessIn,
  guessBandFor,
  guessMoveOf,
  guessOutcomeOf,
  finishWalkIn,
  giveTreatIn,
  greetIn,
  guessIn,
  openGiftIn,
  takesTreats,
  treatsLeftFor,
  walkPaysFor
} from '@/app/lib/game/rules'
import { THINGS } from '@/app/lib/game/things'
import { visitIn } from '@/app/lib/game/visit'
import { utcDayOf } from '@/app/lib/pet/care'
import { LESSONS } from '@/app/lib/school/lessons'
import { isLessonDone, isLessonOpen, practicePickOf } from '@/app/lib/school/path'
import { answerPetQuizIn } from '@/app/lib/school/petQuiz'
import {
  finishLessonIn,
  finishPlanIn,
  finishPracticeIn,
  finishQuizIn,
  isQuizOpen
} from '@/app/lib/school/rules'
import { rngOf } from '@/app/lib/seeded'

// The treat economy over 30 sample days, for a careful player and a careless one, through the
// real rules. Treats stay scarce and wanted: a careful player earns about 15 to 20 a day, far
// under what the pets can eat, so feeding is a choice of which pet to grow, and careless play
// earns about 3. `mistakes` are first tries wrong in a lesson round: from 3 it does not pass,
// and a player tries an open lesson at most twice a day. A careful player who saves for the
// shop buys a small thing on day 1 and the rainbow in the third week, and saves past the first
// month for the treehouse, the fountain and the balloon.

const NOON = Date.UTC(2026, 11, 7, 12)

const DAYS = 30

const statesOn = (day) => {
  const habitat = demoHabitat(day)

  return [...habitat.pets, ...habitat.ghosts].map((card) => card.state)
}

const PLAYERS = {
  careful: {
    mistakes: [0, 0, 1],
    quizRight: [3, 2, 3],
    guessOf: (pet, rng, band) => guessOutcomeOf(guessMoveOf(pet), band) ?? 'flat',
    grabbed: 4,
    fed: 6,
    petQuizzes: 3,
    feeds: true,
    practiceMistakes: 0,
    walkRight: () => true
  },
  careless: {
    mistakes: [4, 3, 5],
    quizRight: [1, 0, 2],
    guessOf: (pet, rng) => rng.pick(['up', 'flat', 'down']),
    grabbed: 0,
    fed: 0,
    petQuizzes: 0,
    feeds: false,
    practiceMistakes: 2,
    walkRight: (rng) => rng.next() < 1 / 3
  }
}

const apply = (world, result) => ({ ...world, game: result.game, care: result.care })

// A round with this many first tries wrong, as the screen reports it.
const roundOf = (key, misses) => {
  const missed = Array.from({ length: misses }, (_, index) => `${ key }.miss${ index }`)

  return { mistakes: misses, missed }
}

const TRIES_A_DAY = 2

// Gives treats to the pet closest to its next look first, as a careful player would.
const feedAll = (world, pets) => {
  const day = utcDayOf(world.now)
  const toNextLook = (pet) => {
    const bond = world.care?.[pet.address]?.bond ?? 0
    const level = levelOf(bond).level

    return (LEVEL_STARTS[level] ?? Infinity) - bond
  }

  const order = [...pets].filter(takesTreats).sort((a, b) => toNextLook(a) - toNextLook(b))
  let current = world

  for (const pet of order) {
    const left = () => treatsLeftFor(pet, petGameIn(current.game, pet.address), day)

    while (current.game.treats > 0 && left() > 0) {
      current = apply(current, giveTreatIn(current, pet.address))
    }
  }

  return current
}

const playDay = (start, player, day, rng) => {
  const pets = statesOn(day)
  const petMap = new Map(pets.map((pet) => [pet.address, pet]))
  const now = NOON + (day - 1) * DAY
  const today = utcDayOf(now)
  let world = { ...start, pets: petMap, now }
  const before = world.game.treats

  world = { ...world, game: visitIn(world) }

  for (const pet of pets) {
    if (petGameIn(world.game, pet.address).result) {
      world = apply(world, collectGuessIn(world, pet.address))
    }
  }

  world = apply(world, openGiftIn(world))
  world = apply(world, greetIn(world, pets[0].address))

  // A unit can open the moment the one before is done, so the lessons are played until none
  // is open.
  const tries = {}
  const openNow = () => LESSONS.filter((lesson) => {
    return isLessonOpen(world.game.school, lesson.key, today) &&
      !isLessonDone(world.game.school, lesson.key) &&
      (tries[lesson.key] ?? 0) < TRIES_A_DAY
  })

  let played = 0

  for (let open = openNow(); open.length > 0; open = openNow()) {
    const { key } = open[0]
    const misses = player.mistakes[(start.tries + played) % player.mistakes.length]

    world = apply(world, finishLessonIn(world, key, roundOf(key, misses)))
    tries[key] = (tries[key] ?? 0) + 1
    played += 1
  }

  if (isQuizOpen(world.game.school)) {
    const right = player.quizRight[day % player.quizRight.length]

    world = apply(world, finishQuizIn(world, { right, missed: [], asked: [] }))
  }

  const practice = practicePickOf(world.game.school, today)

  if (practice && played === 0) {
    const round = roundOf(practice.key, player.practiceMistakes)

    world = apply(world, finishPracticeIn(world, practice.key, round))
  }

  const guessers = pets.filter((pet) => canGuessFor(world, pet.address))

  for (const pet of guessers.slice(0, 3)) {
    const band = guessBandFor(pet, petGameIn(world.game, pet.address))

    world = apply(world, guessIn(world, pet.address, player.guessOf(pet, rng, band)))
  }

  for (const pet of pets.filter(takesTreats).slice(0, player.petQuizzes)) {
    world = apply(world, answerPetQuizIn(world, pet.address, { right: true }))
  }

  const won = day % 2 === 0
  const round = { paid: won ? 0.95 : 1.05, planPaid: 1, fed: player.fed }

  world = apply(world, finishPlanIn(world, pets[1].address, round))

  const walkers = pets.filter((pet) => {
    return takesTreats(pet) && walkPaysFor(world.game, petGameIn(world.game, pet.address), today)
  })

  for (const pet of walkers) {
    const walk = { treats: player.grabbed, streak: 10, crumbs: 20, total: 40 }

    world = apply(world, finishWalkIn(world, pet.address, walk))
    world = apply(world, answerWalkIn(world, pet.address, { right: player.walkRight(rng) }))
  }

  const earned = world.game.treats - before
  const canEat = pets.filter(takesTreats).length * 5
  const fed = player.feeds ? feedAll(world, pets) : world

  // The lesson rounds played so far, so the player's mistakes go on from there the next day.
  const next = { ...fed, tries: start.tries + played }

  return { world: next, earned, canEat, left: fed.game.treats }
}

const seasonOf = (player, length = DAYS) => {
  const rng = rngOf('economy')
  const start = { game: newGameBook(), care: {}, tries: 0 }
  const days = []
  let world = start

  for (let day = 1; day <= length; day += 1) {
    const played = playDay(world, player, day, rng)

    days.push({ day, earned: played.earned, canEat: played.canEat, left: played.left })
    world = played.world
  }

  return { days, care: world.care, school: world.game.school }
}

// The day each thing is bought by a player who spends every treat on the next thing, cheapest
// first, as soon as it can. What a day earns does not hang on what was bought.
const buyDaysOf = (season) => {
  const bought = {}
  let bank = 0

  for (const { day, earned } of season.days) {
    bank += earned

    for (const thing of THINGS.filter((item) => !bought[item.key])) {
      if (bank < thing.price) break

      bank -= thing.price
      bought[thing.key] = day
    }
  }

  return bought
}

describe('the treat economy over 30 sample days', () => {
  const careful = seasonOf(PLAYERS.careful)
  const careless = seasonOf(PLAYERS.careless)
  const total = (season) => season.days.reduce((sum, day) => sum + day.earned, 0)
  const BIG_THINGS = ['treehouse', 'fountain', 'balloon']

  it('passes no lesson for a careless player, and every one for a careful one', () => {
    expect(Object.keys(careless.school.lessons)).toEqual([])
    expect(Object.keys(careful.school.lessons)).toHaveLength(LESSONS.length)
  })

  it('pays careful play clearly more than careless play', () => {
    expect(total(careful)).toBeGreaterThan(total(careless) * 3)
  })

  it('pays a careful player about 15 to 20 a day, and a careless one about 3', () => {
    expect(total(careful) / DAYS).toBeGreaterThanOrEqual(15)
    expect(total(careful) / DAYS).toBeLessThanOrEqual(20)
    expect(total(careless) / DAYS).toBeGreaterThanOrEqual(2)
    expect(total(careless) / DAYS).toBeLessThanOrEqual(5)
  })

  it('keeps every day far under what the pets can eat', () => {
    expect(careful.days.every((day) => day.earned <= day.canEat / 2)).toBe(true)
  })

  it('leaves no pile for a careful player who feeds', () => {
    expect(careful.days.every((day) => day.left < 10)).toBe(true)
  })

  it('buys a small thing on day 1 and the rainbow in the third week', () => {
    const bought = buyDaysOf(careful)

    expect(bought.ball).toBe(1)
    expect(bought.rainbow).toBeGreaterThanOrEqual(15)
    expect(bought.rainbow).toBeLessThanOrEqual(21)
    expect(buyDaysOf(careless).rainbow).toBeUndefined()
  })

  // The treehouse, the fountain and the balloon are what a month of treats saves up for.
  it('leaves the three big things for after the first month', () => {
    const bought = buyDaysOf(careful)

    expect(BIG_THINGS.map((key) => bought[key])).toEqual([undefined, undefined, undefined])
    expect(THINGS.at(-1).key).toBe('balloon')
  })

  it('lists the numbers', () => {
    const rows = careful.days.map((day, index) => {
      return [day.day, day.earned, careless.days[index].earned]
    })

    expect(rows).toEqual(ECONOMY_SNAPSHOT)
  })
})

// [sample day, careful earned, careless earned]. Update it on purpose when the pay changes.
// Practice takes the lesson whose next star is due first, so careful play earns a star
// bonus (+2) on a few more days.
const ECONOMY_SNAPSHOT = [
  [1, 24, 1],
  [2, 26, 2],
  [3, 26, 2],
  [4, 21, 1],
  [5, 26, 2],
  [6, 24, 3],
  [7, 14, 2],
  [8, 19, 4],
  [9, 17, 4],
  [10, 16, 4],
  [11, 17, 3],
  [12, 21, 3],
  [13, 18, 2],
  [14, 19, 1],
  [15, 15, 0],
  [16, 16, 5],
  [17, 21, 1],
  [18, 21, 3],
  [19, 20, 6],
  [20, 15, 1],
  [21, 21, 1],
  [22, 20, 2],
  [23, 15, 0],
  [24, 21, 4],
  [25, 20, 7],
  [26, 19, 7],
  [27, 21, 4],
  [28, 16, 2],
  [29, 19, 2],
  [30, 19, 3]
]
