import { FLAME_MILESTONES, flamePrize } from '@/app/lib/game/flame'
import { DAY, HOUR } from '@/app/lib/format'
import { GUESS_CHOICES, petGameIn, todayIn, withPetGame } from '@/app/lib/game/book'
import {
  BARE,
  EARNED_LOOKS,
  FRIEND_LOOK,
  FRIEND_LOOK_AT,
  LADDER_LOOK,
  isLook,
  levelChangeOf,
  levelOf,
  lookLadderOf,
  lookOfLevel,
  looksAt
} from '@/app/lib/game/levels'
import { addBond, applyCare, utcDayOf } from '@/app/lib/pet/care'
import { CONDITION, NEED, STAGE } from '@/app/lib/pet/engine/names'
import { withPlayedDayIn } from '@/app/lib/game/week'
import { guessLineOf, guessRuleLineOf } from '@/app/lib/game/words'
import { guessBucketsWords } from '@/app/lib/words'
import { LADDER } from '@/app/lib/plan/ladder'
import { schoolLooksOf } from '@/app/lib/school/path'

// The rules of free play. Pure: every action takes a world { game, care, pets, now } and returns
// { game, care, change }. `game` is the game book (game/book.js), `care` the care book of the
// same scope (bond lives there), `pets` a Map of mint to the pet's state, and `change` what
// happened, for the screen to animate. A refused action returns the same books and
// { ok: false, reason }.
//
// Days are UTC days. Treats never cost money. Rewards follow thinking: a lesson, a quiz, a
// guess, a pet's question or a walk with a treat grabbed. A tap (gm, a need answered) and a
// meal (real or pretend) earn no treats and no bond.

export const TREATS_PER_PET_PER_DAY = 5

// Walks and "Beat the plan" rounds share this many paid plays a day across the wallet.
export const PAID_PLAYS_PER_DAY = 2
export const PAID_WALKS_PER_DAY = PAID_PLAYS_PER_DAY

// A guess is on the coin's move from its price at the guess to its price when the guess settles
// (20 hours or more later), in whole percent as the screen shows it: up from +band, down from
// -band, flat in between. Each coin has its own band, about two thirds of its usual 24 hour
// move (guessBandOf), so up, flat and down come out about as often as each other: on a coin
// that moves 6% a day, 4% is a real move. 7 is the band for a coin whose usual move is not
// known yet. Every right guess pays the same, so no button is the better bet.
export const GUESS_LINE_PERCENT = 7
export const GUESS_TREATS = { right: 2, wrong: 0 }

// The old per-button pays, kept for the screens that still read them: all the same now.
export const GUESS_PAYS = Object.fromEntries(GUESS_CHOICES.map((key) => [key, GUESS_TREATS.right]))

/**
 * What a right guess pays: the same for every button.
 * @returns {number}
 */
export const guessPayOf = () => GUESS_TREATS.right

// Under the buttons: "Up: +7% or more. Flat: less than 7% either way. Down: -7% or more."
export const GUESS_BUCKETS_LINE = guessBucketsWords(GUESS_LINE_PERCENT)

// Under the buttons: "Up means it rises 7% or more from your guess to when it settles, 20 hours
// or more later. Down means it falls 7% or more, flat anything in between. A right guess pays 2
// treats."
export const GUESS_PAY_LINE = guessRuleLineOf({ line: GUESS_LINE_PERCENT, pay: GUESS_TREATS.right })

// The old name, kept for the screens that still call it. Backing is gone, so it is one line.
export const guessPayLineOf = () => GUESS_PAY_LINE

/**
 * What a move in percent counts as: 'up', 'flat' or 'down', with `band` the coin's guess band
 * (guessBandFor). Null when not known.
 * @param {number|null} move
 * @param {number} [band]
 */
export const guessOutcomeOf = (move, band = GUESS_LINE_PERCENT) => {
  if (!Number.isFinite(move)) return null
  if (move >= band) return 'up'
  if (move <= -band) return 'down'

  return 'flat'
}

// A usual move needs this many days of moves. The visits keep this many, one a UTC day.
export const USUAL_MOVE_FROM_DAYS = 3
export const MOVES_KEPT = 14

const medianOf = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * A coin's usual 24 hour move, up or down, in whole percent (1 at least): the median size of
 * its daily moves. Null with fewer than USUAL_MOVE_FROM_DAYS of them.
 * @param {number[]} moves Daily moves in percent
 */
export const usualMoveOfMoves = (moves) => {
  const sizes = (moves ?? []).filter(Number.isFinite).map(Math.abs)
  if (sizes.length < USUAL_MOVE_FROM_DAYS) return null

  return Math.max(1, Math.round(medianOf(sizes)))
}

const isClose = (value) => Number.isFinite(value) && value > 0

/**
 * The usual move from day closes, oldest first (usualMoveOfMoves of the moves between them).
 * @param {number[]} closes
 */
export const usualMoveOf = (closes) => {
  const usable = (closes ?? []).filter(isClose)
  const moves = usable.slice(1).map((close, index) => (close / usable[index] - 1) * 100)

  return usualMoveOfMoves(moves)
}

/**
 * The guess band for a usual move: about two thirds of it, in whole percent, at least 1.
 * GUESS_LINE_PERCENT when the usual move is not known.
 * @param {number|null} usual
 */
export const guessBandOf = (usual) => {
  if (!Number.isFinite(usual)) return GUESS_LINE_PERCENT

  return Math.max(1, Math.round(usual * 2 / 3))
}

/**
 * A pet's usual move: `usualMove` when the screen passes one (the sample's past days), else the
 * moves the visits saw (game book `moves`). Null when neither has enough days.
 * @param {Object} pet
 * @param {Object} petGame
 */
export const usualMoveFor = (pet, petGame) => {
  if (Number.isFinite(pet?.usualMove)) return pet.usualMove

  return usualMoveOfMoves((petGame?.moves ?? []).map((row) => row.move))
}

export const guessBandFor = (pet, petGame) => guessBandOf(usualMoveFor(pet, petGame))

// A band saved with a guess. A guess saved before bands settles on GUESS_LINE_PERCENT.
const bandOfGuess = (guess) => {
  return Number.isInteger(guess.band) && guess.band >= 1 ? guess.band : GUESS_LINE_PERCENT
}

export const MAX_OPEN_GUESSES = 3
export const GUESS_RESOLVES_AFTER_MS = 20 * HOUR

// Count jars opened, so a break never loses progress toward the bigger seventh jar.
export const JAR_TREATS = 5
export const GIFT_CYCLE = [...Array(6).fill(JAR_TREATS), 7]
export const TREAT_BOND = 1
export const LUCKY_PAT_BOND = 1

// A paid walk pays exactly the treats grabbed (a level holds 4, a long crumb streak adds 1), so
// an idle walk pays none. The walked pet gets 2 bond when a treat was grabbed, none for only
// finishing. WALK_BOND is the most a walk gives.
export const WALK_TREATS = { least: 0, most: 5 }
export const WALK_FINISH_BOND = 0
export const WALK_GRAB_BOND = 2
export const WALK_BOND = WALK_FINISH_BOND + WALK_GRAB_BOND

// The question at a walk's end ("Where would $1 have bought the most coins?") pays 1 treat when
// right, once a day per pet, after that pet's paid walk. It is not a paid play.
export const WALK_ANSWER_TREATS = 1

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const isGhost = (pet) => pet?.stage === STAGE.GHOST
const isEgg = (pet) => pet?.stage === STAGE.EGG

export const takesTreats = (pet) => Boolean(pet) && !isGhost(pet) && !isEgg(pet)

// An asleep coin barely trades, so its price hardly moves: flat would be a free right guess.
// `asleep` is what useGame passes, `conditions` the engine's own list on a full pet.
const isAsleep = (pet) => {
  return pet?.asleep === true || (pet?.conditions ?? []).includes(CONDITION.ASLEEP)
}

export const takesGuesses = (pet) => takesTreats(pet) && !pet.isStablecoin && !isAsleep(pet)

const bondIn = (care, mint) => care?.[mint]?.bond ?? 0

/**
 * The pet wears nothing the player picked: what its kind wears, a unit look the school put on,
 * or a level look its level up put on. Only then does a new level look go on by itself.
 * @param {Object} petGame
 */
export const wearsNoPickOf = (petGame) => {
  return petGame.wear === null || petGame.wearAuto || petGame.wearLevel
}

// What a level change does with its look: `lookWorn` true when it goes on by itself, false when
// the level up offers it ("Put it on?") because the pet wears a look the player picked.
/**
 * The order this pet unlocks its looks in: its own shuffle with its saved first look first
 * (lookLadderOf, game book `firstLook`). Pass it where levels.js takes a mint.
 * @param {Object} game
 * @param {string} mint
 */
export const ladderIn = (game, mint) => lookLadderOf(mint, petGameIn(game, mint).firstLook)

const withLookWorn = (level, petGame) => ({
  ...level,
  lookWorn: level.look !== null && wearsNoPickOf(petGame)
})

// Adds bond in the care book and says what it did to the level. With no points it still counts
// today as a day together: a walk, a pat or a question answered is time with the pet, whatever
// it paid. Leaving the book as is lost those days ("Played together: 1 day" after three).
export const withBond = (world, mint, points) => {
  const before = bondIn(world.care, mint)
  const record = addBond(world.care?.[mint] ?? null, points, world.now)
  const care = { ...world.care, [mint]: record }
  const level = levelChangeOf(before, record.bond, ladderIn(world.game, mint))

  return { care, level: withLookWorn(level, petGameIn(world.game, mint)) }
}

// The fields that put a level look on by itself.
const levelLookOf = (look) => ({ wear: look, wearAuto: false, wearLevel: true })

// A level change shown by the action's own animation is seen, so it does not show again. A look
// that goes on by itself (`lookWorn`) goes on in the same save: put on later (when the animation
// lands), a reload or a closed sheet in between lost it for good, since the level was seen.
export const seenIn = (game, mint, level) => {
  const look = level.lookWorn ? levelLookOf(level.look) : {}

  return withPetGame(game, mint, { seenLevel: level.levelAfter, ...look })
}

// The day flame: days with at least one goal done. It only goes up, and these counts are a
// moment the screens play.
export { FLAME_MILESTONES }

const litOn = (flame, day) => {
  if (flame.lastDay && day <= flame.lastDay) return { flame, milestone: null }

  const days = flame.days + 1

  return {
    flame: { days, lastDay: day },
    milestone: FLAME_MILESTONES.includes(days) ? days : null
  }
}

export const flameOf = (flame, day) => ({
  days: flame.days,
  litToday: flame.lastDay === day,
  next: FLAME_MILESTONES.find((count) => count > flame.days) ?? null
})

// learn: a lesson, or a quiz with 2 or more right. care: one pet answered, its question or its
// check-up question. guess: a guess about tomorrow. A paid catch also counts for care.
export const GOALS = ['learn', 'care', 'guess']

/**
 * Marks one of today's goals done. Lights today's flame, and packs the gift when all three are
 * done and no other gift waits. Returns { game, giftPacked, milestone }.
 */
export const withGoal = (game, goal, day) => {
  const today = { ...todayIn(game, day), [goal]: true }
  const allDone = GOALS.every((key) => today[key])
  const packs = allDone && game.gift.packedDay === null
  const gift = packs ? { ...game.gift, packedDay: day } : game.gift
  const { flame, milestone } = litOn(game.flame, day)

  // A goal makes the day a day of play, for the week in review and the week test.
  const played = withPlayedDayIn(game, day)

  const treats = played.treats + flamePrize(milestone)

  return { game: { ...played, today, gift, flame, treats }, giftPacked: packs, milestone }
}

const treatsTodayOf = (petGame, day) => (petGame.treatDay === day ? petGame.treatsToday : 0)

export const treatsLeftFor = (pet, petGame, day) => {
  if (!takesTreats(pet)) return 0

  return TREATS_PER_PET_PER_DAY - treatsTodayOf(petGame, day)
}

/**
 * Says gm to a pet: answers its greet need, a day together. Hearts and a happy pet, but no bond
 * and no treat: a tap is not thinking. It is not one of the daily goals.
 */
export const greetIn = (world, mint) => {
  const { game, care, now } = world
  const day = utcDayOf(now)
  const answered = care?.[mint]?.answered?.[NEED.GREET]
  if (isGhost(world.pets.get(mint))) return refused(world, 'ghost')
  if (utcDayOf(answered) === day) return refused(world, 'greeted')

  const bond = bondIn(care, mint)
  const record = applyCare(care?.[mint] ?? null, NEED.GREET, now)
  const today = todayIn(game, day)

  return {
    game: { ...game, today: { ...today, gm: true } },
    care: { ...care, [mint]: record },
    change: { ok: true, treats: 0, bond: 0, ...levelChangeOf(bond, bond, mint), lookWorn: false }
  }
}

const wholeCount = (count) => (Number.isInteger(count) && count > 0 ? count : 1)

/**
 * Gives `count` treats to a pet (1 by default): +1 bond each. A pet takes 5 a day, ghosts and
 * eggs none. Gives as many as the wallet has and the pet still takes, at least 1.
 * reasons: noTreats, cannotEat (ghost, egg), full (5 today)
 */
export const giveTreatIn = (world, mint, count = 1) => {
  const { game, now } = world
  const day = utcDayOf(now)
  const pet = world.pets.get(mint)
  const petGame = petGameIn(game, mint)

  if (game.treats < 1) return refused(world, 'noTreats')
  if (!takesTreats(pet)) return refused(world, 'cannotEat')

  const left = treatsLeftFor(pet, petGame, day)
  if (left < 1) return refused(world, 'full')

  const given = Math.min(wholeCount(count), game.treats, left)
  const bond = given * TREAT_BOND
  const { care, level } = withBond(world, mint, bond)

  const fed = withPetGame({ ...game, treats: game.treats - given }, mint, {
    treatDay: day,
    treatsToday: treatsTodayOf(petGame, day) + given
  })

  return {
    game: seenIn(fed, mint, level),
    care,
    change: { ok: true, treats: -given, given, bond, ...level }
  }
}

// Why a pet takes no guess now, or null when it can take one. The first match wins.
const GUESS_STOPS = [
  { isMatch: ({ pet }) => isGhost(pet), line: 'Ghosts don\'t move. No guesses.' },
  { isMatch: ({ pet }) => isEgg(pet), line: 'Still an egg. Guesses once it hatches.' },
  { isMatch: ({ pet }) => pet?.isStablecoin, line: 'Pegged to $1, so there is nothing to guess.' },
  {
    isMatch: ({ pet }) => isAsleep(pet),
    line: 'Asleep: too few trades to move its price. No guesses until it wakes up.'
  },
  { isMatch: ({ petGame }) => petGame.guess !== null, line: 'Your guess is waiting to settle.' },
  { isMatch: ({ petGame }) => petGame.result !== null, line: 'Collect your last guess first.' },
  { isMatch: ({ petGame, day }) => petGame.guessDay === day, line: 'Guessed today. More tomorrow.' },
  { isMatch: ({ pet }) => !isMoveKnown(pet), line: 'Its price move is not known yet.' },
  {
    isMatch: ({ open }) => open >= MAX_OPEN_GUESSES,
    line: `${ MAX_OPEN_GUESSES } guesses are waiting. One settles first.`
  }
]

/**
 * Why a pet takes no guess now, in one line, or null when it can: "Asleep: too few trades to
 * move its price. No guesses until it wakes up."
 */
export const guessStopOf = (world, mint) => {
  const facts = {
    pet: world.pets.get(mint),
    petGame: petGameIn(world.game, mint),
    day: utcDayOf(world.now),
    open: openGuessesIn(world.game, world.pets)
  }

  return GUESS_STOPS.find((row) => row.isMatch(facts))?.line ?? null
}

// Why a pet takes no more treats now, or null when it takes one.
const TREAT_STOPS = [
  { isMatch: ({ pet }) => isGhost(pet), line: 'Ghosts don\'t eat treats.' },
  { isMatch: ({ pet }) => isEgg(pet), line: 'Still an egg. Treats once it hatches.' },
  { isMatch: ({ left }) => left < 1, line: 'Full of treats today. More tomorrow.' }
]

export const treatStopOf = (pet, petGame, day) => {
  const facts = { pet, left: treatsLeftFor(pet, petGame, day) }

  return TREAT_STOPS.find((row) => row.isMatch(facts))?.line ?? null
}

// The first lucky pat of a pet each day: +1 bond.
export const luckyPatIn = (world, mint) => {
  const day = utcDayOf(world.now)
  if (petGameIn(world.game, mint).luckyDay === day) return refused(world, 'patted')

  const { care, level } = withBond(world, mint, LUCKY_PAT_BOND)
  const game = withPetGame(world.game, mint, { luckyDay: day })

  return {
    game: seenIn(game, mint, level),
    care,
    change: { ok: true, treats: 0, bond: LUCKY_PAT_BOND, ...level }
  }
}

export const walkTreatsFor = ({ treats }) => {
  return Math.max(WALK_TREATS.least, Math.min(WALK_TREATS.most, treats))
}

export const hasPaidPlayLeft = (game, day) => todayIn(game, day).paidPlays < PAID_PLAYS_PER_DAY

// Counts one paid play (a walk or a plan round) in today's shared limit.
export const withPaidPlay = (game, day) => {
  const today = todayIn(game, day)

  return { ...game, today: { ...today, paidPlays: today.paidPlays + 1 } }
}

// Only the pet's first walk of the day pays, within the wallet's 5 paid plays a day.
export const walkPaysFor = (game, petGame, day) => {
  return petGame.walkPaidDay !== day && hasPaidPlayLeft(game, day)
}

const whole = (value) => (Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0)

const cleanWalk = ({ treats, streak, crumbs, total }) => ({
  treats: whole(treats),
  streak: whole(streak),
  crumbs: whole(crumbs),
  total: whole(total)
})

// The best walk keeps the longest streak and the most treats, each on its own.
const bestOf = (walk, best) => ({
  streak: Math.max(walk.streak, best?.streak ?? 0),
  treats: Math.max(walk.treats, best?.treats ?? 0)
})

const isBetterWalk = (walk, best) => {
  return best === null || walk.streak > best.streak || walk.treats > best.treats
}

export const walkBondFor = (walk) => WALK_FINISH_BOND + (walk.treats > 0 ? WALK_GRAB_BOND : 0)

/**
 * A finished walk: `treats` grabbed (0 to 5), the longest crumb `streak`, `crumbs` and `total`
 * on the level. The pet's first walk today pays the treats grabbed, 0 to 5, and gives it 2
 * bond when a treat was grabbed. An idle walk pays nothing. The best walk is kept either way.
 * A paid catch on a player-controlled walk also counts toward care.
 */
export const finishWalkIn = (world, mint, result) => {
  const { game, now } = world
  const day = utcDayOf(now)
  const walk = cleanWalk(result ?? {})
  const petGame = petGameIn(game, mint)
  const pays = walkPaysFor(game, petGame, day)
  const treats = pays ? walkTreatsFor(walk) : 0
  const newBest = isBetterWalk(walk, petGame.bestWalk)
  const best = bestOf(walk, petGame.bestWalk)
  const bond = pays ? walkBondFor(walk) : 0
  const { care, level } = withBond(world, mint, bond)

  const paidFor = pays ? withPaidPlay(game, day) : game
  const counted = { ...paidFor, treats: game.treats + treats }

  const walked = withPetGame(counted, mint, {
    bestWalk: best,
    walkPaidDay: pays ? day : petGame.walkPaidDay
  })

  // Only a level the walk itself reached counts as shown, so a care level-up still shows.
  const levelled = level.levelAfter > level.levelBefore
  const today = todayIn(walked, day)
  const marked = { ...walked, today: { ...today, walk: true } }
  const active = result?.active !== false && treats > 0 && takesTreats(world.pets.get(mint))
  const goal = active
    ? withGoal(marked, 'care', day)
    : { game: marked, giftPacked: false, milestone: null }

  return {
    game: levelled ? seenIn(goal.game, mint, level) : goal.game,
    care,
    change: {
      ok: true,
      treats,
      paid: pays,
      bond,
      ...level,
      best,
      newBest,
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}

/**
 * The walk's end question answered: `{ right }`. Pays WALK_ANSWER_TREATS when right, this pet's
 * walk paid today and no walk answer paid for it today (`walkAnswerDay`). Not a paid play, no
 * bond, not a goal. `{ ok, treats: 0 | 1 }`. reasons: unknown (a pet not on screen)
 */
export const answerWalkIn = (world, mint, answer) => {
  const unpaid = (change) => ({ game: world.game, care: world.care, change })
  if (!world.pets.has(mint)) return unpaid({ ok: false, reason: 'unknown', treats: 0 })

  const day = utcDayOf(world.now)
  const petGame = petGameIn(world.game, mint)
  const walkPaid = petGame.walkPaidDay === day
  const answerPaid = petGame.walkAnswerDay === day
  const pays = answer?.right === true && walkPaid && !answerPaid
  if (!pays) return unpaid({ ok: true, treats: 0 })

  const paid = { ...world.game, treats: world.game.treats + WALK_ANSWER_TREATS }
  const game = withPetGame(paid, mint, { walkAnswerDay: day })

  return { game, care: world.care, change: { ok: true, treats: WALK_ANSWER_TREATS } }
}

const isOpenGuessOn = (pets) => ([mint, petGame]) => petGame.guess !== null && pets.has(mint)

// Open guesses of the pets on screen. A sold pet's guess does not hold a place.
export const openGuessesIn = (game, pets) => {
  return Object.entries(game.pets).filter(isOpenGuessOn(pets)).length
}

const isChange24h = (vital) => vital.key === 'change24h'

/**
 * The pet's 24 hour move in whole percent as the screen shows it: `move24h` (useGame passes
 * it), else the pet's own 24 hour row. Null when not known. A guess saved without a price
 * settles on it.
 * @param {Object} pet
 */
export const guessMoveOf = (pet) => {
  if (Number.isFinite(pet?.move24h)) return pet.move24h

  const value = (pet?.vitals ?? []).find(isChange24h)?.value

  return Number.isFinite(value) ? Math.round(value) : null
}

const isMoveKnown = (pet) => guessMoveOf(pet) !== null

const isPrice = (value) => Number.isFinite(value) && value > 0

const priceOf = (pet) => (isPrice(pet?.priceUsd) ? pet.priceUsd : null)

/**
 * What a guess settles on: { move, since }. With a price saved at the guess, the move from that
 * price to the pet's price now, in whole percent (`since: 'guess'`). A guess saved without one
 * (before guesses kept the price, or a pet with no price then) settles on the 24 hour move
 * (`since: 'day'`). Null while the number it needs is not known.
 * @param {{ price?: number|null }} guess
 * @param {Object} pet
 */
export const guessSettleOf = (guess, pet) => {
  if (!isPrice(guess.price)) {
    const move = guessMoveOf(pet)

    return move === null ? null : { move, since: 'day' }
  }

  const now = priceOf(pet)
  if (now === null) return null

  return { move: Math.round((now / guess.price - 1) * 100), since: 'guess' }
}

// A pet needs a known 24 hour move to be guessed on: it is the move a guess settles on when no
// price was there to save.
export const canGuessFor = (world, mint) => {
  const day = utcDayOf(world.now)
  const pet = world.pets.get(mint)
  const petGame = petGameIn(world.game, mint)
  const isFree = petGame.guess === null && petGame.result === null && petGame.guessDay !== day

  return takesGuesses(pet) &&
    isMoveKnown(pet) &&
    isFree &&
    openGuessesIn(world.game, world.pets) < MAX_OPEN_GUESSES
}

/**
 * "Up, flat or down by tomorrow?" `choice` is 'up', 'flat' or 'down'. Costs nothing.
 * reasons: badChoice, cannotGuess
 */
export const guessIn = (world, mint, choice) => {
  if (!GUESS_CHOICES.includes(choice)) return refused(world, 'badChoice')
  if (!canGuessFor(world, mint)) return refused(world, 'cannotGuess')

  const { now } = world
  const day = utcDayOf(now)
  const pet = world.pets.get(mint)
  const band = guessBandFor(pet, petGameIn(world.game, mint))
  const guess = { choice, at: now, price: priceOf(pet), band }
  const guessed = withPetGame(world.game, mint, { guess, guessDay: day })
  const goal = withGoal(guessed, 'guess', day)

  return {
    game: goal.game,
    care: { ...world.care, [mint]: addBond(world.care?.[mint] ?? null, 0, now) },
    change: { ok: true, giftPacked: goal.giftPacked, milestone: goal.milestone }
  }
}

const isDue = (petGame, now) => {
  return petGame.guess !== null && now - petGame.guess.at >= GUESS_RESOLVES_AFTER_MS
}

// The settled guess with the real move, what it counts as, and one line that says both.
const resultOf = (guess, pet, now) => {
  const { move, since } = guessSettleOf(guess, pet)
  const band = bandOfGuess(guess)
  const outcome = guessOutcomeOf(move, band)
  const right = guess.choice === outcome
  const name = pet.symbol || pet.name || 'It'
  const said = { choice: guess.choice, name, move, outcome, since, line: band }

  return {
    choice: guess.choice,
    outcome,
    move,
    band,
    since,
    right,
    treats: right ? GUESS_TREATS.right : GUESS_TREATS.wrong,
    at: now,
    line: guessLineOf(said)
  }
}

const canSettle = (petGame, pet) => guessSettleOf(petGame.guess, pet) !== null

/**
 * Settles every guess made 20 hours or more ago on the move from the price saved at the guess
 * to the pet's price now (`priceUsd`), whole percent as shown, so it measures exactly the time
 * since the guess. A guess saved without a price settles on the 24 hour move (`move24h`). The
 * treats wait for collectGuessIn. A pet not on screen, or with no price (or move) known, keeps
 * its guess until it is. The pets carry `symbol` for the result's line.
 */
export const resolveGuessesIn = (game, pets, now) => {
  const due = Object.entries(game.pets).filter(([mint, petGame]) => {
    return pets.has(mint) && isDue(petGame, now) && canSettle(petGame, pets.get(mint))
  })

  const settle = (book, [mint, petGame]) => withPetGame(book, mint, {
    guess: null,
    result: resultOf(petGame.guess, pets.get(mint), now)
  })

  return due.reduce(settle, game)
}

const withCall = (calls, right) => ({
  right: calls.right + (right ? 1 : 0),
  total: calls.total + 1
})

// The record also counts the moves that came out flat, what saying flat every time would have
// got.
const withRecord = (record, { right, outcome }) => ({
  ...withCall(record, right),
  flat: record.flat + (outcome === 'flat' ? 1 : 0)
})

const collectedIn = (game, mint) => {
  const petGame = petGameIn(game, mint)
  const { result } = petGame

  const counted = {
    ...game,
    treats: game.treats + result.treats,
    calls: withCall(game.calls, result.right),
    record: withRecord(game.record, result)
  }

  return withPetGame(counted, mint, {
    result: null,
    calls: withCall(petGame.calls, result.right),
    record: withRecord(petGame.record, result)
  })
}

// Takes the treats of a settled guess, and counts it in the pet's and the wallet's calls.
export const collectGuessIn = (world, mint) => {
  const { result } = petGameIn(world.game, mint)
  if (!result) return refused(world, 'nothingToCollect')

  const game = collectedIn(world.game, mint)
  const change = { ok: true, treats: result.treats, right: result.right }

  return { game, care: world.care, change }
}

const hasResult = ([, petGame]) => petGame.result !== null

/**
 * Takes every settled guess at once: { ok, treats, right, collected }, the treats in all, how
 * many were right and how many were collected. Counts each in the calls like collectGuessIn.
 */
export const collectAllIn = (world) => {
  const waiting = Object.entries(world.game.pets).filter(hasResult)
  if (waiting.length === 0) return refused(world, 'nothingToCollect')

  const results = waiting.map(([, petGame]) => petGame.result)
  const game = waiting.reduce((book, [mint]) => collectedIn(book, mint), world.game)

  const change = {
    ok: true,
    treats: results.reduce((sum, result) => sum + result.treats, 0),
    right: results.filter((result) => result.right).length,
    collected: results.length
  }

  return { game, care: world.care, change }
}

const giftOpensOn = (packedDay) => Date.parse(`${ packedDay }T00:00:00Z`) + DAY

export const isGiftReady = (gift, now) => {
  return gift.packedDay !== null && now >= giftOpensOn(gift.packedDay)
}

export const giftOf = (gift, now) => ({
  packed: gift.packedDay !== null,
  opensAt: gift.packedDay === null ? null : giftOpensOn(gift.packedDay),
  ready: isGiftReady(gift, now),
  treats: GIFT_CYCLE[gift.step % GIFT_CYCLE.length]
})

// Opens the waiting gift. The cycle only moves on when one is opened.
export const openGiftIn = (world) => {
  const { game, now } = world
  if (!isGiftReady(game.gift, now)) return refused(world, 'notReady')

  const treats = giftOf(game.gift, now).treats
  const gift = { step: (game.gift.step + 1) % GIFT_CYCLE.length, packedDay: null }
  const welcome = game.welcome ? { ...game.welcome, gift: null } : null

  return {
    game: { ...game, treats: game.treats + treats, gift, welcome },
    care: world.care,
    change: { ok: true, treats }
  }
}

// The month ladder's look, once all six months are cleared (plan/ladder.js).
const ladderLooksOf = (game) => {
  const months = game.plan.ladder?.months ?? {}
  const isCleared = (month) => months[month.key]?.cleared === true

  return LADDER.every(isCleared) ? [LADDER_LOOK] : []
}

// The friends' look, once postcards came back from FRIEND_LOOK_AT friends (game/social.js).
const friendLooksOf = (game) => ((game.friends ?? []).length >= FRIEND_LOOK_AT ? [FRIEND_LOOK] : [])

// The looks a pet can wear: those its bond level unlocked, the school looks of the wallet, the
// month ladder's and the friends'.
export const wearableOf = (game, care, mint) => [
  ...looksAt(levelOf(bondIn(care, mint)).level, ladderIn(game, mint)),
  ...schoolLooksOf(game.school),
  ...ladderLooksOf(game),
  ...friendLooksOf(game)
]

/**
 * Picks what the pet wears: a look it has unlocked, 'none' for bare, or null for what its kind
 * wears.
 */
export const wearIn = (world, mint, key) => {
  const unlocked = wearableOf(world.game, world.care, mint)
  const isEarned = (isLook(key) || EARNED_LOOKS.includes(key)) && unlocked.includes(key)
  const allowed = key === null || key === BARE || isEarned
  if (!allowed) return refused(world, 'locked')

  return {
    game: withPetGame(world.game, mint, { wear: key, wearAuto: false, wearLevel: false }),
    care: world.care,
    change: { ok: true, wear: key }
  }
}

/**
 * The screen showed a level-up that came from care (a need answered), not from a game action:
 * { ok, level, look, lookWorn }. Its look goes on by itself only when the pet wears nothing the
 * player picked (`lookWorn`); otherwise the level up offers it.
 */
export const seeLevelUpIn = (world, mint) => {
  const level = levelOf(bondIn(world.care, mint)).level
  const petGame = petGameIn(world.game, mint)
  const isNew = level > (petGame.seenLevel ?? level)
  const look = isNew ? lookOfLevel(level, ladderIn(world.game, mint)) : null
  const lookWorn = look !== null && wearsNoPickOf(petGame)
  const wear = lookWorn ? levelLookOf(look) : {}

  return {
    game: withPetGame(world.game, mint, { seenLevel: level, ...wear }),
    care: world.care,
    change: { ok: true, level, look, lookWorn }
  }
}
