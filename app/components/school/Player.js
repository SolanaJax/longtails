'use client'

import { useEffect, useRef, useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { LessonMark } from '@/app/components/school/LessonMark'
import { ANSWERS, QuestionPet, keyValuesOf } from '@/app/components/school/Answers'
import {
  clueGivesAway,
  comboTextOf,
  guessValueText,
  questionTagOf,
  requeueOf,
  revealsOf
} from '@/app/components/school/schoolWords'
import { guessResultOf, isRightAnswer } from '@/app/lib/game'
import { PASS_MISSES_MOST } from '@/app/lib/school/rules'
import { play } from '@/app/lib/sound'

// The lesson player, also used by the daily quiz: the idea (lessons only), then one question per
// screen. Every answer lands at once with colour, sound and the pet's reaction, then a panel
// slides up with why. Nothing is lost for a wrong answer: it comes back once at the end.

const LEAVE_LINE = 'Leave? Your place is kept for today.'

const TEACHER_SIZE = 200
const SUBJECT_SIZE = 96

const Progress = ({ share }) => (
  <span
    className='block h-3 flex-1 overflow-hidden rounded-full border-2'
    style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
    role='progressbar'
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(share * 100)}
  >
    <span
      className='block h-full transition-[width] duration-300'
      style={{ width: `${ share * 100 }%`, background: 'var(--good)' }}
    />
  </span>
)

// A lesson round passes with at most PASS_MISSES_MOST wrong answers, a retry's included, so it
// shows one small heart more than that: each wrong answer empties one, and the one that empties
// the last ends the round (school/rules.js passOf).
const MISS_MARKS = PASS_MISSES_MOST + 1

const isRoundOver = (misses) => misses > PASS_MISSES_MOST

const missesLabelOf = (misses) => {
  const left = PASS_MISSES_MOST - misses
  if (left < 0) return 'Too many wrong answers: this round ends here.'
  if (left === 0) return 'One more wrong answer ends this round'

  return `Room for ${ left } more wrong ${ left === 1 ? 'answer' : 'answers' } in this round`
}

// A full heart, or an empty outline for one lost: still easy to see, so the count reads.
const HEART_MARKS = {
  full: { mark: '♥', colour: 'var(--heart)' },
  lost: { mark: '♡', colour: 'var(--ink-soft)' }
}

const Misses = ({ misses }) => (
  <span
    role='img'
    aria-label={missesLabelOf(misses)}
    className='flex shrink-0 items-center gap-0.5 text-lg font-black leading-none'
  >
    {Array.from({ length: MISS_MARKS }, (_, index) => {
      const heart = index < MISS_MARKS - misses ? HEART_MARKS.full : HEART_MARKS.lost

      return (
        <span key={index} aria-hidden='true' style={{ color: heart.colour }}>{heart.mark}</span>
      )
    })}
  </span>
)

// The rules' words for a stopped round (school/words.js notPassedLine), without the "Not yet"
// and "Try again?" the end screen says next.
const roundOverLineOf = (mistakes) => `You had ${ mistakes } wrong answers, so the round stopped.`

// The week test has no hearts, so where they would be it says which question this is: "3 of 8".
const Counter = ({ at, of }) => (
  <span
    className='shrink-0 text-sm font-extrabold tabular-nums'
    style={{ color: 'var(--ink-soft)' }}
    aria-label={`Question ${ at } of ${ of }`}
  >
    {at} of {of}
  </span>
)

// `misses` is null for the daily quiz, which has no pass mark. `count` for the week test.
const TopBar = ({ share, misses = null, count = null, onClose }) => (
  <div className='flex shrink-0 items-center gap-3 px-4 pb-2 pt-3'>
    <Progress share={share} />
    {misses !== null && <Misses misses={misses} />}
    {count && <Counter at={count.at} of={count.of} />}
    <button
      type='button'
      aria-label='Leave the lesson'
      className='toy-button !min-h-10 !px-3 text-lg'
      onClick={onClose}
    >
      ×
    </button>
  </div>
)

const Example = () => (
  <span
    className='chip border-2 !text-[11px]'
    style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--paper-2)' }}
  >
    example
  </span>
)

// The pet's reaction to an answer: a hop when right, a puzzled tilt when wrong. Never sad.
const reactionClassOf = (answer) => {
  if (!answer) return 'inline-block'

  return answer.right ? 'animate-level-hop inline-block' : 'animate-tilt inline-block'
}

export const Reacting = ({ answer, count, children }) => (
  <span key={count} className={reactionClassOf(answer)}>{children}</span>
)

const BUBBLE_CLASS = [
  'relative rounded-3xl border-[2.5px] px-4 py-3 text-lg font-bold leading-snug',
  'sm:text-xl'
].join(' ')

const BUBBLE_STYLE = {
  background: 'var(--ask-bg)',
  borderColor: 'var(--ask-edge)',
  color: 'var(--ask-ink)'
}

// The bubble's tail points down at the teacher, so the idea reads as the pet talking.
const TAIL_CLASS = [
  'absolute -bottom-[10px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45',
  'border-b-[2.5px] border-r-[2.5px]'
].join(' ')

const Idea = ({ lesson, teacher, idea, stateOf, wearOf, onGotIt }) => {
  const state = teacher ? stateOf(teacher.mint) : null

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 px-5 pb-5'>
      {lesson && (
        <p className='flex items-center justify-center gap-2 font-display text-xl font-bold'>
          <LessonMark lesson={lesson.key} />
          {lesson.title}
        </p>
      )}
      <div className='flex min-h-0 flex-1 flex-col items-center justify-center gap-4'>
        <p className={BUBBLE_CLASS} style={BUBBLE_STYLE}>
          {idea}
          <span aria-hidden='true' className={TAIL_CLASS} style={BUBBLE_STYLE} />
        </p>
        {state && (
          <span className='animate-bob'>
            <Pet
              state={state}
              size={TEACHER_SIZE}
              wear={wearOf(teacher.mint)}
              withStyles={false}
            />
          </span>
        )}
        <span className='flex items-center gap-2 text-sm font-extrabold'>
          {teacher?.name}
          {teacher?.example && <Example />}
        </span>
      </div>
      <button
        type='button'
        autoFocus
        data-autofocus
        className='toy-button toy-button-primary !min-h-14 w-full text-lg'
        onClick={onGotIt}
      >
        Got it
      </button>
    </div>
  )
}

/**
 * An answer as the screens keep it: right counts as a pass, `close` is a slider inside the
 * band but off the mark, so it reads "Close enough: $195" (the exact answer) and earns no "in a
 * row" credit.
 * @returns {{ response: any, right: boolean, close: boolean, exact: string|null }}
 */
export const answerOf = (question, response) => {
  const right = isRightAnswer(question, response)
  const close = question.type === 'guess' && guessResultOf(question, response) === 'close'
  const exact = close ? guessValueText(question.answer, question.range) : null

  return { response, right, close, exact }
}

// A reveal is the second wrong try: the right answer is marked and the player goes on.
const FEEDBACK_TONES = {
  right: { edge: 'var(--good)', bg: 'var(--good-soft)', head: 'Right!' },
  close: { edge: 'var(--good)', bg: 'var(--good-soft)', head: 'Close enough' },
  wrong: { edge: 'var(--bad)', bg: 'var(--bad-soft)', head: 'Not quite' },
  reveal: { edge: 'var(--accent)', bg: 'var(--accent-soft)', head: 'Here\'s the answer' }
}

const toneKeyOf = (answer) => {
  if (answer.close) return 'close'
  if (answer.right) return 'right'

  return answer.reveal ? 'reveal' : 'wrong'
}

const COMBO_CLASS = 'chip animate-arrive border-2 !text-sm font-extrabold'

// The why and what goes under it scroll on their own past this share of the screen, so a long
// why (the right answer, then the rule) never pushes Continue off a small phone.
const WHY_CLASS = 'flex max-h-[38dvh] flex-col gap-2 overflow-y-auto overscroll-contain'

const linesOf = (why) => [why].flat().filter(Boolean)

// Slides up from the bottom. The why is the lesson, so it gets room: one line or several (a
// list, or text with line breaks). `children` go under it. `combo` is the "3 in a row!" line,
// or null. Continue takes the focus, so Enter goes on.
export const Feedback = ({ answer, why, onContinue, combo = null, children = null }) => {
  const tone = FEEDBACK_TONES[toneKeyOf(answer)]

  return (
    <div
      role='status'
      className='animate-slide-up flex shrink-0 flex-col gap-3 border-t-[2.5px] px-5 pb-5 pt-4'
      style={{ borderColor: tone.edge, background: tone.bg }}
    >
      <p className='flex items-center gap-3'>
        <span className='font-display text-2xl font-bold' style={{ color: tone.edge }}>
          {answer.close ? `${ tone.head }: ${ answer.exact }` : tone.head}
        </span>
        {combo && (
          <span className={COMBO_CLASS} style={{ borderColor: 'var(--sun)', color: 'var(--ink)' }}>
            {combo}
          </span>
        )}
      </p>
      <div className={WHY_CLASS}>
        {linesOf(why).map((line) => (
          <p key={line} className='whitespace-pre-line text-base font-bold leading-snug'>{line}</p>
        ))}
        {children}
      </div>
      <button
        type='button'
        autoFocus
        className='toy-button toy-button-primary !min-h-14 w-full text-lg'
        onClick={onContinue}
      >
        Continue
      </button>
    </div>
  )
}

const PROMPT_CLASS = 'font-display flex-1 text-2xl font-bold leading-tight'

// How far an answered question scrolls: down to the answers, but never so far that a line of
// the prompt sits half under the top edge. When the prompt and the answers fit together, the
// whole prompt stays. When they do not, whole lines of it go up out of view (the answers may
// then stop less than a line short of the bottom), and a scroll up brings them back.
const answeredScrollOf = (box, prompt) => {
  const end = box.scrollHeight - box.clientHeight
  if (!prompt) return end

  const top = prompt.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
  const bottom = top + prompt.offsetHeight
  if (end <= top || end >= bottom) return end

  const line = parseFloat(getComputedStyle(prompt).lineHeight) || prompt.offsetHeight
  const hidden = Math.floor((end - top) / line)

  return top + hidden * line
}

// With no pet beside it, the prompt takes the room: bigger, centred, under the lesson's icon.
const ALONE_PROMPT_CLASS = 'font-display flex-1 text-center text-[1.75rem] font-bold leading-tight'

const TAG_CLASS = 'self-start text-sm font-extrabold'

// The inputs for a sum, in one short line right under the prompt.
const Clue = ({ text }) => (
  <p
    className='rounded-2xl border-2 px-3 py-2 text-center text-base font-extrabold'
    style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
  >
    {text}
  </p>
)

const Question = ({ question, again, answer, count, stateOf, wearOf, onAnswer }) => {
  const Answer = ANSWERS[question.type]
  const subject = question.pet ? stateOf(question.pet.mint) : null
  const tag = questionTagOf({ again, question })
  const box = useRef(null)
  const prompt = useRef(null)
  const showClue = Boolean(question.clue) && (Boolean(answer) || !clueGivesAway(question))

  // A new question takes the focus, so it never rests on the close button. A slider keeps its own.
  useEffect(() => {
    if (box.current?.contains(document.activeElement)) return

    box.current?.focus({ preventScroll: true })
  }, [])

  // The feedback takes the lower part of a small phone: the answers scroll up into what is left,
  // so the one marked right stays in view (answeredScrollOf).
  const answered = Boolean(answer)

  useEffect(() => {
    const node = box.current
    if (!answered || !node || node.scrollHeight <= node.clientHeight) return

    node.scrollTo({ top: answeredScrollOf(node, prompt.current), behavior: 'smooth' })
  }, [answered])

  return (
    <div
      ref={box}
      tabIndex={-1}
      className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4 outline-none'
    >
      <div className='flex flex-1 flex-col justify-center gap-3'>
        {tag && <p className={TAG_CLASS} style={{ color: 'var(--accent)' }}>{tag}</p>}
        {!subject && question.lesson && (
          <span className='flex justify-center'>
            <LessonMark lesson={question.lesson} size={44} />
          </span>
        )}
        <div className='flex items-center gap-3'>
          {subject && (
            <Reacting answer={answer} count={count}>
              <QuestionPet
                state={subject}
                size={SUBJECT_SIZE}
                wear={wearOf(question.pet.mint)}
                hidden={Boolean(question.hidePet) && !answer}
                hides={Boolean(question.hidePet)}
              />
            </Reacting>
          )}
          <h2 ref={prompt} className={subject ? PROMPT_CLASS : ALONE_PROMPT_CLASS}>
            {question.prompt}
            {question.pet?.example && <> <Example /></>}
          </h2>
        </div>
        {showClue && <Clue text={question.clue} />}
      </div>
      <Answer
        question={question}
        response={answer?.response}
        answered={Boolean(answer)}
        revealed={Boolean(answer?.reveal)}
        stateOf={stateOf}
        wearOf={wearOf}
        onAnswer={onAnswer}
      />
    </div>
  )
}

const LeaveCheck = ({ onLeave, onStay }) => (
  <div
    className='animate-fade absolute inset-0 z-10 grid place-items-center p-6'
    style={{ background: 'var(--scrim)' }}
  >
    <div
      role='alertdialog'
      aria-label='Leave the lesson?'
      className='toy-card flex w-full max-w-sm flex-col gap-4 p-5'
    >
      <p className='font-display text-xl font-bold'>{LEAVE_LINE}</p>
      <div className='grid grid-cols-2 gap-3'>
        <button type='button' className='toy-button !min-h-12' onClick={onLeave}>Leave</button>
        <button type='button' className='toy-button toy-button-primary !min-h-12' onClick={onStay}>
          Stay
        </button>
      </div>
    </div>
  </div>
)

const isButton = (target) => target?.closest?.('button, input')

const isTyping = (target) => target?.closest?.('input')

// Keys on a desktop: 1 to 4 pick (as many as there are options), Enter goes on.
export const useKeys = (handlers) => {
  const ref = useRef(handlers)

  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    const onKey = (event) => {
      const number = Number(event.key)
      const picks = number >= 1 && number <= 4 && !isTyping(event.target)
      if (picks) return ref.current.onNumber(number - 1)
      if (event.key !== 'Enter' || isButton(event.target)) return

      ref.current.onEnter()
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

// A combo gets its own sound.
const soundOf = ({ right, streak }) => {
  if (comboTextOf(streak)) return 'lucky'

  return right ? 'right' : 'wrong'
}

const entriesOf = (questions) => questions.map((question) => ({ question, again: false }))

// Where a quiz picks up after a reload: the questions already answered, in order, and the ones
// of them answered wrong. The daily quiz resumes this way; it asks each question once.
const resumeOf = (questions, resume) => {
  const given = new Map(resume.map((answer) => [answer.id, answer.right]))
  const isGiven = (question) => given.has(question.id)
  const firstOpen = questions.findIndex((question) => !isGiven(question))
  const index = firstOpen === -1 ? questions.length : firstOpen
  const asked = questions.slice(0, index).map((question) => question.id)
  const missed = asked.filter((id) => given.get(id) === false)

  return { index, missed }
}

// A new round, or the daily quiz after a reload: the same shape `onProgress` gives.
const startOf = ({ questions, resume, idea }) => {
  const { index, missed } = resumeOf(questions, resume)

  return {
    reading: Boolean(idea),
    queue: entriesOf(questions),
    index,
    missed,
    mistakes: missed.length,
    streak: 0,
    answer: null,
    answers: index,
    firsts: 0
  }
}

/**
 * @param {{ teacher: Object|null, idea: string|null, questions: Object[],
 *   stateOf: (mint: string) => Object|null, wearOf: (mint: string) => string|null,
 *   untilRight?: boolean, resume?: { id: string, right: boolean }[],
 *   onAnswer?: (answer: { id: string, right: boolean }) => void,
 *   onFinish: (result: { mistakes: number, missed: string[], right: number,
 *   stopped: boolean }) => void,
 *   leaving: boolean, onAskLeave: () => void, onStay: () => void, onLeave: () => void }} props
 *   With no idea the player starts at the first question (the daily quiz). `untilRight` (a
 *   lesson) brings a wrong answer back once; a second wrong try shows the answer. `mistakes`
 *   counts every wrong answer, `missed` the questions answered wrong at least once and `right`
 *   the ones right the first time. A lesson stops at the wrong answer past PASS_MISSES_MOST
 *   (`stopped`: `right` then counts only the questions asked). `leaving` shows the "Leave?"
 *   check; the school owns it, so Escape can ask too. `resume` (the quiz) are answers given
 *   before a reload: it goes on from the first question without one. `onAnswer` hears each
 *   first answer, so it can be kept. `saved` (a lesson) is a round left midway, as
 *   `onProgress` last gave it: it goes on from there, misses and all. `onProgress` hears where
 *   the round is after every step
 */
export const Player = (props) => {
  const { lesson = null, teacher, idea, questions, stateOf, wearOf, onFinish } = props
  const { untilRight = false, resume = [], onAnswer, leaving, onAskLeave, onStay, onLeave } = props
  const { saved = null, onProgress = null, counted = false } = props
  const [start] = useState(() => saved ?? startOf({ questions, resume, idea }))
  const [reading, setReading] = useState(start.reading)
  const [queue, setQueue] = useState(start.queue)
  const [index, setIndex] = useState(start.index)
  const [missed, setMissed] = useState(start.missed)
  const [mistakes, setMistakes] = useState(start.mistakes)
  const [streak, setStreak] = useState(start.streak)
  const [answer, setAnswer] = useState(start.answer)
  const [answers, setAnswers] = useState(start.answers)
  const [firsts, setFirsts] = useState(start.firsts)
  const finished = useRef(false)

  const entry = reading ? null : queue[index]
  const question = entry?.question ?? null
  const steps = (idea ? 1 : 0) + queue.length
  const doneSteps = (idea && !reading ? 1 : 0) + index + (answer ? 1 : 0)

  const respond = (response) => {
    if (!question || answer) return

    const given = answerOf(question, response)
    const { right } = given

    // A close slider passes but adds nothing to the run of answers in a row.
    const nextStreak = right ? streak + (given.close ? 0 : 1) : 0
    play(soundOf({ right, streak: nextStreak }))
    setAnswer({ ...given, reveal: revealsOf(entry, { right }) })
    setAnswers((count) => count + 1)
    setStreak(nextStreak)
    setQueue((list) => requeueOf(list, entry, { right, untilRight }))
    if (!entry.again) onAnswer?.({ id: question.id, right })
    if (!entry.again) setFirsts((count) => count + 1)
    if (right) return

    setMistakes((count) => count + 1)
    setMissed((list) => (list.includes(question.id) ? list : [...list, question.id]))
  }

  // A lesson stops at the wrong answer that empties the last heart, a retry's included: its why
  // shows, then the end.
  const stopsHere = untilRight && isRoundOver(mistakes)

  const goOn = () => {
    if (!answer) return
    if (stopsHere) return finish({ stopped: true })

    const next = index + 1
    setAnswer(null)
    if (next < queue.length) return setIndex(next)

    finish()
  }

  // A round that stopped early counts only the questions it asked.
  const finish = ({ stopped = false } = {}) => {
    if (finished.current) return

    finished.current = true
    const right = stopped ? firsts - missed.length : questions.length - missed.length
    onFinish({ mistakes, missed, right, stopped })
  }

  // A quiz reloaded after its last answer, before its end: it ends now. A lesson saved after the
  // miss that stops it, with no answer left on screen, ends stopped.
  useEffect(() => {
    if (saved && untilRight && isRoundOver(saved.mistakes) && !saved.answer) {
      return finish({ stopped: true })
    }

    if (start.index >= questions.length && questions.length > 0) finish()
  })

  // Every step is kept, so leaving midway or a reload goes on from here.
  useEffect(() => {
    if (finished.current) return

    onProgress?.({ reading, queue, index, missed, mistakes, streak, answer, answers, firsts })
  }, [reading, queue, index, missed, mistakes, streak, answer, answers, firsts, onProgress])

  useKeys({
    onNumber: (position) => {
      if (!question || answer || leaving) return

      const value = keyValuesOf(question)[position]
      if (value !== undefined) respond(value)
    },
    onEnter: () => {
      if (leaving) return
      if (reading) return setReading(false)
      if (answer) goOn()
    }
  })

  return (
    <div className='relative flex h-full min-h-0 flex-col'>
      <TopBar
        share={steps ? doneSteps / steps : 0}
        misses={untilRight ? mistakes : null}
        count={counted ? { at: Math.min(index + 1, queue.length), of: queue.length } : null}
        onClose={onAskLeave}
      />
      {reading
        ? (
          <Idea
            lesson={lesson}
            teacher={teacher}
            idea={idea}
            stateOf={stateOf}
            wearOf={wearOf}
            onGotIt={() => setReading(false)}
          />
        )
        : entry && (
          <Question
            key={index}
            question={question}
            again={entry.again}
            answer={answer}
            count={answers}
            stateOf={stateOf}
            wearOf={wearOf}
            onAnswer={respond}
          />
        )}
      {answer && (
        <Feedback
          answer={answer}
          why={question.why}
          combo={answer.right && !answer.close ? comboTextOf(streak) : null}
          onContinue={goOn}
        >
          {stopsHere && (
            <p className='text-base font-extrabold'>{roundOverLineOf(mistakes)}</p>
          )}
        </Feedback>
      )}
      {leaving && <LeaveCheck onLeave={onLeave} onStay={onStay} />}
    </div>
  )
}
