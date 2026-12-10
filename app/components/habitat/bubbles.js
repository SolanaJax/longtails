import { ATTENTION_ROWS, isGhost, needsALook } from '@/app/lib/attention'

// Which pets in the habitat get a speech bubble. A field of bubbles says nothing, so few speak,
// the most important ones, and each thing is said once. Every pet whose check-up question waits
// speaks first (the rules open three a day at most), each with its own words. Then one pet asks
// the player for something (a meal that is due, a quiz, a guess to collect): the one the Next
// button points at, so two asks never fight. The others fill up to three bubbles. Up to three
// unwell pets that did not speak get a small dot on their name tag. Pure, so every case is
// tested.

export const MAX_BUBBLES = 3
export const MAX_ASKS = 1
export const MAX_CHECKUPS = 3

// Short words for the speech bubble over a pet. The full headline is in its sheet.
const BUBBLE_WORDS = {
  weak: 'I feel weak',
  packing: 'Big sellers!',
  thin: 'My pools are draining',
  stuck: 'Your bag is too big',
  devastated: 'Wrecked',
  sad: 'Rough day',
  unwell: 'Feeling off',
  nervous: 'So jumpy',
  worried: 'Bit worried',
  ecstatic: 'Pumping!',
  news: 'News!'
}

// The one pointer a new player gets, see Habitat.
export const WALK_ME = { words: 'Walk me?', trouble: false, art: 'walk', rank: -1 }

const rankOfReason = (reason) => ATTENTION_ROWS.findIndex((row) => row.reason === reason)

// A meal that is due comes right after the worst trouble and before a plain dip. Free play
// news comes after trouble and money.
const MEAL_RANK = rankOfReason('hungry') - 0.5
const PLAY_RANK = rankOfReason('unwell') + 0.5

const MEAL_TIME = { words: 'Meal time', trouble: false, art: 'meal', rank: MEAL_RANK }

// Free play news waiting in the sheet: a guess result to collect, a level-up to see, a pretend
// meal plan to try, a question the pet wants to ask. The plan's ask is said over anything else
// (one pet, once, until a plan starts); the question marks no other bubble.
const PLAY_BUBBLES = {
  guess: { words: 'Guess is in!', trouble: false, art: 'guess', rank: PLAY_RANK, play: true },
  level: { words: 'Level up!', trouble: false, art: null, rank: PLAY_RANK, play: true },
  plan: {
    words: 'Meal plan?',
    trouble: false,
    art: 'plan',
    rank: PLAY_RANK + 0.2,
    play: true,
    over: true
  },
  quiz: {
    words: 'Quiz me?',
    trouble: false,
    art: 'quiz',
    rank: PLAY_RANK + 0.25,
    play: true,
    most: 2,
    quiet: true
  }
}

// Trouble and a meal that is due keep their bubble, with a "!" added.
const isMoneyBubble = (bubble) => bubble.trouble || bubble.art === 'meal'

const withPlayNews = (bubble, news) => {
  if (!news) return bubble

  const play = PLAY_BUBBLES[news]
  if (play.over) return play
  if (bubble && isMoneyBubble(bubble)) return play.quiet ? bubble : { ...bubble, mark: true }

  return play
}

// Until its check-up question is answered, a pet only says something is off, never what
// (checkupWords, a different line for each pet that waits).
const VAGUE = { art: null }

const rowBubbleOf = (row, checkupWords) => {
  const bubble = {
    words: BUBBLE_WORDS[row.reason],
    trouble: row.trouble,
    art: row.trouble ? null : row.reason,
    rank: rankOfReason(row.reason)
  }

  return checkupWords ? { ...bubble, ...VAGUE, words: checkupWords } : bubble
}

// A pet can ask for a check-up with no trouble row of its own (too sick to eat): it still asks,
// as loud as a pet that feels off.
const askingBubbleOf = (checkupWords) => ({
  words: checkupWords,
  trouble: true,
  rank: rankOfReason('unwell'),
  ...VAGUE
})

/**
 * What one pet would say if it could: trouble first, then a meal that is due, then anything
 * else worth a bubble, with free play news from the game on top.
 * @param {{ state: Object, mealDue?: boolean, news?: 'guess'|'level'|'plan'|'quiz'|null,
 *   checkupWords?: string|null, poolsTold?: boolean }} pet mealDue: a planned meal is due
 *   (game.meals.due). checkupWords: its check-up question waits, and this is what it says
 *   (checkupWordsOf). poolsTold: false when the Next button is not about this pet, so its
 *   draining pools stay quiet (a dot still marks it)
 */
// A price move never asks for food or a sale: food follows the meal plan only.
const APPETITE_REASONS = ['hungry', 'full']

// "My pools are draining" sends the player to the Pools lesson, so the pet says it only while
// the Next button is about it (poolsTold): after that the lesson is done for the day.
const speaksOf = (state, poolsTold) => (row) => {
  const quietPools = row.reason === 'thin' && !poolsTold

  return !APPETITE_REASONS.includes(row.reason) && !quietPools && row.isMatch(state)
}

const speakingRowOf = (state, poolsTold) => {
  if (isGhost(state)) return null

  return ATTENTION_ROWS.find(speaksOf(state, poolsTold)) ?? null
}

export const bubbleOf = (pet) => {
  const { state, mealDue = false, news = null, checkupWords = null, poolsTold = true } = pet
  const row = speakingRowOf(state, poolsTold)
  const known = Boolean(row && BUBBLE_WORDS[row.reason])

  const own = [
    { isMatch: () => known && row.trouble, bubble: () => rowBubbleOf(row, checkupWords) },
    { isMatch: () => mealDue, bubble: () => MEAL_TIME },
    { isMatch: () => Boolean(checkupWords), bubble: () => askingBubbleOf(checkupWords) },
    { isMatch: () => known, bubble: () => rowBubbleOf(row, checkupWords) },
    { isMatch: () => true, bubble: () => null }
  ].find((item) => item.isMatch()).bubble()

  return withPlayNews(own, news)
}

const healthOf = (state) => (Number.isFinite(state.health) ? state.health : 100)

const valueOf = (state) => state.holding?.valueUsd ?? 0

// Most important first. On a tie the sicker pet speaks, then the bigger bag.
const byImportance = (a, b) => {
  return a.bubble.rank - b.bubble.rank ||
    healthOf(a.state) - healthOf(b.state) ||
    valueOf(b.state) - valueOf(a.state)
}

const isPlay = (pet) => pet.bubble.play === true

const isMealTime = (pet) => pet.bubble.art === 'meal'

// Red dots go to the unwell pets that did not speak (the header's "unwell", and a check-up
// that waits its turn), the biggest bags first. A field of dots says nothing, like a field of
// bubbles.
export const MAX_DOTS = 3

const byBag = (a, b) => valueOf(b.state) - valueOf(a.state)

const isAsk = (pet) => isPlay(pet) || isMealTime(pet)

const isCheckupPet = (pet) => Boolean(pet.checkupWords)

// A pet checked on today is not unwell any more (the header's count leaves it out too).
const isUnwell = (pet) => {
  return isCheckupPet(pet) || (needsALook(pet.state) && pet.checkupAnswered !== true)
}

// The seats in order: the pets whose check-up waits, then one ask, so a field full of trouble
// still shows there is something to do (the pet the Next button points at, else free play, else
// a meal that is due), then the rest by importance.
const seatingOf = (wanting, nextMint) => {
  const checkups = wanting.filter(isCheckupPet).slice(0, MAX_CHECKUPS)
  const isSeated = (pet) => checkups.includes(pet)
  const rest = wanting.filter((pet) => !isSeated(pet))
  const isNextAsk = (pet) => isAsk(pet) && pet.state.address === nextMint
  const ask = rest.find(isNextAsk) ?? rest.find(isPlay) ?? rest.find(isMealTime) ?? null
  const isOther = (pet) => pet !== ask

  return { checkups, ask, others: rest.filter(isOther) }
}

/**
 * Picks who speaks. With a pointer (a new player's first walk) the pointer is the only bubble.
 * `nextMint` is the pet the Next button points at: its ask is the one said.
 * @param {{ state: Object, mealDue?: boolean, news?: string|null }[]} pets
 * @param {{ pointerMint?: string|null, nextMint?: string|null }} options
 * @returns {Map<string, { bubble: Object|null, dot: boolean }>} by mint
 */
export const pickBubbles = (pets, { pointerMint = null, nextMint = null } = {}) => {
  const wantsSomething = (pet) => pet.bubble && pet.state.address !== pointerMint

  const wanting = pets
    .map((pet) => ({ ...pet, bubble: bubbleOf(pet) }))
    .filter(wantsSomething)
    .sort(byImportance)

  const said = new Map()
  const speakers = new Set()
  let asks = 0

  const seat = (pet) => {
    said.set(pet.bubble.words, (said.get(pet.bubble.words) ?? 0) + 1)
    speakers.add(pet.state.address)
    if (isAsk(pet)) asks += 1
  }

  // Check-ups sit first and need no room check: each one speaks. The rest fill what is left.
  const canSit = (pet) => {
    const { words, most = 1 } = pet.bubble
    const saidEnough = (said.get(words) ?? 0) >= most
    const tooManyAsks = isAsk(pet) && asks >= MAX_ASKS

    return !saidEnough && !tooManyAsks && speakers.size < MAX_BUBBLES
  }

  const { checkups, ask, others } = seatingOf(wanting, nextMint)

  if (!pointerMint) {
    checkups.forEach(seat)
    if (ask && asks < MAX_ASKS) seat(ask)
    others.forEach((pet) => {
      if (canSit(pet)) seat(pet)
    })
  }

  const wants = new Map(wanting.map((pet) => [pet.state.address, pet.bubble]))
  const isQuietUnwell = (pet) => !speakers.has(pet.state.address) && isUnwell(pet)
  const dotted = new Set(
    wanting.filter(isQuietUnwell).sort(byBag).slice(0, MAX_DOTS).map((pet) => pet.state.address)
  )

  const spotOf = (pet) => {
    const mint = pet.state.address
    if (mint === pointerMint) return { bubble: WALK_ME, dot: false }
    if (!wants.has(mint)) return { bubble: null, dot: false }

    const speaks = speakers.has(mint)

    return { bubble: speaks ? wants.get(mint) : null, dot: dotted.has(mint) }
  }

  return new Map(pets.map((pet) => [pet.state.address, spotOf(pet)]))
}
