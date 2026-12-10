import { appetiteLevelOf } from '@/app/lib/attention'
import { mealRecordIn } from '@/app/lib/care/meals'
import { dailyViewOf } from '@/app/lib/daily/game'
import { newGameBook, petGameIn, todayIn } from '@/app/lib/game/book'
import { levelOf, lookOfLevel } from '@/app/lib/game/levels'
import { hasMonthOf, isBackedPet } from '@/app/lib/game/lightPet'
import {
  GOALS,
  GUESS_RESOLVES_AFTER_MS,
  GUESS_TREATS,
  canGuessFor,
  flameOf,
  giftOf,
  guessBandOf,
  guessStopOf,
  ladderIn,
  takesTreats,
  treatStopOf,
  treatsLeftFor,
  usualMoveFor,
  walkPaysFor,
  wearableOf,
  wearsNoPickOf
} from '@/app/lib/game/rules'
import { nextOf, tomorrowOf } from '@/app/lib/game/next'
import { friendsViewOf, newBadgesViewOf, visitorOf } from '@/app/lib/game/social'
import { thingsViewOf } from '@/app/lib/game/things'
import { isWeekDue, weekOf } from '@/app/lib/game/week'
import { frogDoneToday } from '@/app/lib/mood/game'
import {
  NEXT_WORDS,
  PLAN_ASK_LINE,
  QUIZ_DONE_LINE,
  callsLineOf,
  guessBandLineOf,
  guessRuleLineOf,
  levelUpLineOf,
  petQuizLineOf,
  planPriceLineOf
} from '@/app/lib/game/words'
import {
  LADDER,
  LADDER_TWO,
  ladderOpenOf,
  ladderRowsOf,
  ladderTwoRowsOf
} from '@/app/lib/plan/ladder'
import { luckLineOf, recordLineOf } from '@/app/lib/plan/words'
import { utcDayOf } from '@/app/lib/pet/care'
import { weekTestsViewOf } from '@/app/lib/school/weekTest'
import { APPETITE, NEED } from '@/app/lib/pet/engine/names'
import { rngOf } from '@/app/lib/seeded'
import { badgesOf } from '@/app/lib/share/badges'
import { mealPlanViewOf } from '@/app/lib/pet/meals'
import {
  doneKeysOf,
  pathOf,
  practicePickOf,
  rankOf,
  schoolLooksOf
} from '@/app/lib/school/path'
import {
  PET_QUIZ_BOND,
  PET_QUIZ_BONDS_PER_DAY,
  isPetQuizAsked,
  petQuizPaysOn
} from '@/app/lib/school/petQuiz'
import {
  dayNumberOf,
  isPlanAskOpen,
  isPlanOpen,
  isQuizDoneOn,
  isQuizOpen,
  planPaysFor,
  practicePaysOn,
  quizPaysOn
} from '@/app/lib/school/rules'

// What the screens show, worked out from the game book, the care book and the pets. Pure.

const guessOf = (guess) => {
  if (!guess) return null

  return { ...guess, resolvesAt: guess.at + GUESS_RESOLVES_AFTER_MS }
}

// A level the screen has not shown yet, from bond that care (not a game action) added. `lookWorn`
// says its look goes on by itself when it is seen (seeLevelUpIn); false means the level up
// offers it ("Put it on?").
const levelUpOf = (petGame, level, ladder) => {
  const seen = petGame.seenLevel ?? level
  if (level <= seen) return null

  const look = lookOfLevel(level, ladder)

  const lookWorn = look !== null && wearsNoPickOf(petGame)

  return { from: seen, to: level, look, lookWorn, line: levelUpLineOf({ to: level }) }
}

// The plan record says what it means from the first round: its line ends with how much of it is
// luck (plan/words.js luckLineOf), which matters most while the rounds are few.
export const PLAN_RECORD_LINE_FROM = 1

const planRecordOf = (plan) => {
  const line = plan.rounds >= PLAN_RECORD_LINE_FROM ? recordLineOf(plan) : null

  return { ...plan, line }
}

// The lesson to practice, with its line, whether a practice now would pay and whether one was
// played today.
const practiceViewOf = (game, day) => {
  const pick = practicePickOf(game.school, day)
  if (!pick) return null

  return {
    ...pick,
    paysToday: practicePaysOn(game, day),
    doneToday: game.school.practicedDay === day,
    line: NEXT_WORDS.practice(pick)
  }
}

// The daily quiz: one a UTC day. Once today's is finished it is closed (`open` false,
// `doneToday` true) and `line` says when the next one comes.
const quizViewOf = (school, day) => {
  const doneToday = isQuizDoneOn(school, day)

  return {
    open: isQuizOpen(school) && !doneToday,
    doneToday,
    line: doneToday ? QUIZ_DONE_LINE : null,
    paysToday: quizPaysOn(school, day),
    answers: school.quizProgress?.day === day ? school.quizProgress.answers : []
  }
}

// A month ladder of Beat the plan (plan/ladder.js) on the game's day: its rows for the picker,
// how many months are open and cleared, and the day number finishLadder is checked on. The
// first ladder is `plan.ladder`, the second `plan.ladderTwo`.
const NO_LADDER = { from: null, months: {} }

const ladderViewOf = ({ field, months, rowsOf }) => (game, day) => {
  const ladder = game.plan[field] ?? NO_LADDER
  const dayNumber = dayNumberOf(day)
  const rows = rowsOf(ladder, dayNumber)

  return {
    rows,
    open: ladderOpenOf(ladder, dayNumber),
    cleared: rows.filter((row) => row.cleared).length,
    of: months.length,
    started: ladder.from !== null,
    day: dayNumber
  }
}

const ladderOneViewOf = ladderViewOf({ field: 'ladder', months: LADDER, rowsOf: ladderRowsOf })

const ladderTwoViewOf = ladderViewOf({
  field: 'ladderTwo',
  months: LADDER_TWO,
  rowsOf: ladderTwoRowsOf
})


const schoolViewOf = (game, day, weekTestSize) => {
  const { school } = game

  return {
    path: pathOf(school, day),
    rank: rankOf(doneKeysOf(school).length),
    doneKeys: doneKeysOf(school),
    quiz: quizViewOf(school, day),
    practice: practiceViewOf(game, day),
    planOpen: isPlanOpen(school),
    planAskOpen: isPlanAskOpen(school),
    planRecord: planRecordOf(game.plan),
    ladder: ladderOneViewOf(game, day),
    ladderTwo: ladderTwoViewOf(game, day),
    weekTest: weekTestsViewOf(game, day, weekTestSize),
    looks: schoolLooksOf(school)
  }
}

// What a pet's right answer pays today, and the cap, said in one line.
const petQuizzesOf = (game, day) => {
  const paidToday = Math.min(todayIn(game, day).quizBonds, PET_QUIZ_BONDS_PER_DAY)
  const numbers = { bond: PET_QUIZ_BOND, perDay: PET_QUIZ_BONDS_PER_DAY, paidToday }

  return { ...numbers, line: petQuizLineOf(numbers) }
}

// `askable` holds the mints a question can be built for today (school/petQuiz.js): building
// one reads the pet's numbers, which the world's pets do not carry.
const isQuizOpenFor = (world, mint, day) => {
  return world.askable.has(mint) && !isPetQuizAsked(world.game, mint, day)
}

// A copycat or a stuck bag never asks to play.
const isPlayable = (pet) => !pet.cantSell

/**
 * The one pet whose question is asked for today, or null: the Next step names it and the
 * habitat puts the "Quiz me?" bubble on it, so the two never disagree. The view asks it only
 * while the day's care goal waits. One of the playable pets
 * with a question open, picked by the UTC day, so another pet tends to ask each day and the same
 * one all day (until it is answered).
 */
export const askingPetOf = (world, day) => {
  const rankOf = (pet) => rngOf(`asks|${ day }|${ pet.address }`).next()
  const isOpen = (pet) => isPlayable(pet) && isQuizOpenFor(world, pet.address, day)
  const byRank = (a, b) => rankOf(a) - rankOf(b)

  return [...world.pets.values()].filter(isOpen).sort(byRank)[0]?.address ?? null
}

// `asking`: this is the pet the day's question bubble and Next step go on (askingPetOf).
const petQuizViewOf = (world, mint, day) => {
  const open = isQuizOpenFor(world, mint, day)

  return {
    open,
    asking: open && world.askingPet === mint,
    paysBond: open && petQuizPaysOn(world.game, day)
  }
}

// The calls with their line once enough guesses are settled (callsLineOf), labelled with whose
// they are: "All pets: Right 0 of 5. ..." or "POND: Right 0 of 4. ...".
const callsViewOf = ({ calls, record }, label) => ({ ...calls, line: callsLineOf(record, label) })

// `checkups` holds the mints with a check-up question today (useGame builds it from the full
// pets). It stays open until today's check-up is answered.
const isCheckupAnsweredOn = (world, mint, day) => {
  return utcDayOf(world.care?.[mint]?.answered?.[NEED.CHECKUP]) === day
}

const isCheckupOpen = (world, mint, day) => {
  return world.checkups.has(mint) && !isCheckupAnsweredOn(world, mint, day)
}

/**
 * The mints whose check-up is open today, the same ones as `pets[mint].checkup.open`. The
 * lessons, the quiz and the pets' questions take them, so none of them gives the answer away.
 * @param {{ care: Object|null, checkups: Set<string>, now: number }} world
 * @returns {string[]}
 */
export const openCheckupsOf = ({ care, checkups, now }) => {
  const world = { care: care ?? {}, checkups }
  const isOpen = (mint) => isCheckupOpen(world, mint, utcDayOf(now))

  return [...checkups].filter(isOpen)
}

// The pet's own guess band with the line that says where it comes from, and the rule under the
// buttons with it.
const guessBandViewOf = (pet, petGame) => {
  const usual = usualMoveFor(pet, petGame)
  const band = guessBandOf(usual)
  const name = pet.symbol ?? 'It'

  return {
    band,
    usual,
    line: guessBandLineOf({ name, usual, band }),
    rule: guessRuleLineOf({ line: band, pay: GUESS_TREATS.right })
  }
}

const petViewOf = (world, pet) => {
  const { game, care, now } = world
  const day = utcDayOf(now)
  const mint = pet.address
  const petGame = petGameIn(game, mint)
  const record = care?.[mint] ?? null
  const bond = record?.bond ?? 0
  const ladder = ladderIn(game, mint)
  const level = levelOf(bond, ladder)
  const treatsLeft = treatsLeftFor(pet, petGame, day)

  return {
    bond,
    level,
    looks: wearableOf(game, care, mint),
    wear: petGame.wear,
    daysTogether: record?.daysTogether ?? 0,
    treatsToday: petGame.treatDay === day ? petGame.treatsToday : 0,
    treatsLeft,
    canTreat: takesTreats(pet) && treatsLeft > 0 && game.treats > 0,
    treatStop: treatStopOf(pet, petGame, day),
    guess: guessOf(petGame.guess),
    result: petGame.result,
    canGuess: canGuessFor(world, mint),
    guessStop: guessStopOf(world, mint),
    calls: callsViewOf(petGame, pet.symbol ?? 'This pet'),
    walkPays: walkPaysFor(game, petGame, day),
    planPays: isPlanOpen(game.school) && !isBackedPet(pet) && planPaysFor(game, mint, day),
    hasMonth: hasMonthOf(pet),
    backed: isBackedPet(pet),
    bestWalk: petGame.bestWalk,
    luckyPatToday: petGame.luckyDay === day,
    quiz: petQuizViewOf(world, mint, day),
    checkup: {
      open: isCheckupOpen(world, mint, day),
      answeredToday: isCheckupAnsweredOn(world, mint, day)
    },
    levelUp: levelUpOf(petGame, level.level, ladder),
    ladder,
    guessBand: guessBandViewOf(pet, petGame)
  }
}

const isDue = ([, plan]) => plan.due

/**
 * The meal plans of the pets on screen: `due` the mints with a planned meal due now, `plans`
 * each planned pet's plan (mealPlanViewOf) with `line`, its average price next to the price
 * now, and `paused` true on a ghost or a pet that can't eat (SOL), which never has a meal due.
 * `book` is the scope's meal book, `pets` the full pets (they carry the price).
 * @returns {{ due: string[], plans: Object<string, Object> }}
 */
export const mealsViewOf = (book, pets, now) => {
  if (!book || now === null) return { due: [], plans: {} }

  const plans = (pets ?? []).flatMap((pet) => {
    const record = mealRecordIn(book, pet.address)
    const plan = mealPlanViewOf(record, pet.priceUsd ?? null, now, pet)
    if (!plan) return []

    return [[pet.address, { ...plan, line: planPriceLineOf(plan) }]]
  })

  return { due: plans.filter(isDue).map(([mint]) => mint), plans: Object.fromEntries(plans) }
}

const hasPlan = (meals) => Object.keys(meals?.plans ?? {}).length > 0

// SOL and other coins with no appetite never eat, so a plan on one leads nowhere.
const eats = (pet) => appetiteLevelOf(pet) !== APPETITE.NONE

const canPlan = (pet) => takesTreats(pet) && eats(pet) && !pet.isStablecoin && !pet.cantSell

/**
 * The one pet that suggests a pretend meal plan, or null: only after the Plans lesson, and only
 * while the wallet has no meal plan at all, so it never nags. Never real money. Never a ghost,
 * an egg, a stablecoin, a coin that likely can't be sold or one that does not eat (SOL).
 */
const planAskOf = (game, pets, meals) => {
  if (!isPlanAskOpen(game.school) || meals === null || hasPlan(meals)) return null

  // The healthiest pet asks, so the first pretend meals are not on a sick one.
  const healthOf = (candidate) => candidate.health ?? -1
  const pet = [...pets.values()].filter(canPlan).sort((a, b) => healthOf(b) - healthOf(a))[0]

  return pet ? { mint: pet.address, pretend: true, line: PLAN_ASK_LINE } : null
}

// The welcome back card, with the week in review once per WEEK_SHOWN_EVERY_DAYS days (`week`,
// else null). Closing the card marks it seen (closeWelcomeIn).
const welcomeViewOf = (book, day, week) => {
  if (!book.welcome) return null

  return { ...book.welcome, week: isWeekDue(book, day) ? week : null }
}

/**
 * Everything the screens show. `pets` is a Map of mint to pet state, `askable` a Set of the
 * mints whose pet has a question today, `checkups` a Set of the mints whose pet has a check-up
 * question today, `teachers` a Set of the news lessons that can teach with their pet
 * (next.js newsTeacherKeyOf), `mealBook` the scope's meal book for the week in review,
 * `weekTestSize` the questions the week test can have now (school/weekTest.js weekTestSizeOf,
 * null when not known: the calendar alone opens it). `realNow` is the real time where `now` is
 * the sample's clock: the daily month always goes by the real UTC day. Before the books load
 * (on the server and during hydration) `ready` is false and everything is empty.
 */
export const gameViewOf = (settings) => {
  const { game, care, pets, now, meals = null, teachers = null } = settings
  const { askable = new Set(), checkups = new Set(), mealBook = null } = settings
  const { weekTestSize = null, realNow = null, frogAsks = false } = settings
  const ready = game !== null && now !== null
  const time = now ?? 0
  const book = game ?? newGameBook()
  const day = utcDayOf(time)
  const realDay = utcDayOf(realNow ?? time)
  const asked = { game: book, pets, askable }
  const today = todayIn(book, day)

  // The "Quiz me?" bubble is the care goal's ask, so it goes once the care goal is done: Next
  // says "All done" then, and a bubble must not ask for more (tester, day 14).
  const askingPet = ready && !today.care ? askingPetOf(asked, day) : null
  const world = { game: book, care: care ?? {}, pets, now: time, askable, checkups, askingPet }
  const goals = Object.fromEntries(GOALS.map((goal) => [goal, today[goal]]))

  const petViews = [...pets.values()].map((pet) => [pet.address, petViewOf(world, pet)])
  const weekSettings = { game: book, mealBook, now: time, luckOf: luckLineOf, weekTestSize }
  const week = ready ? weekOf(weekSettings) : null

  const view = {
    ready,
    treats: book.treats,
    goals: { ...goals, done: Object.values(goals).filter(Boolean).length },
    greetedToday: today.gm,
    calls: callsViewOf(book),
    flame: flameOf(book.flame, day),
    school: { ...schoolViewOf(book, day, weekTestSize), week },
    week,
    petQuizPay: petQuizzesOf(book, day),
    askingPet,
    gift: giftOf(book.gift, time),
    things: thingsViewOf(book),
    daily: dailyViewOf(book, realDay),
    planAsk: ready ? planAskOf(book, pets, meals) : null,
    welcome: ready ? welcomeViewOf(book, day, week) : null,
    pets: Object.fromEntries(petViews)
  }

  // The sharing side (game/social.js): every badge for the shelf, the ones not announced yet,
  // the friend's pet visiting and the postcards from friends.
  const badges = badgesOf(view, { meals, rested: book.rested, kept: book.badges })

  const social = {
    badges,
    newBadges: ready ? newBadgesViewOf(book, badges) : [],
    visitor: ready ? visitorOf(book, time) : null,
    friends: friendsViewOf(book)
  }

  // The market mood's question waits until answered today (mood/game.js), on the real day.
  const frog = { asks: frogAsks && !frogDoneToday(book, realNow ?? time) }
  const scene = { game: book, pets: [...pets.values()], day, view, meals, teachers, frog }

  return {
    ...view,
    ...social,
    next: ready ? nextOf(scene) : null,
    tomorrow: ready ? tomorrowOf(scene) : []
  }
}
