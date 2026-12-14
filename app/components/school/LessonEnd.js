'use client'

import { useEffect, useRef, useState } from 'react'
import { sendTreats } from '@/app/components/habitat/TreatCounter'
import { PlanIcon } from '@/app/components/pet/Icons'
import { Pet } from '@/app/components/pet/Pet'
import { UnitReveal, gladOf } from '@/app/components/school/UnitReveal'
import {
  endLinesOf,
  lessonPayTextOf,
  quizEndTextOf
} from '@/app/components/school/schoolWords'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { QUIZ_GOAL_RIGHT, STAR_DAYS } from '@/app/lib/game'
import { RANKS } from '@/app/lib/school/path'
import { TRY_AGAIN_LINE } from '@/app/lib/school/words'
import { weekTestCardOf } from '@/app/lib/share/build'
import { play } from '@/app/lib/sound'
import '@/app/components/school/results.css'

// What happens after a lesson or the quiz: "Lesson done" with the treats, and the unit reveal
// when a unit was finished. A new rank, a flame milestone, the sealed jar and a new game ride
// on those two as lines. Each screen has its button in thumb reach, focused, so Enter goes on.

const PERFECT_AFTER_MS = 900
const STAR_GAP_MS = 250
const STAR_COUNT = STAR_DAYS.length

// A new star's treats fly once the star has landed.
const STAR_TREATS_AFTER_MS = 700

const BIG_PET = 140

const END_CLASS = 'school-result'

const BUTTON_CLASS = 'toy-button toy-button-primary !min-h-14 w-full text-lg'

const Next = ({ text = 'Continue', onClick }) => (
  <button type='button' autoFocus className={BUTTON_CLASS} onClick={onClick}>{text}</button>
)

// Sends the treats once, even when React runs the effect twice in development.
const useSendOnce = (amount, from, delay = 0) => {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current || !(amount > 0)) return

    const send = () => {
      sent.current = true
      sendTreats({ amount, from: from.current })
    }

    const timer = window.setTimeout(send, delay)

    return () => window.clearTimeout(timer)
  }, [amount, from, delay])
}

const isNewStar = (index, { starsBefore, stars }) => index >= starsBefore && index < stars

// A star earned now pops in bigger, after the ones there already. `big` is for practice, where
// the star is the prize.
const Stars = ({ starsBefore = 0, stars = 0, big = false }) => (
  <span
    className={`flex gap-2 leading-none ${ big ? 'text-6xl' : 'text-4xl' }`}
    aria-label={`${ stars } of ${ STAR_COUNT } stars`}
  >
    {Array.from({ length: STAR_COUNT }, (_, index) => (
      <span
        key={index}
        aria-hidden='true'
        className={isNewStar(index, { starsBefore, stars }) ? 'animate-arrive' : ''}
        style={{
          color: index < stars ? 'var(--sun)' : 'var(--line)',
          animationDelay: `${ (index - starsBefore + 1) * STAR_GAP_MS }ms`,
          animationFillMode: 'both'
        }}
      >
        ★
      </span>
    ))}
  </span>
)

// Plays the star sound as the new star lands.
const useStarSound = ({ starsBefore = 0, stars = 0 }) => {
  useEffect(() => {
    if (!(stars > starsBefore)) return

    const timer = window.setTimeout(() => play('star'), STAR_GAP_MS + 150)

    return () => window.clearTimeout(timer)
  }, [starsBefore, stars])
}

const FlameLit = ({ days }) => (
  <span className='chip border-2 animate-arrive' style={{ borderColor: 'var(--accent)' }}>
    Flame lit: {days} {days === 1 ? 'day' : 'days'}
  </span>
)

// Lines that ride on an end screen: a new rank, a flame milestone, the sealed jar.
const EndLines = ({ lines, rankUp = false }) => {
  if (lines.length === 0) return null

  return (
    <ul className='flex flex-col items-center gap-1'>
      {lines.map((line, index) => (
        <li
          key={line}
          className='chip border-2 animate-arrive'
          data-rank={rankUp && index === 0}
          style={LINE_STYLE}
        >
          {line}
        </li>
      ))}
    </ul>
  )
}

const LINE_STYLE = { borderColor: 'var(--accent)' }

// "Lesson done": the teacher celebrates and the treats fly to the counter from the line that
// says what they were for ("2 mistakes: +2"), clear of the pet's face. No mistakes adds a
// "Perfect!" under that line. A new star gets its own small moment with its treats. Otherwise a
// practice round shows its stars big, and a lesson's first finish says its star in one line.
const DoneBeat = (props) => {
  const { change, mistakes, teacher, practice, lit, flameDays, lines, share, onNext } = props
  const from = useRef(null)
  const starTreats = change.star?.treats ?? 0
  const roundTreats = Math.max(0, (change.treats ?? 0) - starTreats)
  const pay = lessonPayTextOf({ mistakes, treats: roundTreats })
  const perfect = !practice && mistakes === 0
  const rankUp = change.rankBefore !== change.rankAfter

  useSendOnce(roundTreats, from)
  useStarSound(practice || change.star ? change : {})

  useEffect(() => {
    const cue = rankUp ? 'rank' : 'passed'
    const timer = window.setTimeout(() => play(cue), 90)
    const bonus = perfect && window.setTimeout(() => play('perfect'), PERFECT_AFTER_MS)

    return () => {
      window.clearTimeout(timer)
      if (bonus) window.clearTimeout(bonus)
    }
  }, [perfect, rankUp])

  const starPart = change.star
    ? <StarMoment change={change} />
    : <StarsAfter change={change} practice={practice} paid={roundTreats > 0} />

  return (
    <Beat>
      <Podium>{teacher}</Podium>
      <p className='font-display text-3xl font-bold'>
        {practice ? 'Practice done' : 'Lesson done'}
      </p>
      {pay && <PayLine text={pay} at={from} />}
      {perfect && <Perfect />}
      {starPart}
      {lit && <FlameLit days={flameDays} />}
      <EndLines lines={lines} rankUp={rankUp} />
      <Next onClick={onNext} />
      <ShareButton card={share} />
    </Beat>
  )
}

const STAR_BOX_CLASS = [
  'animate-arrive flex flex-col items-center gap-2 rounded-3xl border-[2.5px] px-5 py-3'
].join(' ')

const STAR_BOX_STYLE = { borderColor: 'var(--sun)', background: 'var(--paper)' }

const STAR_PAY_CLASS = [
  'inline-flex items-center gap-1 rounded-full px-3 py-0.5',
  'text-base font-black'
].join(' ')

// A new star: the stars with the new one popping in, the rules' line ("New star for Average
// price: 2 of 3.") and its treats, which fly from here once the star has landed.
const StarMoment = ({ change }) => {
  const from = useRef(null)
  const { star } = change

  useSendOnce(star.treats, from, STAR_TREATS_AFTER_MS)

  return (
    <div className={STAR_BOX_CLASS} style={STAR_BOX_STYLE}>
      <Stars starsBefore={change.starsBefore} stars={star.stars} big />
      <p className='text-base font-extrabold'>{star.line}</p>
      {star.treats > 0 && (
        <span
          ref={from}
          className={STAR_PAY_CLASS}
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <TreatIcon px={2} /> +{star.treats}
        </span>
      )}
    </div>
  )
}

// No new star: a practice round shows its stars big and what it did for them, a lesson its star
// in one small line.
const StarsAfter = ({ change, practice, paid }) => {
  if (!practice) return <StarLine stars={change.stars} />

  return (
    <>
      <Stars starsBefore={change.starsBefore} stars={change.stars} big />
      <PracticeNote change={change} paid={paid} />
    </>
  )
}

const PayLine = ({ text, at }) => (
  <span ref={at} className='inline-flex items-center gap-1.5 text-xl font-extrabold'>
    <TreatIcon px={3} />
    {text}
  </span>
)

// Lands with the sound, under the treats, so the pet's face stays clear.
const Perfect = () => (
  <p
    className='school-perfect font-display text-2xl font-bold animate-arrive'
    style={{ color: 'var(--good)', animationDelay: `${ PERFECT_AFTER_MS }ms` }}
  >
    Perfect!
  </p>
)

const starLineOf = (stars) => (
  stars >= STAR_COUNT
    ? `All ${ STAR_COUNT } stars!`
    : `Star ${ stars } of ${ STAR_COUNT }. Practice on other days for more.`
)

const STAR_LINE_CLASS = 'inline-flex items-center gap-1.5 text-sm font-bold'

// After a lesson: the star it earned, small. Practice is where the stars are the prize.
const StarLine = ({ stars = 0 }) => {
  if (!(stars > 0)) return null

  return (
    <p className={STAR_LINE_CLASS} style={{ color: 'var(--ink-soft)' }}>
      <span aria-hidden='true' style={{ color: 'var(--sun)' }}>★</span>
      {starLineOf(stars)}
    </p>
  )
}

// What the practice round did for the stars, first match wins, then "no treats" when it paid
// none. Stars come on different days, so a round on the same day earns none.
const PRACTICE_STAR_ROWS = [
  { isMatch: ({ stars }) => stars >= STAR_COUNT, line: () => `All ${ STAR_COUNT } stars!` },
  {
    isMatch: ({ starsBefore, stars }) => stars > starsBefore,
    line: ({ stars }) => `Star ${ stars } of ${ STAR_COUNT }!`
  },
  { isMatch: () => true, line: ({ nextStar }) => nextStar?.line ?? null }
]

const PracticeNote = ({ change, paid }) => {
  const row = PRACTICE_STAR_ROWS.find((item) => item.isMatch(change))
  const line = row.line(change)

  return (
    <div className='flex flex-col items-center gap-1'>
      {line && <p className='text-base font-extrabold'>{line}</p>}
      {!paid && (
        <p className='text-sm font-bold' style={{ color: 'var(--muted)' }}>No treats this time</p>
      )}
      {!paid && change.unpaidLine && (
        <p className='text-sm font-bold' style={{ color: 'var(--muted)' }}>{change.unpaidLine}</p>
      )}
    </div>
  )
}

// The learn goal needs 2 right: said when this quiz did not get there and nothing else did.
const QuizGoalLine = () => (
  <p className='text-base font-bold' style={{ color: 'var(--ink-soft)' }}>
    {QUIZ_GOAL_RIGHT} right ticks the learn goal. A lesson or a practice does too.
  </p>
)

const QuizBeat = (props) => {
  const { change, right, total, paysToday, learnDone, teacher, lines, share, onNext } = props
  const from = useRef(null)
  const missedGoal = change.learned === false && !learnDone

  useSendOnce(change.treats, from)

  return (
    <Beat>
      <Podium at={from} quiet={!right}>{teacher}</Podium>
      <p className='font-display text-3xl font-bold'>
        {quizEndTextOf({ right, total, treats: change.treats, paysToday })}
      </p>
      {missedGoal && <QuizGoalLine />}
      <EndLines lines={lines} />
      <Next onClick={onNext} />
      <ShareButton card={share} />
    </Beat>
  )
}

// The week test's end: its grade as the title, the rules' line ("7 of 8 right first time. A
// strong week.") and the treats it paid, which fly to the counter.
const WeekTestBeat = ({ change, teacher, lines, share, onNext }) => {
  const from = useRef(null)

  useSendOnce(change.treats, from)

  return (
    <Beat>
      <Podium>{teacher}</Podium>
      <p className='font-display text-3xl font-bold'>{change.title}</p>
      <p className='text-base font-bold'>{change.line}</p>
      {change.treats > 0 && <PayLine text={`+${ change.treats }`} at={from} />}
      <EndLines lines={lines} />
      <Next onClick={onNext} />
      <ShareButton card={share} />
    </Beat>
  )
}

// What the Plans lesson opens: pretend meal plans, offered by the pet that asks. Beat the plan
// is open from the first second, so it is not new here.
const PretendPlanLine = () => (
  <p className='inline-flex items-center gap-2 text-base font-extrabold'>
    <PlanIcon size={28} title={null} />
    New: pretend meal plans. A pet will ask.
  </p>
)

// The unit reveal. The look goes in every pet's wardrobe and on none by itself: with pets to
// pick from, their faces try it on and one tap picks who wears it first. "Later" leaves it in
// the wardrobes. With none (only sample pets), three models show it off and "Nice" moves on.
const UnitBeat = ({ change, models, wearers, lines, share, onWear, onNext }) => {
  const pick = wearers.length > 0
    ? { states: wearers, onPick: (mint) => onWear(mint, change.look) }
    : null

  return (
    <UnitReveal unit={change.unitDone} look={change.look} models={models} pick={pick}>
      <EndLines lines={lines} />
      {change.pretendPlanOpened && <PretendPlanLine />}
      {pick && <p className='text-lg font-extrabold'>Who wears it first?</p>}
      {pick
        ? <button type='button' className='toy-link text-base' onClick={onNext}>Later</button>
        : <button type='button' autoFocus className={BUTTON_CLASS} onClick={onNext}>Nice</button>}
      <ShareButton card={share} />
    </UnitReveal>
  )
}

const rankIndexOf = (name) => RANKS.findIndex((rank) => rank.name === name)

// A new rank is shared from the first one up, with the pet the player bonded with most.
const rankCardOf = ({ change, topPet }) => {
  const rank = rankIndexOf(change.rankAfter)
  const isNew = Boolean(change.rankAfter) && change.rankAfter !== change.rankBefore

  return isNew && rank >= 1 && topPet ? { kind: 'rank', rank, pet: topPet } : null
}

// The unit's card shows the pet that taught its last lesson; the card puts the new look on it.
const unitCardOf = ({ change, teacherPet }) => {
  if (!change.unitDone || !teacherPet) return null

  return { kind: 'unit', unit: change.unitDone, pet: teacherPet }
}

// A flame milestone reached by this round rides on its "done" screen as a line (endLinesOf).
const flameCardOf = ({ change, topPet }) => {
  if (!change.milestone || change.unitDone || !topPet) return null

  return { kind: 'flame', days: change.milestone, pet: topPet }
}

// share/build.js: null under a pass, so a weak grade offers no Share.
const weekTestShareOf = ({ change, topPet }) => {
  if (!topPet || !Number.isFinite(change.week)) return null

  return weekTestCardOf({ week: change.week, right: change.right, of: change.of }, topPet)
}

// What each end screen offers to share, if anything: the first card that applies.
const SHARE_CARDS = {
  done: [rankCardOf, flameCardOf],
  quiz: [rankCardOf, flameCardOf],
  weekTest: [weekTestShareOf],
  unit: [unitCardOf]
}

const shareCardOf = (beat, facts) => {
  const makers = SHARE_CARDS[beat] ?? []

  return makers.map((maker) => maker(facts)).find(Boolean) ?? null
}

const Podium = ({ children, quiet = false, at = null }) => (
  <div className='school-podium'>
    <span ref={at} className={quiet ? 'animate-tilt' : 'animate-level-hop'}>
      {children}
    </span>
  </div>
)

const Beat = ({ children }) => (
  <div className='result-card animate-arrive'>
    {children}
  </div>
)

const puzzledOf = (state) => ({ ...gladOf(state), mood: 'calm' })

/**
 * The end of a lesson or practice round that did not pass.
 * @param {{ line: string, teacherState: Object|null, wearOf: Function, onAgain: () => void,
 *   onLater: () => void }} props line: the rules' "Not yet. 3 of 6 right. Try again?"
 */
export const NotYet = ({ line, teacherState, wearOf, onAgain, onLater }) => (
  <div className={END_CLASS} data-result='retry'>
    <div className='flex w-full max-w-md flex-col items-center'>
      <Beat>
        <Podium quiet>
          {teacherState && (
            <Pet
              state={puzzledOf(teacherState)}
              size={BIG_PET}
              wear={wearOf(teacherState.address)}
            />
          )}
        </Podium>
        <p className='font-display text-3xl font-bold'>{line}</p>
        <p className='text-base font-bold' style={{ color: 'var(--ink-soft)' }}>
          {TRY_AGAIN_LINE}
        </p>
        <button type='button' autoFocus className={BUTTON_CLASS} onClick={onAgain}>
          Try again
        </button>
        <button type='button' className='toy-link min-h-11 min-w-11 text-base' onClick={onLater}>
          Later
        </button>
      </Beat>
    </div>
  </div>
)

/**
 * The end of a lesson or of the daily quiz.
 * @param {{ beats: string[], change: Object, teacherState: Object|null, models: Object[],
 *   practice?: boolean, quiz?: { right: number, total: number }|null, lit?: boolean,
 *   mistakes?: number, game: Object, wearOf: Function, wearers?: Object[],
 *   onDone: () => void }} props beats from endBeatsOf, ['quiz'] for the quiz or ['weekTest']
 *   for the week test (change: finishWeekTest's result). models: up
 *   to three pets for the unit's new look. wearers: the pets that can wear it first
 *   (change.wearPick), best bond first. lit: this lesson lit today's flame. teacherPet and
 *   topPet: the share-card pets of the teacher and of the pet with the most bond
 */
export const LessonEnd = (props) => {
  const { beats, change, teacherState, models, practice = false, quiz = null, lit = false } = props
  const { mistakes = 0 } = props
  const { game, wearOf, wearers = [], teacherPet = null, topPet = null, onDone } = props
  const [index, setIndex] = useState(0)
  const beat = beats[index]
  const perfect = !practice && mistakes === 0 && beat === 'done'
  const result = change.star ? 'star' : perfect ? 'perfect' : beat
  const share = shareCardOf(beat, { change, teacherPet, topPet })

  const next = () => (index + 1 < beats.length ? setIndex(index + 1) : onDone())
  const linesOn = (screen) => endLinesOf(change, screen, game.school.rank)

  const teacher = teacherState && (
    <Pet
      state={gladOf(teacherState)}
      size={BIG_PET}
      wear={wearOf(teacherState.address)}
    />
  )

  const wearAndGo = (mint, look) => {
    game.wear(mint, look)
    next()
  }

  const BEATS = {
    done: () => (
      <DoneBeat
        change={change}
        mistakes={mistakes}
        teacher={teacher}
        practice={practice}
        lit={lit}
        flameDays={game.flame?.days ?? 0}
        lines={linesOn('done')}
        share={share}
        onNext={next}
      />
    ),
    quiz: () => (
      <QuizBeat
        change={change}
        right={quiz.right}
        total={quiz.total}
        paysToday={quiz.paysToday ?? false}
        learnDone={game.goals.learn}
        teacher={teacher}
        lines={linesOn('done')}
        share={share}
        onNext={next}
      />
    ),
    weekTest: () => (
      <WeekTestBeat
        change={change}
        teacher={teacher}
        lines={linesOn('done')}
        share={share}
        onNext={next}
      />
    ),
    unit: () => (
      <UnitBeat
        change={change}
        models={models}
        wearers={wearers}
        lines={linesOn('unit')}
        share={share}
        onWear={wearAndGo}
        onNext={next}
      />
    )
  }

  return (
    <div
      className={END_CLASS}
      data-result={beat === 'unit' ? 'unit' : result}
      style={{ '--stop': `url(/school-${ change.unitDone ?? 1 }.webp)` }}
    >
      <div key={beat} className='flex w-full max-w-md flex-col items-center'>
        {BEATS[beat]()}
      </div>
    </div>
  )
}
