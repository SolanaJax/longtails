import { SCHOOL_LOOK_NAMES } from '@/app/components/school/schoolWords'
import { LEVEL_NAMES } from '@/app/lib/game/levels'
import { isBackedPet } from '@/app/lib/game/lightPet'
import { MOODS } from '@/app/lib/pet/contract'
import { GUESS_WORDS, MOOD_WORDS } from '@/app/lib/words'

// Words and states for the free play screens: the play keys, the guess, the bond, the jar and
// the welcome back card. Pure, so every case is tested. Free things say "treat", real money
// says "meal".

export const LOOK_NAMES = {
  none: 'None',
  bow: 'Bow',
  flower: 'Flower',
  partyHat: 'Party hat',
  shades: 'Shades',
  beanie: 'Beanie',
  headphones: 'Headphones',
  hat: 'Hat',
  halo: 'Halo',
  crown: 'Crown',
  ...SCHOOL_LOOK_NAMES,
  calendarHat: 'Calendar hat',
  scarf: 'Friendship scarf'
}

export const lookNameOf = (key) => LOOK_NAMES[key] ?? key

export const TREAT_WHY = {
  cannotEat: 'Ghosts and eggs don\'t eat treats.',
  full: 'Full of treats today. More tomorrow.',
  noTreats: 'No treats yet. Walk a pet to earn some.'
}

const treatReasonOf = ({ pet, treats, ghost, egg }) => {
  if (ghost || egg) return 'cannotEat'
  if (pet.treatsLeft < 1) return 'full'
  if (treats < 1) return 'noTreats'

  return null
}

/**
 * The Treat key: whether it works now and why not. A pet full of treats for today shows a tick.
 * @param {{ pet: Object, treats: number, ghost: boolean, egg: boolean }} facts
 */
export const treatKeyOf = (facts) => {
  const reason = treatReasonOf(facts)

  return {
    key: 'treat',
    label: 'Treat',
    available: reason === null,
    why: reason ? TREAT_WHY[reason] : null,
    dim: reason !== null,
    done: reason === 'full',
    badge: null
  }
}

const SAID_GM = 'Said gm today.'

/**
 * The gm key once gm was said to this pet today: a tick, and one line on tap. A comfort, cheer
 * or rest the pet still wants keeps it open, since gm answers those too.
 * @param {{ item: Object, greeted: boolean, touchWaiting: boolean }} facts item is the dock's
 *   gm key
 */
export const gmKeyOf = ({ item, greeted, touchWaiting }) => {
  if (!item.available || !greeted || touchWaiting) return item

  return { ...item, available: false, why: SAID_GM, dim: true, done: true }
}

const NO_WALK = 'Ghosts don\'t walk.'

/**
 * The Walk key. A walk that would not pay today still works, for fun. No mark on the key: a "+"
 * meant nothing to a new player, and the walk itself says what it pays. On the token page there
 * is no game and walks are only for fun.
 * @param {{ ghost: boolean }} facts
 */
export const walkKeyOf = ({ ghost }) => ({
  key: 'walk',
  label: 'Walk',
  available: !ghost,
  why: ghost ? NO_WALK : null,
  dim: ghost,
  badge: null
})

// Only when the rules give no reason of their own.
const NO_GUESS = 'No guess for this one right now.'

/**
 * The Guess key. It opens the guess panel whenever there is something to show in it: a guess to
 * make, one waiting to settle, or a result to collect. Else it says why not, in the rules' words
 * (pet.guessStop: "Asleep: too few trades to move its price. No guesses until it wakes up.").
 */
export const guessKeyOf = (facts) => {
  const { pet } = facts
  const showable = pet.canGuess || Boolean(pet.guess) || Boolean(pet.result)
  const why = showable ? null : pet.guessStop ?? NO_GUESS

  return {
    key: 'guess',
    label: 'Guess',
    available: showable,
    why,
    dim: !showable,
    badge: pet.result ? '!' : null
  }
}

// Beat the plan wants a coin whose price moves: no eggs or ghosts, and no stablecoin or staking
// token (isBackedPet), whose month is flat or SOL's.
export const canPlan = (state) => {
  return state.stage !== 'ghost' && state.stage !== 'egg' && !isBackedPet(state)
}

/**
 * The "Beat the plan" key, once the Plans lesson is done. No "+" mark, like Walk.
 */
export const planKeyOf = () => ({
  key: 'plan',
  label: 'Plan',
  available: true,
  why: null,
  dim: false,
  badge: null
})

/**
 * "Right 3 of 8". Reads the new { right, total } calls, or the older count of right calls.
 * @param {{ calls?: { right: number, total: number }, rightCalls?: number }} pet
 */
export const rightCallsText = (pet) => {
  if (pet?.calls) return `Right ${ pet.calls.right } of ${ pet.calls.total }`

  return `Right calls: ${ pet?.rightCalls ?? 0 }`
}

// The record with its lesson once there are enough guesses, labelled with whose it is: "All
// pets: Right 3 of 8. Always saying flat: 4 of 8. Nobody knows tomorrow." (calls.line), else
// just "POND: Right 1 of 2." with the same label.
export const callsLineOf = (calls, label) => {
  if (!calls?.total) return null

  return calls.line ?? `${ label }: Right ${ calls.right } of ${ calls.total }.`
}

// "You said up. Come back tomorrow."
export const guessWaitingText = (choice) => {
  return `You said ${ GUESS_WORDS[choice].toLowerCase() }. Come back tomorrow.`
}

export const levelNameOf = (level) => LEVEL_NAMES[level - 1] ?? `Level ${ level }`

const articleOf = (look) => {
  const name = lookNameOf(look).toLowerCase()
  if (name.endsWith('s')) return 'some'

  return /^[aeiou]/.test(name) ? 'an' : 'a'
}

const wearText = (look) => `It can wear ${ articleOf(look) } ${ lookNameOf(look).toLowerCase() } now.`

// "It can wear a bow now.", or null for a level with no new look.
export const unlockLineOf = (look) => (look ? wearText(look) : null)

// "Level 2: Buddy. It can wear a bow now."
export const levelLineOf = ({ to, look }) => {
  const head = `Level ${ to }: ${ levelNameOf(to) }.`

  return look ? `${ head } ${ wearText(look) }` : head
}

/**
 * The treat jar's state on the daily strip.
 * @param {{ gift: Object, goals: Object }} game
 * @returns {{ state: 'ready'|'sealed'|'open', text: string }}
 */
export const jarOf = ({ gift, goals }) => {
  if (gift.ready) return { state: 'ready', text: `Open jar · ${ gift.treats } treats` }
  if (gift.packed) return { state: 'sealed', text: `${ gift.treats } treats tomorrow` }

  const label = gift.treats === 7 ? 'Big jar' : 'Jar'

  return { state: 'open', text: `${ label }: ${ goals?.done ?? 0 } of 3 goals` }
}

const moodWordOf = (mood) => (MOOD_WORDS[mood] ?? mood).toLowerCase()

export const moodChangeText = ({ symbol, from, to }) => {
  return `${ symbol } ${ moodWordOf(from) } to ${ moodWordOf(to) }`
}

// MOODS runs from the best mood to the worst, so a smaller index is better.
export const moodTrendOf = ({ from, to }) => {
  const step = MOODS.indexOf(from) - MOODS.indexOf(to)
  if (step === 0) return 'same'

  return step > 0 ? 'better' : 'worse'
}

// Days played together, worded apart from how long the wallet has held the coin.
export const daysTogetherText = (days) => {
  const count = Math.max(1, days)

  return `Played together: ${ count } ${ count === 1 ? 'day' : 'days' }`
}

// What the bond bar counts: bond points into this level, "Bond 3 / 5 to level 2".
export const bondPointsText = (level) => {
  if (level.need === null) return 'Top level'

  return `Bond ${ level.into } / ${ level.need } to level ${ level.level + 1 }`
}
