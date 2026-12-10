'use client'

import { useEffect, useState } from 'react'
import { BookIcon, FlameIcon, PlanIcon, StampIcon } from '@/app/components/pet/Icons'
import { Pet } from '@/app/components/pet/Pet'
import { TreatCounter } from '@/app/components/habitat/TreatCounter'
import { dailyRowLineOf, nextDailyTagOf } from '@/app/components/school/dailyWords'
import { LessonMark } from '@/app/components/school/LessonMark'
import { nextLessonOf, prizeTextOf, rankViewOf } from '@/app/components/school/schoolWords'
import { TickIcon, TreatIcon } from '@/app/components/sheet/DockIcons'
import { plural } from '@/app/lib/format'
import { STAR_DAYS } from '@/app/lib/school/path'
import { PRACTICE_TREATS, QUIZ_TREATS } from '@/app/lib/school/rules'

// The school's home: the rank, today's quiz and the plan game, then the six units of three
// lessons. The next lesson breathes. A done lesson shows its stars and plays as practice. Once
// every lesson is done, the practice pick is the top card.

const NODE_SIZE = 76
const PRIZE_PET = 64

const TopBar = ({ game, onClose, flameRef }) => {
  const view = rankViewOf(game.school.rank)
  const flame = game.flame

  return (
    <div className='flex shrink-0 flex-col gap-2 border-b-2 px-4 pb-3 pt-3' style={LINE}>
      <div className='flex items-center gap-3'>
        <h2 className='font-display flex-1 text-2xl font-bold'>School</h2>
        <span
          ref={flameRef}
          className='inline-flex items-center gap-1 text-base font-extrabold tabular-nums'
          aria-label={`Day flame: ${ plural(flame.days, 'day') }`}
        >
          <FlameIcon state={flame.litToday ? 'lit' : 'resting'} size={22} title={null} />
          {flame.days}
        </span>
        <TreatCounter treats={game.treats} />
        <button
          type='button'
          aria-label='Close the school'
          className='toy-button !min-h-10 !px-3 text-lg'
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className='flex flex-col gap-1'>
        <p className='text-sm font-extrabold'>{view.line}</p>
        <span
          className='block h-2.5 overflow-hidden rounded-full border-2'
          style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
        >
          <span
            className='block h-full'
            style={{ width: `${ view.share * 100 }%`, background: 'var(--accent)' }}
          />
        </span>
      </div>
    </div>
  )
}

const LINE = { borderColor: 'var(--line)' }

const TODAY_CLASS = [
  'flex min-h-16 items-center gap-3 rounded-2xl border-[2.5px] px-3 py-2 text-left',
  'active:translate-y-[2px] disabled:active:translate-y-0'
].join(' ')

const TODAY_STYLE = { borderColor: 'var(--edge)', background: 'var(--paper)' }

// The quiz and plan cards share a row from sm up.
const ROW_CARD_CLASS = `${ TODAY_CLASS } sm:flex-1`

// Done today, the card stays with the rules' line ("Done today. New quiz tomorrow.") and opens
// nothing.
const QuizCard = ({ quiz, onStart }) => (
  <button
    type='button'
    className={ROW_CARD_CLASS}
    style={TODAY_STYLE}
    disabled={!quiz.open}
    onClick={onStart}
  >
    <BookIcon size={24} title={null} />
    <span className='flex flex-1 flex-col'>
      <span className='font-extrabold'>Daily quiz</span>
      <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {quiz.open ? '3 questions' : quiz.line}
      </span>
    </span>
    {quiz.open && quiz.paysToday
      ? (
        <span className='inline-flex items-center gap-1 text-sm font-extrabold'>
          <TreatIcon px={2} />
          Up to +{QUIZ_TREATS.allRight}
        </span>
      )
      : <TickIcon px={3} />}
  </button>
)

const showsQuiz = (quiz) => quiz.open || quiz.doneToday

// The week in review (school.week), from any day once there is one.
const WeekEntry = ({ onOpen }) => (
  <button type='button' className={TODAY_CLASS} style={TODAY_STYLE} onClick={onOpen}>
    <span className='font-extrabold'>Your week</span>
  </button>
)

const showsWeekTest = (test) => Boolean(test) && (test.open || test.taken > 0)

// The week test (school.weekTest): it opens every 7 days from the first day played, once 3 days
// are played, and waits until it is taken.
// Once one is taken the card stays with the record ("Week tests: 2 taken, best 7 of 8.").
const WeekTestCard = ({ test, onStart }) => (
  <button
    type='button'
    className={TODAY_CLASS}
    style={{ ...TODAY_STYLE, opacity: test.open ? 1 : 0.7 }}
    disabled={!test.open}
    onClick={onStart}
  >
    <BookIcon size={24} title={null} />
    <span className='flex flex-1 flex-col'>
      <span className='font-extrabold'>{test.open ? `Week ${ test.week } test` : 'Week test'}</span>
      {test.open && (
        <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
          {test.questions} questions, treats for every grade
        </span>
      )}
      {test.record && (
        <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
          {test.record}
        </span>
      )}
    </span>
    {test.open && <TreatIcon px={2} />}
  </button>
)

// The score, short: "You 1 · Plan 0". What a score can mean is said on the round's end card.
const planLineOf = ({ open, record }) => {
  if (!open) return 'Finish the Plans lesson'
  if (!record?.rounds) return 'Not played yet'

  return `You ${ record.you } · Plan ${ record.plan }`
}

const PlanCard = ({ open, record, onStart }) => (
  <button
    type='button'
    disabled={!open}
    className={ROW_CARD_CLASS}
    style={{ ...TODAY_STYLE, opacity: open ? 1 : 0.55 }}
    onClick={onStart}
  >
    <PlanIcon size={28} title={null} />
    <span className='flex flex-1 flex-col'>
      <span className='font-extrabold'>Beat the plan</span>
      <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {planLineOf({ open, record })}
      </span>
    </span>
  </button>
)

const SOFT = { color: 'var(--ink-soft)' }

const MINUTE_MS = 60 * 1000

// The time now, again each minute, for the "Next in 5h" tag.
const useNow = () => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), MINUTE_MS)

    return () => window.clearInterval(timer)
  }, [])

  return now
}

const TAG_STYLE = { background: 'var(--paper-2)', color: 'var(--ink-soft)' }

// The daily month (game.daily), always there once it is open: a title and one short line, how
// today went and the score, and once today's is played a small tag for when the next one comes.
// Played again, it does not count, so the card still opens.
const DailyCard = ({ daily, onStart }) => {
  const now = useNow()

  return (
    <button type='button' className={TODAY_CLASS} style={TODAY_STYLE} onClick={onStart}>
      <StampIcon month='daily' cleared={daily.done} size={28} title={null} />
      <span className='flex flex-1 flex-col'>
        <span className='flex flex-wrap items-center gap-2'>
          <span className='font-extrabold'>Daily month {daily.number}</span>
          {daily.done && (
            <span className='rounded-full px-2 text-xs font-extrabold' style={TAG_STYLE}>
              {nextDailyTagOf(daily.day, now)}
            </span>
          )}
        </span>
        <span className='text-xs font-bold' style={SOFT}>{dailyRowLineOf(daily)}</span>
      </span>
      {daily.done ? <TickIcon px={3} /> : <TreatIcon px={2} />}
    </button>
  )
}

// The lesson the rules pick to practice, with its star line ("Practice: Mood. Star 2 of 3.").
const PracticeCard = ({ practice, onStart }) => (
  <button
    type='button'
    className={TODAY_CLASS}
    style={{ ...TODAY_STYLE, borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}
    onClick={() => onStart(practice.key)}
  >
    <LessonMark lesson={practice.key} size={28} />
    <span className='flex flex-1 flex-col'>
      <span className='font-extrabold'>{practice.line}</span>
      <SmallStars stars={practice.stars} />
      {practice.nextStar?.line && (
        <span className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          {practice.nextStar.line}
        </span>
      )}
    </span>
    {practice.paysToday && (
      <span className='inline-flex items-center gap-1 text-sm font-extrabold'>
        <TreatIcon px={2} />
        Up to +{PRACTICE_TREATS.perfect}
      </span>
    )}
  </button>
)

const NODE_LOOKS = {
  done: { background: 'var(--good-soft)', borderColor: 'var(--good)' },
  next: { background: 'var(--accent-soft)', borderColor: 'var(--accent)' },
  open: { background: 'var(--paper)', borderColor: 'var(--edge)' },
  locked: { background: 'var(--paper-2)', borderColor: 'var(--line)', opacity: 0.5 }
}

const NODE_CLASS = 'grid place-items-center rounded-full border-[3px]'

const PERFECT_RING = { boxShadow: '0 0 0 4px var(--sun)' }

const nodeKindOf = (lesson, nextKey) => {
  if (lesson.done) return 'done'
  if (lesson.key === nextKey) return 'next'

  return lesson.open ? 'open' : 'locked'
}

const nodeLabelOf = (lesson, kind) => {
  const words = {
    done: `${ lesson.title }, done, ${ lesson.stars } of ${ STAR_DAYS.length } stars. Practice it`,
    next: `${ lesson.title }, next lesson`,
    open: lesson.title,
    locked: `${ lesson.title }, locked`
  }

  return words[kind]
}

const SmallStars = ({ stars }) => (
  <span className='flex gap-0.5 text-sm leading-none' aria-hidden='true'>
    {STAR_DAYS.map((_, index) => (
      <span key={index} style={{ color: index < stars ? 'var(--sun)' : 'var(--line)' }}>★</span>
    ))}
  </span>
)

const Node = ({ lesson, nextKey, onOpen }) => {
  const kind = nodeKindOf(lesson, nextKey)
  const ring = lesson.perfect ? PERFECT_RING : null

  return (
    <li className='flex w-24 flex-col items-center gap-1.5 text-center'>
      <button
        type='button'
        disabled={kind === 'locked'}
        aria-label={nodeLabelOf(lesson, kind)}
        className={kind === 'next' ? `${ NODE_CLASS } animate-breathe` : NODE_CLASS}
        style={{ width: NODE_SIZE, height: NODE_SIZE, ...NODE_LOOKS[kind], ...ring }}
        onClick={() => onOpen(lesson.key, kind === 'done')}
      >
        {kind === 'done' ? <TickIcon px={4} /> : <LessonMark lesson={lesson.key} size={36} />}
      </button>
      <span className='text-sm font-extrabold leading-tight'>{lesson.title}</span>
      <SmallStars stars={lesson.stars} />
    </li>
  )
}

const Prize = ({ unit, model }) => (
  <div className='flex items-center gap-3'>
    {model && (
      <span style={unit.done ? null : { filter: 'grayscale(1)', opacity: 0.45 }}>
        <Pet state={model} size={PRIZE_PET} wear={unit.look} withStyles={false} />
      </span>
    )}
    <span className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>
      {prizeTextOf(unit.look, { won: unit.done })}
    </span>
  </div>
)


// A unit that opens tomorrow is a promise, not a wall: its prize pet in colour, and in the
// sample a way to get there now.
const Tomorrow = ({ unit, model, onNextDay }) => (
  <div className='flex items-center gap-3'>
    {model && (
      <span className='animate-bob shrink-0'>
        <Pet state={model} size={PRIZE_PET + 16} wear={unit.look} withStyles={false} />
      </span>
    )}
    <span className='flex flex-col gap-1'>
      <span className='font-display text-lg font-bold'>Opens tomorrow</span>
      <span className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>
        {prizeTextOf(unit.look)}
      </span>
      {onNextDay && (
        <button
          type='button'
          className='self-start text-sm font-extrabold underline'
          style={{ color: 'var(--accent)' }}
          onClick={onNextDay}
        >
          Skip to tomorrow
        </button>
      )}
    </span>
  </div>
)

// `locked` says why a unit is shut: the one before is not done, or it opens tomorrow (one unit
// a day).
const Unit = ({ unit, nextKey, model, onOpen, onNextDay }) => {
  const lock = unit.locked

  return (
    <section
      aria-label={`Unit ${ unit.unit }: ${ unit.title }`}
      className='toy-card flex flex-col gap-4 p-4'
      style={lock === 'previous' ? { opacity: 0.6 } : null}
    >
      <div className='flex items-baseline justify-between gap-2'>
        <h3 className='font-display text-xl font-bold'>{unit.title}</h3>
        <span className='text-xs font-extrabold' style={{ color: 'var(--muted)' }}>
          Unit {unit.unit}
        </span>
      </div>
      {lock === 'previous' && (
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          Finish unit {unit.unit - 1} first
        </p>
      )}
      {lock === 'tomorrow' && <Tomorrow unit={unit} model={model} onNextDay={onNextDay} />}
      <ul className='flex justify-around gap-2'>
        {unit.lessons.map((lesson) => (
          <Node key={lesson.key} lesson={lesson} nextKey={nextKey} onOpen={onOpen} />
        ))}
      </ul>
      {lock !== 'tomorrow' && <Prize unit={unit} model={model} />}
    </section>
  )
}

/**
 * @param {{ game: Object, model: Object|null, flameRef?: Object,
 *   onLesson: (key: string, practice: boolean) => void, onQuiz: () => void,
 *   onPlan: () => void, onWeek: () => void, onWeekTest: () => void, onClose: () => void,
 *   after?: React.ReactNode, onDaily?: () => void }} props
 *   model: one of the player's pets, to wear each unit's prize. after: under the units (the
 *   badge shelf). onDaily opens today's daily month
 */
export const Path = (props) => {
  const { game, model, flameRef, onLesson, onQuiz, onPlan, onWeek, onWeekTest, onClose } = props
  const { after = null, onDaily = null } = props
  const { school } = game
  const nextKey = nextLessonOf(school.path)

  return (
    <div className='flex h-full min-h-0 flex-col'>
      <TopBar game={game} onClose={onClose} flameRef={flameRef} />
      <div
        className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 [&>*]:shrink-0'
      >
        {!nextKey && school.practice && (
          <PracticeCard practice={school.practice} onStart={(key) => onLesson(key, true)} />
        )}
        <div className='flex flex-col gap-2 sm:flex-row'>
          {showsQuiz(school.quiz) && <QuizCard quiz={school.quiz} onStart={onQuiz} />}
          <PlanCard open={school.planOpen} record={school.planRecord} onStart={onPlan} />
        </div>
        {game.daily?.open && onDaily && <DailyCard daily={game.daily} onStart={onDaily} />}
        {showsWeekTest(school.weekTest) && (
          <WeekTestCard test={school.weekTest} onStart={onWeekTest} />
        )}
        {school.week && <WeekEntry onOpen={onWeek} />}
        {school.path.map((unit) => (
          <Unit
            key={unit.unit}
            unit={unit}
            nextKey={nextKey}
            model={model}
            onOpen={onLesson}
            onNextDay={game.sample?.nextDay ?? null}
          />
        ))}
        {after}
      </div>
    </div>
  )
}
