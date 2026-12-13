import { prizeLine } from '@/app/lib/game/flame'
import { formatChange, formatCount, formatPrice } from '@/app/lib/format'

// Words and small sums for the school screens. Pure, so every case is tested. The lessons'
// own text is in lib/school/words.js.

export const SCHOOL_LOOK_NAMES = {
  gradCap: 'Grad cap',
  detective: 'Detective hat',
  chefHat: 'Chef hat',
  captain: 'Captain hat',
  nightcap: 'Night cap',
  hardHat: 'Hard hat',
  wizardHat: 'Wizard hat'
}

// A unit's look goes in every pet's wardrobe and on the one pet the player picks, so the words
// name the hat, never "for every pet".
const lookNameOf = (look) => SCHOOL_LOOK_NAMES[look] ?? 'A new look'

// "Prize: Grad cap", or "Won: Grad cap" once the unit is done.
export const prizeTextOf = (look, { won = false } = {}) => {
  return `${ won ? 'Won' : 'Prize' }: ${ lookNameOf(look) }`
}

// "Unit 1 done! You won a grad cap"
export const unitDoneTextOf = ({ unit, look }) => {
  return `Unit ${ unit } done! You won a ${ lookNameOf(look).toLowerCase().replace(/^a /, '') }`
}

/**
 * The rank line and how full the bar is, 0 to 1. The bar draws what the line says: "Expert, 12
 * of 15 to Master" is 12 of 15. Counted from the rank's own start it was empty right after each
 * new rank, next to a line that says most of the way.
 * @param {{ name: string, done: number, next: { name: string, at: number }|null }} rank
 */
export const rankViewOf = (rank) => {
  if (!rank.next) return { line: `${ rank.name }. Every lesson done.`, share: 1 }

  const share = rank.done / rank.next.at

  return {
    line: `${ rank.name }, ${ rank.done } of ${ rank.next.at } to ${ rank.next.name }`,
    share: Math.max(0, Math.min(1, share))
  }
}

// The lifetime score of "Beat the plan", with what it can mean: the record's line (game/view.js
// planRecordOf, plan/words.js recordLineOf) is the score and its luck line, so a lopsided score
// like "You 0, the plan 8" never stands alone.
export const planScoreText = (record) => {
  if (!record?.rounds) return 'Not played yet.'
  if (record.line) return record.line

  return `You ${ record.you }, the plan ${ record.plan }. Who wins a month is mostly luck.`
}

const treatWord = (count) => (count === 1 ? 'treat' : 'treats')

// "3 of 3! +3 treats", "2 of 3, +2 treats", or "0 of 3. New quiz tomorrow." when it could have
// paid and did not (the rules pay one treat a right answer, one quiz a day), or the plain score.
export const quizEndTextOf = ({ right, total, treats, paysToday = false }) => {
  const score = right === total ? `${ right } of ${ total }!` : `${ right } of ${ total }`
  if (!(treats > 0) && paysToday) return `${ score }. New quiz tomorrow.`
  if (!(treats > 0)) return score

  const joiner = right === total ? ' ' : ', '

  return `${ score }${ joiner }+${ treats } ${ treatWord(treats) }`
}

/**
 * What the day flame says when tapped. It never goes back, so a flame not lit today rests.
 * @param {{ days: number, litToday: boolean }} flame
 */
export const flameLineOf = ({ days, litToday }) => {
  if (litToday) return `${ days } day flame. Lit today.`
  if (days === 0) return 'Do one goal to light it.'

  const count = `${ days } ${ days === 1 ? 'day' : 'days' }`

  return `Your flame rested. Still ${ count }. Do one goal to light it.`
}

/**
 * The screens after a lesson: "Lesson done" always, then the unit reveal when a unit was
 * finished. Everything else (a new rank, the flame, the jar, a new game) is a line on one of
 * them, so the end is never more than two taps.
 * @param {Object} change finishLesson's result
 * @returns {string[]}
 */
export const endBeatsOf = (change) => {
  return change.first && change.unitDone
    ? ['done', 'unit']
    : ['done']
}

/**
 * The small lines on the end screens, in order: a new rank, a flame milestone (on the unit
 * reveal when there is one), the sealed jar.
 * @param {Object} change finishLesson's or finishQuiz's result
 * @param {'done'|'unit'} screen
 * @param {{ name: string }} rank the rank now
 */
export const endLinesOf = (change, screen, rank) => {
  const onDone = screen === 'done'
  const flameScreen = change.unitDone ? 'unit' : 'done'
  const newRank = onDone && Boolean(rank) && change.rankAfter !== change.rankBefore
  const flame = Boolean(change.milestone) && screen === flameScreen
  const jar = onDone && change.giftPacked === true

  const rows = [
    { isMatch: newRank, line: () => `New rank: ${ rank.name }` },
    {
      isMatch: flame,
      line: () => `${ change.milestone } day flame! ${ prizeLine(change.milestone) }`
    },
    { isMatch: jar, line: () => 'All three goals done. The jar opens tomorrow.' }
  ]

  return rows.filter((row) => row.isMatch).map((row) => row.line())
}

// The line above a question, first match wins: a wrong answer back again in this lesson (the
// rules' `sameLine` when it is the same question), a question kept from the round before
// (`repeatLine`), or one the player missed another day.
const TAG_ROWS = [
  { isMatch: ({ again, question }) => again && question.same, line: (q) => q.sameLine },
  { isMatch: ({ again }) => again, line: () => 'One more look' },
  { isMatch: ({ question }) => question.repeat, line: (q) => q.repeatLine },
  { isMatch: ({ question }) => question.again, line: () => 'You missed this one before' }
]

/**
 * The tag above a question, or null.
 * @param {{ again: boolean, question: Object }} entry again: back after a miss in this lesson
 */
export const questionTagOf = (entry) => {
  const row = TAG_ROWS.find((one) => one.isMatch(entry))

  return row ? row.line(entry.question) ?? null : null
}

const REVEAL_AFTER = 2

/**
 * Whether a wrong answer ends the question: the second wrong try on it, or one the rules mark
 * `reveal`. The right answer then shows and the player goes on.
 * @param {{ question: Object, tries?: number }} entry the one just answered
 * @param {{ right: boolean }} answer
 */
export const revealsOf = (entry, { right }) => {
  if (right) return false

  return entry.question.reveal === true || (entry.tries ?? 0) + 1 >= REVEAL_AFTER
}

// The same question with its options in another order, for a miss that has no `retry`.
const reshuffledOf = (question) => {
  const options = question.options ?? []
  if (options.length < 2) return question

  return { ...question, options: [...options.slice(1), options[0]] }
}

/**
 * The queue after an answer. A lesson brings a wrong answer back at the end, once, as the
 * rules' `retry` (the same idea about other pets or numbers), else with its options reshuffled:
 * a second wrong try shows the answer instead. The quiz does not: the rules ask a missed one
 * again another day, with `again: true`.
 * @param {{ question: Object, again: boolean, tries?: number }[]} queue
 * @param {{ question: Object, again: boolean, tries?: number }} entry the one just answered
 * @param {{ right: boolean, untilRight: boolean }} answer
 */
export const requeueOf = (queue, entry, { right, untilRight }) => {
  const comesBack = !right && untilRight && !revealsOf(entry, { right })
  if (!comesBack) return queue

  const question = entry.question.retry ?? reshuffledOf(entry.question)

  return [...queue, { question, again: true, tries: (entry.tries ?? 0) + 1 }]
}

// Sums on a decimal grid leave tails like 0.30000000000000004.
const tidy = (value) => Number(value.toPrecision(12))

// Every number written in a text, with what it counts: "$1.2M" is 1,200,000 dollars, "-12%" is
// 12 percent, "1,200" is 1200. Signs are dropped: "down 12%" gives away "-12%" too.
const NUMBER = /(\$?)(\d[\d,]*(?:\.\d+)?)\s?([KMBT](?![a-z]))?(%?)/g

const SCALES = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }

const numbersIn = (text) => [...String(text ?? '').matchAll(NUMBER)].map((found) => {
  const [, dollar, digits, scale, percent] = found
  const unit = dollar ? '$' : percent ? '%' : ''

  return { value: tidy(Number(digits.replace(/,/g, '')) * (SCALES[scale] ?? 1)), unit }
})

const isSameNumber = (a) => (b) => a.unit === b.unit && a.value === b.value

// Whether the clue writes one of the answer's numbers, the same value with the same unit. Whole
// numbers only: the "10" in "10%" or in "100" is not the answer 10.
const writesAnswer = (clue, answerText) => {
  const said = numbersIn(clue)

  return numbersIn(answerText).some((number) => said.some(isSameNumber(number)))
}

/**
 * Whether a question's clue line would print its own answer, so it waits until answered: a
 * guess whose clue holds the number, or a choice whose clue holds the right option's number.
 */
export const clueGivesAway = (question) => {
  const clue = question?.clue
  if (!clue) return false
  if (question.type === 'guess') {
    return writesAnswer(clue, guessValueText(question.answer, question.range))
  }

  if (question.type !== 'choice') return false

  const right = question.options?.find((option) => option.key === question.answer)?.text

  return writesAnswer(clue, right)
}

const COMBO_AT = 3

// The number keys that answer: 1 to 7, as many as a chart has days.
const NUMBER_KEYS = 7

/**
 * The place a number key picks, from 0, or null for any other key. A place past the question's
 * own options picks nothing (keyValuesOf has no value there).
 * @param {string} key A keydown's `key`
 */
export const keyPositionOf = (key) => {
  const number = Number(key)
  const isPick = Number.isInteger(number) && number >= 1 && number <= NUMBER_KEYS

  return isPick ? number - 1 : null
}

/**
 * The pet a number key places in an order question, from 0, or null: never while the "Leave?"
 * check is up (`paused`), and never past the pets shown.
 * @param {{ key: string, count: number, paused: boolean }} press
 */
export const orderKeyPositionOf = ({ key, count, paused }) => {
  const position = keyPositionOf(key)
  const isPlaced = !paused && position !== null && position < count

  return isPlaced ? position : null
}

// "3 in a row!" from the third right answer in a row, or null.
export const comboTextOf = (streak) => (streak >= COMBO_AT ? `${ streak } in a row!` : null)

const mistakeWords = (mistakes) => {
  if (mistakes === 0) return 'No mistakes'

  return `${ mistakes } ${ mistakes === 1 ? 'mistake' : 'mistakes' }`
}

// What a lesson paid and why: "No mistakes: +3", "2 mistakes: +2". Null when it paid nothing.
export const lessonPayTextOf = ({ mistakes, treats }) => {
  if (!(treats > 0)) return null

  return `${ mistakeWords(mistakes) }: +${ treats }`
}

const isWholeDollars = (range) => range.unit === '$' && range.step >= 1

// A guess's number as the slider shows it: "+12%", "34%", "$0.0172", "$133" when the slider
// moves in whole dollars, or a plain "50" for a score.
export const guessValueText = (value, range) => {
  if (isWholeDollars(range)) return `$${ formatCount(value) }`
  if (range.unit === '$') return formatPrice(value)
  if (range.unit !== '%') return String(Math.round(value))
  if (range.min < 0) return formatChange(value)

  return `${ Math.round(value) }%`
}

// A slider's grid: round steps a thumb can land on, a round low and high end, and a round start.
// The rules' range is kept around the answer, only rounded outwards, so the answer stays on it.
const SLIDER_POSITIONS = 150

const NICE = [1, 2, 5, 10]

// The smallest of 1, 2, 5 times a power of ten that is at least `value`.
const niceAtLeast = (value) => {
  const power = 10 ** Math.floor(Math.log10(value))

  return NICE.map((nice) => nice * power).find((nice) => nice >= value * (1 - 1e-9))
}

const onGridOf = (step, round) => (value) => tidy(round(value / step) * step)

// Percents and scores show as whole numbers, so their steps are whole too.
const isWholeUnit = (range) => range.unit === '%' || !range.unit

// The largest of 1, 2, 5 times a power of ten that is at most `value`.
const niceAtMost = (value) => {
  const power = 10 ** Math.floor(Math.log10(value))

  return NICE.map((nice) => nice * power).findLast((nice) => nice <= value * (1 + 1e-9))
}

// Never so coarse that a thumb could step over the band that counts as right.
const stepOf = ({ range, within }) => {
  const span = range.max - range.min
  const fine = Math.max(range.step ?? 0, span / SLIDER_POSITIONS)
  const round = niceAtLeast(fine)
  const step = within > 0 && round > within * 2 ? niceAtMost(within * 2) : round

  return isWholeUnit(range) ? Math.max(1, step) : step
}

// The rules start a slider on its middle stop, away from the answer (school/makers.js
// placedGuess). On screen it starts on the big round tick nearest that (about a tenth of the
// range), unless that tick is on the answer or close to it: then on the step nearest the start.
const startOf = ({ range, step, min, max, answer, within }) => {
  if (!Number.isFinite(range.start)) return min

  const tick = Math.max(step, niceAtLeast((max - min) / 10))
  const clamp = (value) => Math.min(max, Math.max(min, value))
  const round = clamp(onGridOf(tick, Math.round)(range.start))
  const onAnswer = Number.isFinite(answer) && Math.abs(round - answer) <= (within ?? 0)

  return onAnswer ? clamp(onGridOf(step, Math.round)(range.start)) : round
}

/**
 * The slider for a guess question, on a round grid: { min, max, step, start }.
 * @param {{ range: { min: number, max: number, step?: number, start?: number, unit?: string },
 *   answer?: number, within?: number }} question
 */
export const sliderRangeOf = ({ range, answer = null, within = 0 }) => {
  if (!(range.max > range.min)) {
    return { min: range.min, max: range.max, step: range.step ?? 1, start: range.min }
  }

  const step = stepOf({ range, within })
  const min = onGridOf(step, Math.floor)(range.min)
  const max = onGridOf(step, Math.ceil)(range.max)

  return { min, max, step, start: startOf({ range, step, min, max, answer, within }) }
}

// Where a slider starts: the rules' start rounded to a round tick, else the low end.
export const sliderStartOf = (range) => sliderRangeOf({ range }).start
