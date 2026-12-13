import { DAY } from '@/app/lib/format'
import { LATER_STEPS_KEPT, petGameIn, todayIn } from '@/app/lib/game/book'
import { hasMonthOf, lightPetOf } from '@/app/lib/game/lightPet'
import { GOALS, takesTreats } from '@/app/lib/game/rules'
import { NEXT_WORDS, SHARE_WORDS, TOMORROW_WORDS } from '@/app/lib/game/words'
import { utcDayOf } from '@/app/lib/pet/care'
import { CONDITION, STAGE } from '@/app/lib/pet/engine/names'
import { APPETITE_LIMITS, MOOD_LIMITS } from '@/app/lib/pet/engine/thresholds'
import { LESSONS, lessonByKey, teachesWith } from '@/app/lib/school/lessons'
import {
  NEW_LESSONS_A_DAY,
  isPathDone,
  isPlayedYesterday,
  newLessonsOn,
  nextLessonOf,
  nextStarOf
} from '@/app/lib/school/path'
import { LADDER, LADDER_TWO, ladderNumberOf, ladderOpenOf } from '@/app/lib/plan/ladder'
import { LESSON_TREATS, QUIZ_TREATS, dayNumberOf } from '@/app/lib/school/rules'
import { badgeOf } from '@/app/lib/share/badges'

// The one best thing to do now (`next`) and what tomorrow holds (`tomorrow`), from the screen's
// view of the game. Pure. The first session runs: a pet's question (the care goal), a first
// Beat the plan round, the first lesson (learn), a pet whose check-up is open, treats on the pet
// closest to a look, a guess (guess), a thing for the habitat once the treats reach it, and
// only after the three goals a walk, as a bonus. From the first plan round on, the day's round
// comes after the guess. Once a lesson is done, the day's learning follows the day's news: a
// pet whose pools are draining sends the player to Pools, a dip to Dips, a crash (-24% or
// worse) to Comebacks, a big rise to Chasing. Treats lead once a day.

const nameOf = (pet) => pet.symbol ?? 'it'

/**
 * A step's id, the same for the same step all day: what laterStepIn keeps.
 * @param {{ kind: string, mint: string|null, key: string|null }} step
 */
export const stepIdOf = ({ kind, mint, key }) => `${ kind }|${ mint ?? '' }|${ key ?? '' }`

// A copycat or a stuck bag never asks to play: the game should not send the player to it.
const isPlayable = (pet) => !pet.cantSell

// How many treats until the pet's next look, or null with no look ahead.
const treatsToLookOf = (petView) => {
  const { into, need, nextLook } = petView.level
  if (!need || !nextLook) return null

  return Math.max(1, need - into)
}

const canTreat = (scene) => (pet) => {
  return isPlayable(pet) && takesTreats(pet) && scene.view.pets[pet.address]?.canTreat
}

// The pet whose next look is the fewest treats away, with how many.
const closestToLook = (scene) => {
  const rows = scene.pets.filter(canTreat(scene)).map((pet) => {
    return { pet, toGo: treatsToLookOf(scene.view.pets[pet.address]) ?? Infinity }
  })

  return rows.sort((a, b) => a.toGo - b.toGo)[0] ?? null
}

// A look the treats in hand reach today. When none does, the guess and the walk come first:
// they earn the rest.
const lookInReach = (scene) => {
  const closest = closestToLook(scene)
  if (!closest || closest.toGo === Infinity) return null

  const { treatsLeft } = scene.view.pets[closest.pet.address]
  const reach = Math.min(scene.view.treats, treatsLeft)

  return closest.toGo <= reach ? closest : null
}

const firstPet = (scene, isMatch) => {
  const isAsking = (pet) => isPlayable(pet) && isMatch(pet)

  return scene.pets.find(isAsking) ?? null
}

const viewOf = (scene, pet) => scene.view.pets[pet.address]

const hasResult = (scene) => firstPet(scene, (pet) => viewOf(scene, pet)?.result)

// A pet's own question is the care goal, so one a day comes first. The view picks the pet
// (askingPet), so Next and the habitat's "Quiz me?" bubble name the same one.
const petAsking = (scene) => {
  const { askingPet, goals } = scene.view
  if (goals.care || !askingPet) return null

  return scene.pets.find((pet) => pet.address === askingPet) ?? null
}

const hasRoomForLesson = ({ game, day }) => newLessonsOn(game.school, day) < NEW_LESSONS_A_DAY

// The next lesson on the tour, while today has room for a new one (NEW_LESSONS_A_DAY). With no
// locks a lesson is always open in the school, so without the room Next would never call the
// day done.
const openLessonOf = (scene) => {
  return hasRoomForLesson(scene) ? nextLessonOf(scene.view.school.path) : null
}

const lessonDue = (scene) => (scene.view.goals.learn ? null : openLessonOf(scene))

// A fall of 24% or more in a day is a crash, not a dip (the appetite's crash line): Comebacks
// teaches what a fall that deep needs to come back, Dips the falls above it.
const isCrash = (pet) => {
  return Number.isFinite(pet.move24h) && pet.move24h <= APPETITE_LIMITS.crashAtOrBelow
}

const isDip = (pet) => {
  return Number.isFinite(pet.move24h) && pet.move24h <= MOOD_LIMITS.worried && !isCrash(pet)
}

// The day's news that a lesson is about. Only where it is true of the pet now: its pools are
// draining (the thin condition), its 24 hour move is a dip (the moods' -8% line) or a crash
// (-24% or worse), or a big rise (their +25% line). Pools first, then the biggest move.
const CUES = [
  {
    key: 'pools',
    givesAway: true,
    isMatch: (pet) => (pet.conditions ?? []).includes(CONDITION.THIN),
    size: () => Infinity,
    line: ({ name }) => `${ name }'s pools are draining.`
  },
  {
    key: 'dips',
    givesAway: false,
    isMatch: isDip,
    size: (pet) => -pet.move24h,
    line: ({ name, move }) => `${ name } fell ${ -move }% in a day.`
  },
  {
    key: 'comebacks',
    givesAway: false,
    isMatch: isCrash,
    size: (pet) => -pet.move24h,
    line: ({ name, move }) => `${ name } crashed ${ -move }% in a day.`
  },
  {
    key: 'chasing',
    givesAway: false,
    isMatch: (pet) => Number.isFinite(pet.move24h) && pet.move24h >= MOOD_LIMITS.ecstatic,
    size: (pet) => pet.move24h,
    line: ({ name, move }) => `${ name } rose ${ move }% in a day.`
  }
]

// A cue that names what the check-up question asks (draining pools) waits until the pet's
// check-up is answered. A fall or a rise is on the pet's face and its 24 hour row is never a
// check-up answer, so those cues stay.
const isToldFor = (scene) => ({ cue, pet }) => {
  const isOpen = scene.view.pets[pet.address]?.checkup?.open === true

  return !(cue.givesAway && isOpen)
}

const isCuePet = (pet) => isPlayable(pet) && pet.stage !== STAGE.GHOST && pet.stage !== STAGE.EGG

const cuesIn = (lightPets) => {
  const pets = lightPets.filter(isCuePet)

  const cuesFor = (cue) => {
    return pets.filter(cue.isMatch).map((pet) => ({ cue, pet, size: cue.size(pet) }))
  }

  return CUES.flatMap(cuesFor).sort((a, b) => b.size - a.size)
}

/**
 * The key for one news lesson taught by one pet, as the `teachers` Set holds it.
 * @param {string} key The lesson
 * @param {string} mint The pet in the news
 */
export const newsTeacherKeyOf = (key, mint) => `${ key }|${ mint }`

// Use the same teacher selection as a news lesson. Building all the questions and
// retries for every candidate on every wallet update would throw them all away.
export const newsTeachersOf = (pets) => {
  const canTeach = ({ cue, pet }) => teachesWith(cue.key, pets, pet.address)
  const taught = cuesIn(pets.map(lightPetOf)).filter(canTeach)

  return new Set(taught.map(({ cue, pet }) => newsTeacherKeyOf(cue.key, pet.address)))
}

// The step promises the pet in the news, so only a lesson whose teacher is that pet is cued.
// Without `teachers` (tests that pass light pets only) every cue is taken.
const isTaughtFor = (scene) => ({ cue, pet }) => {
  const { teachers } = scene
  if (!teachers) return true

  return teachers.has(newsTeacherKeyOf(cue.key, pet.address))
}

const lessonIn = (scene, key) => {
  return scene.view.school.path.flatMap((unit) => unit.lessons).find((row) => row.key === key)
}

// A cued lesson to take: not done, or done with a round today earning its next star
// (nextStarOf inDays 0), while today's practice is not played and the lesson was not played
// yesterday. So the news never leads to one lesson two days running, nor every day it is true.
const cuedKindOf = (scene, lesson) => {
  if (!lesson) return null
  if (!lesson.done) return 'lesson'

  const { school } = scene.game
  const practicedToday = scene.view.school.practice?.doneToday === true
  const isStarDue = nextStarOf(school.lessons[lesson.key], scene.day)?.inDays === 0
  const isRested = !isPlayedYesterday(school, lesson.key, scene.day)

  return !practicedToday && isStarDue && isRested ? 'practice' : null
}

// The news lesson step: "MRKT's pools are draining. Today: Pools." Only while the learn goal
// waits, and only once a first lesson is done: a new player starts on the tour.
const cuedStep = (scene) => {
  const isNewPlayer = scene.view.school.doneKeys.length === 0
  if (scene.view.goals.learn || isNewPlayer) return null

  const cues = cuesIn(scene.pets).filter(isToldFor(scene)).filter(isTaughtFor(scene))

  for (const { cue, pet } of cues) {
    const lesson = lessonIn(scene, cue.key)
    const kind = cuedKindOf(scene, lesson)
    if (!kind) continue

    const news = cue.line({ name: nameOf(pet), move: pet.move24h })
    const line = NEXT_WORDS.cue({ news, title: lesson.title, practice: kind === 'practice' })

    return { kind, mint: pet.address, key: cue.key, about: pet.address, line }
  }

  return null
}

// The day's quiz first, while it pays. After it, practice is the learn goal's second chance.
const quizDue = ({ view }) => {
  const { goals, school } = view

  return !goals.learn && school.quiz.open && school.quiz.paysToday
}

// Practice is a daily step once the day's new learning is done: the learn goal, or no lesson
// left and the quiz played (or not offered), until one round is done today, paid or not. Never
// the lesson played today: its stars come from coming back another day.
const practiceDue = (scene) => {
  const { practice } = scene.view.school
  const isLessonWaiting = !scene.view.goals.learn && openLessonOf(scene) !== null
  const isWaiting = isLessonWaiting || quizDue(scene)
  if (!practice || practice.doneToday || isWaiting) return null

  return practice.nextStar?.playedToday ? null : practice
}

const quizStep = (scene) => {
  const allDone = isPathDone(scene.game.school)
  const pays = scene.view.school.quiz.paysToday ? QUIZ_TREATS.allRight : 0
  const line = NEXT_WORDS.quiz({ allDone, lessons: LESSONS.length, pays })

  return { kind: 'quiz', mint: null, key: null, line }
}

// The guess goes round the pets: the one guessed longest ago, never-guessed first, so the same
// pet is not offered two days running while another can be guessed (the tester got POND on
// 10 of 10 days). Ties keep the screen order.
const guesser = (scene) => {
  if (scene.view.goals.guess) return null

  const isGuessable = (pet) => isPlayable(pet) && viewOf(scene, pet)?.canGuess
  const guessedOn = (pet) => petGameIn(scene.game, pet.address).guessDay ?? ''
  const byLongestAgo = (a, b) => guessedOn(a).localeCompare(guessedOn(b))

  return scene.pets.filter(isGuessable).sort(byLongestAgo)[0] ?? null
}

const isGoalsDone = ({ view }) => view.goals.done === GOALS.length

// "Goals done" is only said when nothing else waits: no open check-up and no lesson Next still
// leads to today. The walk can still come first, without those words (a tester read "Goals
// done. Bonus: walk" while a check-up waited).
const isAllCaredFor = (scene) => {
  const hasOpenCheckup = (pet) => viewOf(scene, pet)?.checkup?.open === true

  return !scene.pets.some(hasOpenCheckup) && openLessonOf(scene) === null
}

// The walk is a bonus: offered only once the day's goals are done. The pet walked longest ago,
// never-walked first.
const walker = (scene) => {
  if (!isGoalsDone(scene)) return null

  const walkedOn = (pet) => petGameIn(scene.game, pet.address).walkPaidDay ?? ''
  const pays = (pet) => isPlayable(pet) && takesTreats(pet) && viewOf(scene, pet)?.walkPays

  return scene.pets.filter(pays).sort((a, b) => (walkedOn(a) < walkedOn(b) ? -1 : 1))[0] ?? null
}

// The round goes round the pets like the guess: the one whose round paid longest ago,
// never-played first (a tester got POND 8 days running). Ties keep the screen order. Only
// a pet with a month to play (lightPet.js hasMonth).
const planner = (scene) => {
  if (!scene.view.school.planOpen) return null

  const pays = (pet) => {
    return isPlayable(pet) && takesTreats(pet) && hasMonthOf(pet) && viewOf(scene, pet)?.planPays
  }

  const playedOn = (pet) => petGameIn(scene.game, pet.address).planPaidDay ?? ''
  const byLongestAgo = (a, b) => playedOn(a).localeCompare(playedOn(b))

  return scene.pets.filter(pays).sort(byLongestAgo)[0] ?? null
}

// One "Beat the plan" round a day. Buying on a plan is the heart of the game, so the very
// first round comes right after the pet's question; from then on the day's round comes after
// the guess. The line gives the running score once there is one.
const hasPlayedPlan = (scene) => scene.game.plan.rounds > 0

const dailyPlanStep = (scene) => {
  if (todayIn(scene.game, scene.day).plan) return null

  const pet = planner(scene)
  if (!pet) return null

  return petStep('plan', pet, NEXT_WORDS.dailyPlan(scene.game.plan))
}

const firstPlanStep = (scene) => (hasPlayedPlan(scene) ? null : dailyPlanStep(scene))

const laterPlanStep = (scene) => (hasPlayedPlan(scene) ? dailyPlanStep(scene) : null)

const petStep = (kind, pet, line) => ({ kind, mint: pet.address, key: null, line })

// A planned meal that is due today asks for itself, as care: "OAK's meal is due." Never a
// paused plan (a ghost, or a pet that can't eat).
const mealStep = (scene) => {
  const plans = scene.meals?.plans ?? {}

  const isDue = (pet) => {
    const plan = plans[pet.address]

    return isPlayable(pet) && plan?.due === true && !plan.paused
  }

  const pet = scene.pets.find(isDue)

  return pet ? petStep('meal', pet, NEXT_WORDS.meal({ name: nameOf(pet) })) : null
}

// The basket's meal, once it is due (meals.basket, basketViewOf). One step for all its pets.
const basketStep = (scene) => {
  const basket = scene.meals?.basket
  if (!basket?.due) return null

  return { kind: 'basket', mint: null, key: null, line: NEXT_WORDS.basket(basket) }
}

// The market mood's question of the day, low in the list: once the habitat has it, until it is
// answered today (scene.frog, mood/game.js).
const frogStep = (scene) => {
  if (!scene.frog?.asks) return null

  return { kind: 'frog', mint: null, key: null, line: NEXT_WORDS.frog }
}

// A pet with its check-up open, before treats and before the day is called done: the header
// counts it as a check-up.
const checkupStep = (scene) => {
  const pet = firstPet(scene, (candidate) => viewOf(scene, candidate)?.checkup?.open === true)
  if (!pet) return null

  return petStep('checkup', pet, NEXT_WORDS.checkup({ name: nameOf(pet) }))
}

const isCheckedToday = (scene) => {
  const isToday = (petGame) => petGame.checkupDay === scene.day

  return Object.values(scene.game.pets).some(isToday)
}

// One check-up comes right after the day's lesson; the others wait until the fun steps (the
// guess, the plan round, the ladder, the walk) are played, so Next never hands out chores in a
// row while something fun is open (a tester lost interest at minute 4 on check-up, treats,
// shop).
const firstCheckupStep = (scene) => (isCheckedToday(scene) ? null : checkupStep(scene))

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

// The shop leads at most once in SHOP_EVERY_DAYS days.
export const SHOP_EVERY_DAYS = 3

const isShopRested = ({ game, day }) => {
  return game.shopSeenDay === null || daysBetween(game.shopSeenDay, day) >= SHOP_EVERY_DAYS
}

// The next thing for the habitat, once the treats in hand buy it (the cheapest thing not owned).
// It leads at most once in SHOP_EVERY_DAYS days: after the player opened the shop from it
// (`shopSeenDay`), Next leaves it for 3 days.
const thingStep = (scene) => {
  const { next: thing, saving } = scene.view.things ?? {}
  if (!thing || thing.toGo > 0 || !isShopRested(scene)) return null

  return { kind: 'thing', mint: null, key: thing.key, line: NEXT_WORDS.thing(saving) }
}

// The week test, once open (game/week.js weekTestDueOf): it waits until it is taken.
const weekTestStep = ({ view }) => {
  const test = view.school.weekTest
  if (!test?.open) return null

  return { kind: 'weekTest', mint: null, key: null, line: NEXT_WORDS.weekTest(test) }
}

// The month ladders (plan/ladder.js), once a day while a month is open and not cleared: the
// first such month of the first ladder, else of the second, by its number only (1 to 12), since
// its shape shows once it is cleared. Opening the ladder from it (seeLadder) or playing a month
// today (`ladderSeenDay`) moves Next on.
const NO_LADDER = { from: null, months: {} }

const LADDER_PARTS = [
  { field: 'ladder', months: LADDER },
  { field: 'ladderTwo', months: LADDER_TWO }
]

const waitingMonthOf = (game, day) => ({ field, months }) => {
  const ladder = game.plan[field] ?? NO_LADDER
  const open = ladderOpenOf(ladder, dayNumberOf(day))
  const isWaiting = (month, index) => index < open && ladder.months[month.key]?.cleared !== true
  const index = months.findIndex(isWaiting)

  return index < 0 ? null : { ladder, index, key: months[index].key }
}

const ladderStep = ({ game, day }) => {
  if (game.ladderSeenDay === day) return null

  const waiting = LADDER_PARTS.map(waitingMonthOf(game, day)).find(Boolean)
  if (!waiting) return null

  const { ladder, index, key } = waiting
  const played = (ladder.months[key]?.plays ?? 0) > 0
  const fresh = dayNumberOf(day) === ladder.from + index
  const line = NEXT_WORDS.ladder({ number: ladderNumberOf(key), played, fresh })

  return { kind: 'ladder', mint: null, key, line }
}

const treatStep = (found) => {
  if (!found) return null

  const line = NEXT_WORDS.treat({ name: nameOf(found.pet), toGo: found.toGo })

  return petStep('treat', found.pet, line)
}

// Treats lead Next once a day: after the first treat given today (a pet's `treatDay`), the other
// steps come first and treats wait in the pet's sheet.
const hasTreatedToday = (scene) => {
  const isToday = (petGame) => petGame.treatDay === scene.day && petGame.treatsToday > 0

  return Object.values(scene.game.pets).some(isToday)
}

const dailyTreatStep = (scene) => (hasTreatedToday(scene) ? null : treatStep(lookInReach(scene)))

// Something worth showing a friend (game/social.js: a badge just earned, a ladder month cleared,
// a week test taken), only once the day's goals are done and at most one day in
// SHARE_EVERY_DAYS: the day Next first offers it (`share.offeredDay`, useGame saves it) it can
// show all day, until the player opens it or puts it away (`share.doneDay`). Only what is newer
// than SHARE_FRESH_DAYS days, the newest first.
export const SHARE_EVERY_DAYS = 3

export const SHARE_FRESH_DAYS = 3

const SHARE_WHAT = {
  badge: ({ badge }) => {
    const row = badgeOf(badge)

    return row ? SHARE_WORDS.badge(row) : null
  },
  month: ({ month }) => {
    const number = ladderNumberOf(month)

    return number ? SHARE_WORDS.month({ number }) : null
  },
  weekTest: SHARE_WORDS.weekTest
}

const isShareRested = ({ game, day }) => {
  const { offeredDay, doneDay } = game.share
  if (doneDay === day) return false

  return offeredDay === null || offeredDay === day ||
    daysBetween(offeredDay, day) >= SHARE_EVERY_DAYS
}

const shareStep = (scene) => {
  if (!isGoalsDone(scene) || !isShareRested(scene)) return null

  const isFresh = (item) => daysBetween(item.day, scene.day) < SHARE_FRESH_DAYS

  const stepOf = (item) => {
    const what = SHARE_WHAT[item.card.kind]?.(item.card) ?? null
    const line = what && NEXT_WORDS.share({ what })

    return line && { kind: 'share', mint: null, key: item.id, card: item.card, line }
  }

  return scene.game.share.items.filter(isFresh).reverse().map(stepOf).find(Boolean) ?? null
}

// The next lesson on the tour, after the learn goal, while today has room for a new one: never
// "All done for today" before that. A bonus once the goals are done, like the walk.
const bonusLessonStep = (scene) => {
  const key = openLessonOf(scene)
  if (!key) return null

  const title = lessonByKey(key).words.title
  const line = isGoalsDone(scene)
    ? NEXT_WORDS.bonusLesson({ title })
    : NEXT_WORDS.lesson({ title, treats: LESSON_TREATS.perfect })

  return { kind: 'lesson', mint: null, key, line }
}

// The daily month (daily/game.js), until today's counts, once the three goals are done. With
// all lessons done it is the first fun step after the goals (after the week test, practice and
// one check-up, before the plan round); while lessons remain it waits behind the day's plan
// round and the ladder.
const dailyStepWhen = (pathDone) => (scene) => {
  const { daily } = scene.view
  if (!daily?.open || daily.done || !isGoalsDone(scene)) return null
  if (isPathDone(scene.game.school) !== pathDone) return null

  return { kind: 'daily', mint: null, key: String(daily.number), line: NEXT_WORDS.daily() }
}

const firstDailyStep = dailyStepWhen(true)

const laterDailyStep = dailyStepWhen(false)

// Each row gives a step or null. The first step wins.
const NEXT_ROWS = [
  (scene) => {
    const pet = hasResult(scene)
    if (!pet) return null

    const { treats } = viewOf(scene, pet).result

    return petStep('collect', pet, NEXT_WORDS.collect({ name: nameOf(pet), treats }))
  },
  ({ view }) => {
    if (!view.gift.ready) return null

    return { kind: 'collect', mint: null, key: 'jar', line: NEXT_WORDS.jar(view.gift) }
  },
  (scene) => {
    const pet = petAsking(scene)

    return pet && petStep('petQuiz', pet, NEXT_WORDS.petQuiz({ name: nameOf(pet) }))
  },
  firstPlanStep,
  mealStep,
  basketStep,
  cuedStep,
  (scene) => {
    const key = lessonDue(scene)
    if (!key) return null

    const title = lessonByKey(key).words.title
    const line = NEXT_WORDS.lesson({ title, treats: LESSON_TREATS.perfect })

    return { kind: 'lesson', mint: null, key, line }
  },
  (scene) => (quizDue(scene) ? quizStep(scene) : null),
  weekTestStep,
  (scene) => {
    const practice = practiceDue(scene)

    return practice && { kind: 'practice', mint: null, key: practice.key, line: practice.line }
  },
  firstCheckupStep,
  firstDailyStep,
  (scene) => {
    const pet = guesser(scene)

    return pet && petStep('guess', pet, NEXT_WORDS.guess({ name: nameOf(pet) }))
  },
  laterPlanStep,
  ladderStep,
  laterDailyStep,
  (scene) => {
    const pet = walker(scene)
    const goalsDone = isAllCaredFor(scene)

    return pet && petStep('walk', pet, NEXT_WORDS.walk({ name: nameOf(pet), goalsDone }))
  },
  checkupStep,
  dailyTreatStep,
  frogStep,
  thingStep,
  shareStep,
  bonusLessonStep
]

/**
 * Puts today's step off: it goes to the end of today's list, after every other step, and Next
 * moves on. Put off again, it goes to the end again. Nothing is lost: once every other step is
 * done it comes back. A world rule ({ game, care, now } in, { game, care, change } out), so the
 * hook's `laterStep()` can run it on the step Next shows. 'done' can't be put off.
 * @param {Object} world
 * @param {{ kind: string, mint: string|null, key: string|null }} step
 */
export const laterStepIn = (world, step) => {
  if (!step || step.kind === 'done') {
    return { game: world.game, care: world.care, change: { ok: false, reason: 'noStep' } }
  }

  const day = utcDayOf(world.now)
  const today = todayIn(world.game, day)
  const id = stepIdOf(step)
  const later = [...today.later.filter((other) => other !== id), id].slice(-LATER_STEPS_KEPT)
  const game = { ...world.game, today: { ...today, later } }

  return { game, care: world.care, change: { ok: true, later: id } }
}

const dayAfter = (day) => utcDayOf(Date.parse(`${ day }T00:00:00Z`) + DAY)

const symbolIn = (scene, mint) => {
  return scene.pets.find((pet) => pet.address === mint)?.symbol ?? 'it'
}

const guessItems = (scene) => {
  const isGuessing = (pet) => petGameIn(scene.game, pet.address).guess !== null

  return scene.pets.filter(isGuessing).map((pet) => {
    return { kind: 'guess', mint: pet.address, ...TOMORROW_WORDS.guess({ name: nameOf(pet) }) }
  })
}

const jarItems = ({ view }) => {
  if (view.gift.ready) return []

  const goalsLeft = GOALS.length - view.goals.done
  const words = view.gift.packed
    ? TOMORROW_WORDS.jar({ treats: view.gift.treats })
    : TOMORROW_WORDS.jarToGo({ goals: goalsLeft })

  return [{ kind: 'jar', mint: null, ...words }]
}

const isTomorrow = (scene) => (at) => Number.isFinite(at) && utcDayOf(at) === dayAfter(scene.day)

const mealItems = (scene) => {
  const plans = Object.entries(scene.meals?.plans ?? {})
  const isDueTomorrow = ([, plan]) => !plan.due && !plan.paused && isTomorrow(scene)(plan.nextAt)

  return plans.filter(isDueTomorrow).map(([mint, plan]) => {
    const words = TOMORROW_WORDS.meal({ name: symbolIn(scene, mint), usd: plan.amountUsd })

    return { kind: 'meal', mint, ...words }
  })
}

// How many more treats the next thing takes, while it is out of reach.
const thingItems = ({ view }) => {
  const thing = view.things?.next
  if (!thing || thing.toGo === 0) return []

  return [{ kind: 'thing', mint: null, ...TOMORROW_WORDS.thing(thing) }]
}

// The next lesson on the tour, once today's new lessons are taken (NEW_LESSONS_A_DAY).
const lessonItems = (scene) => {
  const key = nextLessonOf(scene.view.school.path)
  if (!key || hasRoomForLesson(scene)) return []

  const words = TOMORROW_WORDS.lesson({ title: lessonByKey(key).words.title })

  return [{ kind: 'lesson', mint: null, ...words }]
}

const TOMORROW_ROWS = [guessItems, jarItems, mealItems, thingItems, lessonItems]

const tomorrowItemsOf = (scene) => TOMORROW_ROWS.flatMap((items) => items(scene))

const withoutSoon = ({ soon, ...item }) => item

/**
 * What tomorrow holds: [{ kind, mint, line }], kind 'guess' (a guess
 * settles), 'jar' (the jar opens, or how many goals until it is packed), 'meal' (a planned
 * meal is due), 'thing' (the treats the next thing for the habitat still takes) or 'lesson'
 * (the next lesson on the tour, once today's three new lessons are taken).
 * @param {Object} scene { game, pets, day, view, meals, teachers }: `pets` the light pets in
 *   screen order, `view` the game view, `meals` mealsViewOf, `teachers` a Set of the news
 *   lessons that can teach with their pet (newsTeacherKeyOf), or null
 */
export const tomorrowOf = (scene) => tomorrowItemsOf(scene).map(withoutSoon)

/**
 * The one best thing to do now: { kind, mint, key, line }. Kinds, first match wins: 'collect'
 * (a settled guess, or `key` 'jar' for the treat jar), 'petQuiz' (the care goal), 'plan' (the
 * player's first round ever), 'lesson' or 'practice' for the day's news (`key` the lesson,
 * `mint` the pet in the news: "MRKT's pools are draining. Today: Pools."), 'lesson' (`key` the
 * lesson), 'quiz', 'practice', 'treat' (a look the treats in hand reach, until the first treat
 * given today), 'guess', 'plan' (the day's round, once one was ever played),
 * 'thing' (`key` the thing the treats in hand buy), 'checkup' (a pet whose check-up is open),
 * 'walk' (a bonus once the goals are done, the pet walked longest ago), 'lesson' (the next
 * lesson on the tour, after the learn goal: "Goals done. Bonus: the Dips lesson." once the goals
 * are done, at most NEW_LESSONS_A_DAY new lessons a day), then 'done', which says what waits
 * tomorrow. A news step is only cued when its
 * lesson's teacher is the pet in the news. 'meal' (`mint` a pet whose planned meal is due)
 * comes after the first plan round, then 'basket' (the basket's meal is due). 'frog' (the
 * market mood's question, until answered today) comes low, before the shop. 'share' (`key`
 * the item's id, `card` the share card's fields without the pet: { kind: 'badge', badge } |
 * { kind: 'month', month } | { kind:
 * 'weekTest', week, right, of }) once the goals are done, one day in 3. 'daily' (`key` today's
 * daily month number: "Today's month: the same month for everyone.") once the goals are done,
 * until today's counts: the first fun step after the goals once all lessons are done (after the
 * week test, practice and one check-up), else after the ladder.
 * A step put off today (laterStepIn) comes after every other step, in the order they were put
 * off, so nothing is lost.
 * @param {Object} scene See tomorrowOf, plus `teachers` (newsTeacherKeyOf) when known
 */
export const nextOf = (scene) => {
  const later = todayIn(scene.game, scene.day).later

  // Stop as soon as the highest-priority available action is known. When all are
  // deferred, keep the first one in the player's Later order.
  let deferred = null
  let earliest = later.length
  for (const row of NEXT_ROWS) {
    const step = row(scene)
    if (!step) continue
    const index = later.indexOf(stepIdOf(step))
    if (index === -1) return step
    if (index < earliest) {
      deferred = step
      earliest = index
    }
  }
  if (deferred) return deferred

  const soonest = tomorrowItemsOf(scene).find((item) => item.soon)

  return { kind: 'done', mint: null, key: null, line: NEXT_WORDS.done(soonest?.soon ?? null) }
}
