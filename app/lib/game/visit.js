import { DAY, HOUR, MINUTE } from '@/app/lib/format'
import { petGameIn, withPetGame } from '@/app/lib/game/book'
import { firstLookOf, levelOf, lookLadderOf } from '@/app/lib/game/levels'
import {
  MOVES_KEPT,
  collectAllIn,
  giftOf,
  guessMoveOf,
  resolveGuessesIn
} from '@/app/lib/game/rules'
import { weekSeenIn, withPlayDayIn } from '@/app/lib/game/week'
import { NEWS_WORDS, WELCOME_QUIET_LINE } from '@/app/lib/game/words'
import { needsCheckup, utcDayOf } from '@/app/lib/pet/care'
import { CONDITION, STAGE } from '@/app/lib/pet/engine/names'
import { isPlanPausedFor } from '@/app/lib/pet/meals'
import { dayNumberOf, withLadderTwoStarted } from '@/app/lib/school/rules'

// A visit: settles guesses that are due, notes each new pet's level so old bond does not
// replay as level-ups and gives it its first look, saves each pet's 24 hour move once a day (its
// usual move sizes its guess band), the pets' moods and what the player saw of each (health,
// stage, asleep, troubles), and on the first visit 6 hours or more after the last one packs a
// welcome back card: its news, or after a day or more away with no news a quiet one (`quiet`,
// `line` "All quiet while you were away."). The first visit of a UTC day also starts that day's
// log for the week in review (game/week.js), and starts the second month ladder for a player
// whose first was all cleared before there was a second one.

export const WELCOME_AFTER_MS = 6 * HOUR
const RETURN_AFTER_MS = 7 * DAY

// Only a visible habitat counts as a visit.
export const VISIT_EVERY_MS = 10 * MINUTE

export const WELCOME_MOOD_LINES = 3

const MOOD_ORDER = ['devastated', 'sad', 'worried', 'calm', 'happy', 'ecstatic']

const stepsOf = ({ from, to }) => MOOD_ORDER.indexOf(to) - MOOD_ORDER.indexOf(from)

const isMoved = (line) => stepsOf(line) !== 0

const byBiggestMove = (a, b) => Math.abs(stepsOf(b)) - Math.abs(stepsOf(a))

// The biggest mood changes since the last visit, of the pets on screen both times.
export const moodLinesOf = (moods, pets) => {
  return [...pets.values()]
    .filter((pet) => moods[pet.address])
    .map((pet) => ({ mint: pet.address, from: moods[pet.address], to: pet.mood }))
    .filter(isMoved)
    .sort(byBiggestMove)
    .slice(0, WELCOME_MOOD_LINES)
}

export const WELCOME_NEWS_LINES = 3

// Health that moved this much since the last visit is news.
export const NEWS_HEALTH_STEP = 15

const healthMoveOf = ({ before, pet }) => {
  const known = Number.isFinite(before.health) && Number.isFinite(pet.health)

  return known ? pet.health - before.health : 0
}

const hasNewTrouble = ({ before, pet }) => {
  return pet.troubles.some((trouble) => !before.troubles.includes(trouble))
}

const hasLostTrouble = ({ before, pet }) => {
  return before.troubles.some((trouble) => !pet.troubles.includes(trouble))
}

const isWorse = (seen) => healthMoveOf(seen) <= -NEWS_HEALTH_STEP || hasNewTrouble(seen)

// Never "better" while the pet still asks for a check-up or its health fell: on sample day 2
// MRKT lost its troubles and went from 0 to 25 health while it drained towards a ghost.
const isBetter = (seen) => {
  const healthier = healthMoveOf(seen) >= NEWS_HEALTH_STEP
  const stillWell = !seen.pet.wantsCheckup && healthMoveOf(seen) >= 0

  return (healthier || hasLostTrouble(seen)) && stillWell && !isWorse(seen)
}

const isAlive = ({ pet }) => pet.stage !== STAGE.GHOST && pet.stage !== STAGE.EGG

const becameGhost = ({ before, pet }) => before.stage !== STAGE.GHOST && pet.stage === STAGE.GHOST

const hatched = (seen) => seen.before.stage === STAGE.EGG && isAlive(seen)

const wokeUp = (seen) => seen.before.asleep && !seen.pet.asleep && isAlive(seen)

// One kind a pet, the first row that matches, most important first.
const NEWS_ROWS = [
  { kind: 'ghost', isMatch: becameGhost },
  { kind: 'worse', isMatch: (seen) => isAlive(seen) && isWorse(seen) },
  { kind: 'hatched', isMatch: hatched },
  { kind: 'awake', isMatch: wokeUp },
  { kind: 'better', isMatch: (seen) => isAlive(seen) && isBetter(seen) }
]

const NEWS_ORDER = NEWS_ROWS.map((row) => row.kind)

const byImportance = (a, b) => NEWS_ORDER.indexOf(a.kind) - NEWS_ORDER.indexOf(b.kind)

const newsOf = (seen) => (pet) => {
  const before = seen[pet.address]
  if (!before) return []

  const wantsCheckup = needsCheckup({ ...pet, conditions: pet.conditions ?? [] })
  const facts = { before, pet: { ...seenOf(pet), wantsCheckup } }
  const row = NEWS_ROWS.find((candidate) => candidate.isMatch(facts))
  if (!row) return []

  const line = NEWS_WORDS[row.kind]({ name: pet.symbol ?? 'Your pet' })

  return [{ mint: pet.address, symbol: pet.symbol ?? null, kind: row.kind, line }]
}

// What changed for the pets on screen since the player last saw them, the 3 most important.
export const newsLinesOf = (seen, pets) => {
  return [...pets.values()]
    .flatMap(newsOf(seen ?? {}))
    .sort(byImportance)
    .slice(0, WELCOME_NEWS_LINES)
}

const guessLinesOf = (game) => {
  return Object.entries(game.pets)
    .filter(([, petGame]) => petGame.result !== null)
    .map(([mint, petGame]) => ({ mint, ...petGame.result }))
}

const welcomeOf = (game, pets, now, returning = false) => {
  const gift = giftOf(game.gift, now)
  const news = newsLinesOf(game.lastVisit.seen, pets)
  const isWithoutNews = (line) => !news.some((item) => item.mint === line.mint)

  const welcome = {
    since: game.lastVisit.at,
    ...(returning && { returning: true }),
    news,
    moods: moodLinesOf(game.lastVisit.moods, pets).filter(isWithoutNews),
    guesses: guessLinesOf(game),
    gift: gift.ready ? { treats: gift.treats } : null
  }

  const lines = welcome.news.length + welcome.moods.length + welcome.guesses.length
  const awayDay = now - game.lastVisit.at >= DAY
  if (lines > 0 || welcome.gift) return { ...welcome, quiet: false, line: null }

  return awayDay || returning
    ? { ...welcome, quiet: true, line: WELCOME_QUIET_LINE }
    : null
}

const isWelcomeDue = (game, now) => {
  return game.welcome === null &&
    game.lastVisit !== null &&
    now - game.lastVisit.at >= WELCOME_AFTER_MS
}

const isLiving = (pet) => pet.stage !== STAGE.GHOST

// The level 2 looks the wallet's pets have: the saved first looks, and for a pet seen before
// first looks were saved, the first of its own ladder.
const takenLooksOf = (game, pets) => {
  const saved = Object.values(game.pets).map((petGame) => petGame.firstLook).filter(Boolean)

  const isOldPet = (pet) => {
    const petGame = petGameIn(game, pet.address)

    return isLiving(pet) && petGame.seenLevel !== null && petGame.firstLook === null
  }

  const old = [...pets.values()].filter(isOldPet).map((pet) => lookLadderOf(pet.address)[0])

  return [...saved, ...old]
}

const byAddress = (a, b) => (a.address < b.address ? -1 : 1)

// A pet seen for the first time: its level now, so old bond does not replay as level-ups, and
// a first look no other pet of the wallet has, while there are free ones (firstLookOf). In
// address order, so the same pets get the same looks whatever order they load in.
const withNewPets = (game, care, pets) => {
  const isNew = (pet) => petGameIn(game, pet.address).seenLevel === null

  const noteNew = ({ book, taken }, pet) => {
    const mint = pet.address
    const firstLook = isLiving(pet) ? firstLookOf(mint, taken) : null
    const seenLevel = levelOf(care?.[mint]?.bond ?? 0).level
    const noted = withPetGame(book, mint, { seenLevel, firstLook })

    return { book: noted, taken: firstLook ? [...taken, firstLook] : taken }
  }

  const start = { book: game, taken: takenLooksOf(game, pets) }

  return [...pets.values()].filter(isNew).sort(byAddress).reduce(noteNew, start).book
}

// Each living pet's 24 hour move, once a UTC day: the first visit of the day keeps it.
const withMoves = (game, pets, day) => {
  const noteMove = (book, pet) => {
    const move = guessMoveOf(pet)
    const { moves } = petGameIn(book, pet.address)
    const isSeenToday = moves.at(-1)?.day === day
    if (move === null || isSeenToday || !isLiving(pet)) return book

    return withPetGame(book, pet.address, { moves: [...moves, { day, move }].slice(-MOVES_KEPT) })
  }

  return [...pets.values()].reduce(noteMove, game)
}

// The day a visit first saw each pet's meal plan paused, cleared once it is not.
const withMealPauses = (game, pets, day) => {
  const notePause = (book, pet) => {
    const { mealPausedDay } = petGameIn(book, pet.address)
    const paused = isPlanPausedFor(pet)
    const unchanged = paused === (mealPausedDay !== null)
    if (unchanged) return book

    return withPetGame(book, pet.address, { mealPausedDay: paused ? day : null })
  }

  return [...pets.values()].reduce(notePause, game)
}

const moodsOf = (pets) => {
  return Object.fromEntries([...pets.values()].map((pet) => [pet.address, pet.mood]))
}

// The conditions that mean a pet is in trouble, as for a check-up (pet/care.js).
const TROUBLES = [CONDITION.THIN, CONDITION.PACKING, CONDITION.STUCK]

const isTrouble = (condition) => TROUBLES.includes(condition)

// What the player saw of a pet, for the next welcome's news.
const seenOf = (pet) => {
  const conditions = pet.conditions ?? []

  return {
    health: Number.isFinite(pet.health) ? pet.health : null,
    stage: pet.stage ?? null,
    asleep: pet.asleep === true || conditions.includes(CONDITION.ASLEEP),
    troubles: conditions.filter(isTrouble)
  }
}

const seenPetsOf = (pets) => {
  return Object.fromEntries([...pets.values()].map((pet) => [pet.address, seenOf(pet)]))
}

/**
 * One visit to the habitat. `pets` is a Map of mint to pet state. Pets missing from this visit
 * keep their saved mood, since a habitat loads in waves. Returns the new game book.
 */
export const visitIn = ({ game, care, pets, now, realNow = now }) => {
  if (pets.size === 0) return game

  const day = utcDayOf(now)
  const seenPets = withMealPauses(withMoves(withNewPets(game, care, pets), pets, day), pets, day)
  const noted = withPlayDayIn(seenPets, day)
  const plan = withLadderTwoStarted(noted.plan, dayNumberOf(day))
  const settled = resolveGuessesIn({ ...noted, plan }, pets, now)

  // Seven presses of Next day are not a week away. Keep elapsed time separate from
  // the sample clock, which advances just one day even after a long absence.
  const previous = game.lastVisit?.realAt ?? game.lastVisit?.at
  const returning = Number.isFinite(previous) && realNow - previous >= RETURN_AFTER_MS
  const welcome = returning
    ? welcomeOf(settled, pets, now, true)
    : isWelcomeDue(settled, now) ? welcomeOf(settled, pets, now) : settled.welcome

  const moods = { ...settled.lastVisit?.moods, ...moodsOf(pets) }
  const seen = { ...settled.lastVisit?.seen, ...seenPetsOf(pets) }

  const lastVisit = { at: now, moods, seen }
  if (realNow !== now) lastVisit.realAt = realNow

  return { ...settled, welcome, lastVisit }
}

// Closing the card takes the guesses it showed, so a result never waits on the pet for days
// after: { ok, treats, right, collected }, 0 of each when none waited. A card that showed the
// week in review (welcome.week) marks it seen, so it shows again in WEEK_SHOWN_EVERY_DAYS days.
export const closeWelcomeIn = (world) => {
  const taken = collectAllIn(world)
  const game = taken.change.ok ? taken.game : world.game
  const { treats = 0, right = 0, collected = 0 } = taken.change
  const seen = world.game.welcome ? weekSeenIn(game, utcDayOf(world.now)) : game

  return {
    game: { ...seen, welcome: null },
    care: world.care,
    change: { ok: true, treats, right, collected }
  }
}
