import { utcDayOf } from '@/app/lib/pet/care'
import { checkupBubbleOf } from '@/app/lib/school/petQuiz'
import { CHECKUP_QUIZ } from '@/app/lib/school/words'

// A pet whose check-up question is not answered yet today. Until it is, nothing on the habitat
// names its trouble: its bubble and its screen reader label say a vague line, its "need a look"
// line only that it wants a check-up, and its picture leaves out the condition art, as its
// sheet does.

export const isCheckupWaiting = (game, mint) => game?.pets?.[mint]?.checkup?.open === true

// When the lib has no line of its own for the pet (its clock is not in yet), the first one.
const [CHECK_ME] = CHECKUP_QUIZ.bubbles

/**
 * What a live pet says while its check-up waits ("I feel off. Check me?"), or null: then its
 * usual words.
 * @param {{ game: Object, pet: { state: Object, care: Object }, now: number|null }} facts
 */
const vagueWordsOf = ({ pet, now }) => {
  if (now === null) return CHECK_ME

  const care = { [pet.state.address]: pet.care.record }

  return checkupBubbleOf({ pet: pet.state, care, day: utcDayOf(now) }) ?? CHECK_ME
}

export const checkupWordsOf = ({ game, pet, now }) => {
  if (!isCheckupWaiting(game, pet.state.address)) return null

  return vagueWordsOf({ pet, now })
}

/**
 * The same lines with no line said twice: a pet whose line is taken says the next free one.
 * The rules open three check-ups a day at most, as many as there are lines, so each pet that
 * waits says its own (a fourth would repeat one).
 * @param {(string|null)[]} lines checkupWordsOf per pet, null when its check-up does not wait
 * @returns {(string|null)[]}
 */
export const distinctWordsOf = (lines) => {
  const used = new Set()

  const ownLineOf = (line) => {
    if (!line) return null

    const isFree = (other) => !used.has(other)
    const own = isFree(line) ? line : CHECKUP_QUIZ.bubbles.find(isFree) ?? line
    used.add(own)

    return own
  }

  return lines.map(ownLineOf)
}

const isCheckupNeed = (need) => need.kind === 'checkup'

/**
 * The same words where the game is not loaded (the pop-out window): every pet that wants a
 * check-up may have a question waiting, so each one says the vague line.
 * @param {{ pet: { state: Object, care: Object }, now: number|null }} facts
 */
export const mayWaitWordsOf = ({ pet, now }) => {
  if (!pet.care.needs.some(isCheckupNeed)) return null

  return vagueWordsOf({ pet, now })
}

// The picture without what is wrong with it: no suitcase, leash or drained pool.
export const withoutConditions = (state) => ({ ...state, conditions: [] })

/**
 * The pet as the habitat shows it while its check-up waits: no condition art, and its headline
 * (its screen reader label) the vague line in place of what is wrong.
 * @param {Object} state
 * @param {string} words checkupWordsOf
 */
export const waitingStateOf = (state, words) => ({
  ...withoutConditions(state),
  headline: words,
  vitals: state.vitals?.filter((row) => row.key !== 'change24h')
})
