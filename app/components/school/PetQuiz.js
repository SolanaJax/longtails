'use client'

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ANSWERS, QuestionPet, keyValuesOf } from '@/app/components/school/Answers'
import { Feedback, Reacting, answerOf, useKeys } from '@/app/components/school/Player'
import { clueGivesAway } from '@/app/components/school/schoolWords'
import { LearnIcon } from '@/app/components/sheet/DockIcons'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import { BOND_MEANS, isFirstBond } from '@/app/components/sheet/firstBond'
import { play } from '@/app/lib/sound'

// A pet asks one question about itself, in a small sheet of its own: the pet big, its question
// in a speech bubble, the answer, then the same right or wrong panel as a lesson. The answer
// counts as soon as it lands. Nothing on screen gives the answer before it: a pet whose look
// would tell is drawn plain until then, and a clue holding the answer waits too.

const PET_SIZE = 150

export const QUIZ_FULL = 'Bond from quizzes is full for today'
export const QUIZ_AGAIN = 'Ask me again tomorrow'

const SCRIM_CLASS = [
  'animate-fade fixed inset-0 z-[70] flex items-end justify-center',
  'sm:items-center sm:p-6'
].join(' ')

const BOX_CLASS = [
  'animate-sheet relative flex max-h-[92dvh] w-full flex-col overflow-hidden outline-none',
  'rounded-t-[28px] border-t-[2.5px] sm:max-w-md sm:rounded-[28px] sm:border-[2.5px]'
].join(' ')

const BUBBLE_CLASS = [
  'relative rounded-3xl border-[2.5px] px-4 py-3 text-center font-display text-xl font-bold',
  'leading-snug'
].join(' ')

const BUBBLE_STYLE = {
  background: 'var(--ask-bg)',
  borderColor: 'var(--ask-edge)',
  color: 'var(--ask-ink)'
}

const TAIL_CLASS = 'pixel-tail left-1/2'
const TAIL_STYLE = { '--tail-bg': 'var(--ask-bg)', '--tail-edge': 'var(--ask-edge)' }

const CLUE_CLASS = 'mt-1 block font-sans text-base font-extrabold'

const NOTE_CLASS = 'text-center text-xs font-bold'

// What the right or wrong panel adds under the why line.
const afterLineOf = ({ answer, change }) => {
  if (!answer.right) return QUIZ_AGAIN

  return change?.bond > 0 ? `+${ change.bond } bond` : QUIZ_FULL
}

/**
 * @param {{ game: Object, state: Object, wear: string|null, paysBond: boolean,
 *   findState?: (mint: string) => Object|null, onDone: (change: Object|null) => void }} props
 *   `onDone` gets the game's change once answered, or null when closed before answering.
 *   `findState` gives the other pets a question shows ("me or SUNNY?"), so their faces draw.
 *   game.petQuizPay.line says what a right answer pays today, small under the pet
 */
export const PetQuiz = ({ game, state, wear, paysBond, findState = null, onDone }) => {
  const box = useRef(null)
  const mint = state.address
  const [question] = useState(() => game.petQuiz(mint))

  // Said before the answer and kept: answering changes whether a quiz pays.
  const [pays] = useState(paysBond)
  const [answer, setAnswer] = useState(null)
  const [change, setChange] = useState(null)
  const [firstBond, setFirstBond] = useState(false)

  const close = () => onDone(change)

  useOwnKeys(box, close)

  const respond = (response) => {
    if (!question || answer) return

    const given = answerOf(question, response)
    const { right } = given
    play(right ? 'right' : 'wrong')
    setAnswer(given)
    const answered = game.answerPetQuiz(mint, { right })
    setChange(answered)
    setFirstBond(isFirstBond(answered?.bond))
  }

  useKeys({
    onNumber: (position) => {
      if (!question || answer) return

      const value = keyValuesOf(question)[position]
      if (value !== undefined) respond(value)
    },
    onEnter: () => {
      if (answer) close()
    }
  })

  const Answer = question ? ANSWERS[question.type] : null
  const stateOf = (asked) => (asked === mint ? state : findState?.(asked) ?? null)
  const wearOf = (asked) => (asked === mint ? wear : game.pets?.[asked]?.wear ?? null)
  const hidden = Boolean(question?.hidePet) && !answer
  const showClue = question?.clue && (Boolean(answer) || !clueGivesAway(question))
  const payLine = game.petQuizPay?.line ?? (pays ? null : QUIZ_FULL)

  return createPortal(
    <div className={SCRIM_CLASS} style={{ background: 'var(--scrim)' }}>
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={`${ state.symbol } asks`}
        tabIndex={-1}
        className={BOX_CLASS}
        style={{ background: 'var(--bg)', borderColor: 'var(--edge)' }}
      >
        <div className='flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-5 pt-3'>
          <button
            type='button'
            aria-label='Close'
            className='toy-button !min-h-10 self-end !px-3 text-lg'
            onClick={close}
          >
            ×
          </button>
          {question
            ? (
              <>
                {question.again && (
                  <p className='text-sm font-extrabold' style={{ color: 'var(--accent)' }}>
                    You missed this one before
                  </p>
                )}
                <p className={BUBBLE_CLASS} style={BUBBLE_STYLE}>
                  {question.prompt}
                  {showClue && <span className={CLUE_CLASS}>{question.clue}</span>}
                  <span aria-hidden='true' className={TAIL_CLASS} style={TAIL_STYLE} />
                </p>
                <span className='school-pet-quiz flex justify-center pt-1'>
                  <Reacting answer={answer} count={answer ? 1 : 0}>
                    <QuestionPet
                      state={state}
                      size={answer ? 96 : PET_SIZE}
                      answer={answer}
                      wear={wear}
                      hidden={hidden}
                      hides={Boolean(question.hidePet)}
                    />
                  </Reacting>
                </span>
                {payLine && !answer && (
                  <p className={NOTE_CLASS} style={{ color: 'var(--ink-soft)' }}>{payLine}</p>
                )}
                <Answer
                  question={question}
                  response={answer?.response}
                  answered={Boolean(answer)}
                  stateOf={stateOf}
                  wearOf={wearOf}
                  onAnswer={respond}
                />
              </>
            )
            : <p className='text-center text-base font-bold'>No question today.</p>}
        </div>
        {answer && (
          <Feedback answer={answer} why={question.why} onContinue={close}>
            <p className='text-base font-extrabold'>{afterLineOf({ answer, change })}</p>
            {firstBond && <p className='text-sm font-bold'>{BOND_MEANS}</p>}
          </Feedback>
        )}
      </div>
    </div>,
    document.body
  )
}

const ASK_CLASS = 'mx-5 flex items-center gap-3 rounded-3xl border-[2.5px] px-4 py-3'

const askLineOf = ({ symbol, paysBond, line }) => {
  if (!paysBond) return QUIZ_FULL

  return line ?? `One question about ${ symbol }.`
}

/**
 * The pet's ask in its sheet, while it has a question today: tap to be quizzed.
 * @param {{ symbol: string, paysBond: boolean, line?: string|null, onStart: () => void }} props
 *   line: game.petQuizPay.line, what a right answer pays today
 */
export const QuizAsk = ({ symbol, paysBond, line = null, onStart }) => (
  <section aria-label='Quiz me' className={ASK_CLASS} style={BUBBLE_STYLE}>
    <LearnIcon px={3} />
    <span className='flex min-w-0 flex-1 flex-col'>
      <span className='font-display text-lg font-bold'>Quiz me?</span>
      <span className='text-xs font-extrabold' style={{ color: 'var(--ink-soft)' }}>
        {askLineOf({ symbol, paysBond, line })}
      </span>
    </span>
    <button type='button' className='toy-button toy-button-primary shrink-0' onClick={onStart}>
      Quiz
    </button>
  </section>
)
