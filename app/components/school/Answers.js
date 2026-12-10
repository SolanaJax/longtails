'use client'

import { useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { guessValueText, sliderRangeOf } from '@/app/components/school/schoolWords'
import { TRUE_FALSE } from '@/app/lib/school/words'

// The four ways to answer a question. Each one calls `onAnswer(response)` once. After that it
// shows what was right: the tapped option green or soft red, and the right one marked.

const OPTION_CLASS = [
  'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-[2.5px] px-4 py-3',
  'text-lg font-extrabold transition-transform active:translate-y-[2px]'
].join(' ')

const PLAIN = { borderColor: 'var(--edge)', background: 'var(--paper)', color: 'var(--ink)' }
const RIGHT = { borderColor: 'var(--good)', background: 'var(--good-soft)', color: 'var(--ink)' }
const WRONG = { borderColor: 'var(--bad)', background: 'var(--bad-soft)', color: 'var(--ink)' }
const FADED = { ...PLAIN, opacity: 0.5 }

// How an option looks once answered: the right one green, the tapped wrong one red.
const lookOf = ({ value, response, answer, answered }) => {
  if (!answered) return PLAIN
  if (value === answer) return RIGHT
  if (value === response) return WRONG

  return FADED
}

const KeyHint = ({ index }) => (
  <span
    aria-hidden='true'
    className='hidden h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs sm:grid'
    style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
  >
    {index + 1}
  </span>
)

const Example = () => (
  <span
    className='chip border-2 !text-[11px]'
    style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--paper-2)' }}
  >
    example
  </span>
)

// A pet whose look would give the answer away: calm, well, awake and grown, with a "?". Its real
// look comes back with the answer, and that reveal is the lesson.
const neutralOf = (state) => ({
  ...state,
  stage: 'adult',
  mood: 'calm',
  conditions: [],
  health: 100,
  appetite: null,
  energy: 50
})

const MYSTERY_CLASS = [
  'absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full border-2',
  'font-display text-base font-bold'
].join(' ')

const MYSTERY_STYLE = {
  background: 'var(--paper)',
  borderColor: 'var(--edge)',
  color: 'var(--accent)'
}

// Pets on answer cards never take the tap: a tap on the pet would restart its art mid-click,
// and the browser then drops the click.
const PET_CLASS = 'pointer-events-none inline-block'

/**
 * A question's pet. While `hidden`, it shows nothing the answer could be read from. When it
 * stops hiding, its real look arrives. `hides`: the question hides its pet at first.
 * @param {{ state: Object, size: number, wear: string|null, hidden: boolean,
 *   hides?: boolean }} props
 */
export const QuestionPet = ({ state, size, wear, hidden, hides = false }) => {
  if (hidden) {
    return (
      <span className='pointer-events-none relative inline-block'>
        <Pet state={neutralOf(state)} size={size} wear={wear} withStyles={false} />
        <span aria-hidden='true' className={MYSTERY_CLASS} style={MYSTERY_STYLE}>?</span>
      </span>
    )
  }

  return (
    <span key='real' className={hides ? `${ PET_CLASS } animate-arrive` : PET_CLASS}>
      <Pet state={state} size={size} wear={wear} withStyles={false} />
    </span>
  )
}

// Three pets on a phone: two on top, the third across the row under them.
const pickCellOf = (count, index) => (count === 3 && index === 2 ? 'col-span-2 sm:col-span-1' : '')

// The prompt says "Read their faces." or "Read their faces: the sadder the face, ...".
const FACES_WORDS = 'Read their faces'

const isFaceQuestion = (question) => String(question.prompt ?? '').includes(FACES_WORDS)

// When the answer is in the pets' faces, the faces get room to be read: as big as two cards
// side by side take at 360.
const FACE_PET_SIZE = 128

const PICK_PET_SIZE = 84

const pickPetSizeOf = (question) => (isFaceQuestion(question) ? FACE_PET_SIZE : PICK_PET_SIZE)

// The number the player thinks with: two lines kept free on every card, so a row lines up.
const NOTE_CLASS = 'min-h-[2.5em] text-[15px] font-bold leading-tight'

const Note = ({ text }) => (
  <span className={NOTE_CLASS} style={{ color: 'var(--ink)' }}>{text}</span>
)

/**
 * Tap one of 2 or 3 pets. `stateOf(mint)` gives the pet to draw. An option's `note` shows under
 * its name.
 */
export const PickAnswer = ({ question, response, answered, stateOf, wearOf, onAnswer }) => {
  const size = pickPetSizeOf(question)
  const noted = question.options.some((option) => option.note)

  return (
    <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3' aria-label='Pick one'>
      {question.options.map((option, index) => {
        const state = stateOf(option.mint)
        const look = lookOf({ value: option.mint, response, answer: question.answer, answered })

        return (
          <li key={option.mint} className={pickCellOf(question.options.length, index)}>
            <button
              type='button'
              disabled={answered}
              className={`${ OPTION_CLASS } h-full !min-h-0 flex-col !gap-1 !px-2 !py-2`}
              style={look}
              onClick={() => onAnswer(option.mint)}
            >
              {state && (
                <QuestionPet
                  state={state}
                  size={size}
                  wear={wearOf(option.mint)}
                  hidden={Boolean(question.hidePet) && !answered}
                  hides={Boolean(question.hidePet)}
                />
              )}
              <span className='flex items-center gap-2'>
                <KeyHint index={index} />
                {option.name}
              </span>
              {noted && <Note text={option.note} />}
              {option.example && <Example />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Tap one of 2 or 3 short answers.
 */
export const ChoiceAnswer = ({ question, response, answered, onAnswer }) => (
  <ul className='flex flex-col gap-2' aria-label='Choose one'>
    {question.options.map((option, index) => (
      <li key={option.key}>
        <button
          type='button'
          disabled={answered}
          className={OPTION_CLASS}
          style={lookOf({ value: option.key, response, answer: question.answer, answered })}
          onClick={() => onAnswer(option.key)}
        >
          <KeyHint index={index} />
          <span className='flex-1 text-center'>{option.text}</span>
        </button>
      </li>
    ))}
  </ul>
)

const TRUTHS = [true, false]

/**
 * True or false about one pet.
 */
export const TruthAnswer = ({ question, response, answered, onAnswer }) => (
  <ul className='grid grid-cols-2 gap-3' aria-label='True or false'>
    {TRUTHS.map((value, index) => (
      <li key={String(value)}>
        <button
          type='button'
          disabled={answered}
          className={`${ OPTION_CLASS } !min-h-16 text-xl`}
          style={lookOf({ value, response, answer: question.answer, answered })}
          onClick={() => onAnswer(value)}
        >
          <KeyHint index={index} />
          {TRUE_FALSE[value]}
        </button>
      </li>
    ))}
  </ul>
)

const shareOf = (value, range) => ((value - range.min) / (range.max - range.min)) * 100

const clampShare = (share) => Math.max(0, Math.min(100, share))

// Lined up with the slider's thumb, which stops half its width short of each end.
const TRUTH_CLASS = 'pointer-events-none absolute left-3 right-3 top-8 h-0'

// After the answer: the band that counted as right, light, and a mark at the real value. `grid`
// is the slider's own range (sliderRangeOf), so the band sits under the thumb's positions.
const Truth = ({ question, grid }) => {
  const { answer, within } = question
  const from = clampShare(shareOf(answer - within, grid))
  const to = clampShare(shareOf(answer + within, grid))
  const at = clampShare(shareOf(answer, grid))

  return (
    <span aria-hidden='true' className={TRUTH_CLASS}>
      <span
        className='absolute -top-3 h-6 rounded-md'
        style={{
          left: `${ from }%`,
          width: `${ Math.max(1, to - from) }%`,
          background: 'var(--good-soft)',
          opacity: 0.6
        }}
      />
      <span
        className='absolute -top-5 h-10 w-1 -translate-x-1/2 rounded-full'
        style={{ left: `${ at }%`, background: 'var(--good)' }}
      />
    </span>
  )
}

/**
 * A number on a slider. The number shows big as it moves, then "Lock in" answers. The slider
 * takes the focus, so the arrow keys move it and Enter locks in. `revealed`: the answer is
 * shown after the last wrong try, so the number and the thumb move to it.
 */
export const GuessAnswer = ({ question, answered, revealed = false, onAnswer }) => {
  const { range } = question
  const [grid] = useState(() => sliderRangeOf(question))
  const [value, setValue] = useState(grid.start)
  const shown = revealed ? question.answer : value

  // The thumb lands on the grid's steps, so a grid of whole dollars prints "$132", not
  // "$132.00", even when the rules' own step is under a dollar. The answer keeps its own cents.
  const onGrid = { ...range, step: Math.max(range.step ?? 0, grid.step) }

  const onKeyDown = (event) => {
    if (event.key !== 'Enter' || answered) return

    event.preventDefault()
    onAnswer(value)
  }

  return (
    <div className='flex flex-col gap-3'>
      <p
        className='font-display text-center text-5xl font-bold tabular-nums'
        aria-live='polite'
      >
        {guessValueText(shown, revealed ? range : onGrid)}
      </p>
      {revealed && (
        <p className='-mt-2 text-center text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          You said {guessValueText(value, onGrid)}
        </p>
      )}
      <div className='relative px-1 py-3'>
        {answered && <Truth question={question} grid={grid} />}
        <input
          type='range'
          aria-label='Your guess'
          min={grid.min}
          max={grid.max}
          step={grid.step}
          value={shown}
          disabled={answered}
          autoFocus
          onKeyDown={onKeyDown}
          onChange={(event) => setValue(Number(event.target.value))}
          className='relative h-10 w-full'
          style={{ accentColor: 'var(--accent)' }}
        />
        <span className='flex justify-between text-xs font-bold' style={{ color: 'var(--muted)' }}>
          <span>{guessValueText(grid.min, onGrid)}</span>
          <span>{guessValueText(grid.max, onGrid)}</span>
        </span>
      </div>
      {!answered && (
        <button
          type='button'
          className='toy-button toy-button-primary !min-h-14 w-full text-lg'
          onClick={() => onAnswer(value)}
        >
          Lock in
        </button>
      )}
    </div>
  )
}

export const ANSWERS = {
  pick: PickAnswer,
  choice: ChoiceAnswer,
  truth: TruthAnswer,
  guess: GuessAnswer
}

// What the keys 1 to 4 pick, by question type.
export const keyValuesOf = (question) => {
  const values = {
    pick: () => question.options.map((option) => option.mint),
    choice: () => question.options.map((option) => option.key),
    truth: () => TRUTHS,
    guess: () => []
  }

  return values[question.type]()
}
