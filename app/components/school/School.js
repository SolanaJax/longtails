'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { WeekCard } from '@/app/components/habitat/WeekCard'
import { Badges } from '@/app/components/school/Badges'
import { LessonEnd, NotYet } from '@/app/components/school/LessonEnd'
import { DailyStage } from '@/app/components/school/DailyStage'
import { LadderBlocks, LadderStage } from '@/app/components/school/Ladder'
import { Path } from '@/app/components/school/Path'
import { PlanPicker, PlanStage } from '@/app/components/school/PlanStage'
import { Player } from '@/app/components/school/Player'
import {
  clearOldRounds,
  clearRound,
  readRound,
  roundIdOf,
  takeRoundNumber,
  writeRound
} from '@/app/components/school/savedRound'
import { endBeatsOf, nextLessonOf } from '@/app/components/school/schoolWords'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import {
  gladSharePetIn,
  topPetStateOf,
  topSharePetOf
} from '@/app/components/shell/sharePets'
import { DAY } from '@/app/lib/format'
import { ladderNumberOf } from '@/app/lib/plan/ladder'
import { EXAMPLE_PETS, stateFinderOf } from '@/app/lib/school/numbers'

// The school opens over everything, like the walk: full screen on a phone, a centred column on a
// wide screen. One screen at a time: the path, a lesson or the quiz, its end, the plan game.

const SCRIM_CLASS = 'animate-fade fixed inset-0 z-[70] flex items-center justify-center sm:p-6'

const BOX_CLASS = [
  'animate-sheet relative flex h-full w-full flex-col overflow-hidden outline-none',
  'sm:h-[min(90dvh,760px)] sm:rounded-[28px] sm:border-[2.5px]'
].join(' ')

const WIDTHS = { plan: 'sm:max-w-3xl', ladder: 'sm:max-w-3xl', daily: 'sm:max-w-3xl' }

const MODEL_COUNT = 3

const canDress = (pet) => pet.state.stage !== 'ghost' && pet.state.stage !== 'egg'

// Up to three of the player's own pets for the prizes, or sample pets when there are none.
const modelsOf = (pets) => {
  const own = pets.filter(canDress).map((pet) => pet.state).slice(0, MODEL_COUNT)

  return own.length > 0 ? own : EXAMPLE_PETS.slice(0, MODEL_COUNT)
}

// Where the school starts: a lesson ("Learn" in the strip, a check-up link), a practice round
// (the Next button), the daily quiz, the plan game for one pet (its sheet's key), the month
// ladder under the plan's pets (the Next button), or the path.
const firstScreenOf = ({ entry, game, counts, scope }) => {
  if (entry?.kind === 'plan' && entry.mint) return { kind: 'plan', mint: entry.mint, direct: true }
  if (entry?.kind === 'ladder') return { kind: 'pick', toLadder: true, direct: true }
  if (entry?.kind === 'quiz') return quizScreenOf(game) ?? { kind: 'path' }
  if (entry?.kind === 'weekTest') return weekTestScreenOf(game) ?? noTestScreenOf(game)
  if (entry?.kind === 'badges') return { kind: 'path', fresh: entry.fresh ?? [] }
  if (entry?.kind === 'daily' && game.daily?.open) return { kind: 'daily', direct: true }

  const about = entry?.about ?? null

  if (entry?.kind === 'practice') {
    return lessonScreenOf({ game, key: entry.key, counts, scope, about })
  }
  if (entry?.kind !== 'lesson') return { kind: 'path' }

  const key = entry.key ?? nextLessonOf(game.school.path)
  if (!key) return { kind: 'path' }

  return lessonScreenOf({ game, key, counts, scope, about })
}

const isLessonKey = (key) => (lesson) => lesson.key === key

// "Your week" from the path: the same card as on the welcome card, with a way back.
const WeekScreen = ({ game, pet, note, onLesson, onTest, onBack }) => (
  <div className='flex h-full min-h-0 flex-col'>
    <div
      className='flex shrink-0 items-center gap-3 border-b-2 px-4 py-3'
      style={{ borderColor: 'var(--line)' }}
    >
      <button
        type='button'
        aria-label='Back to the school'
        className='toy-button !min-h-10 !px-3 text-lg'
        onClick={onBack}
      >
        ←
      </button>
      <h2 className='font-display flex-1 text-2xl font-bold'>Your week</h2>
    </div>
    <div className='min-h-0 flex-1 overflow-y-auto px-4 py-4'>
      {game.school.week
        ? (
          <WeekCard
            week={game.school.week}
            path={game.school.path}
            onLesson={onLesson}
            onTest={onTest}
            titled={false}
            pet={pet}
          />
        )
        : null}
      {note && (
        <p role='status' className='mt-3 text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          {note}
        </p>
      )}
    </div>
  </div>
)

// The pets that can wear a unit's look first, best bond first, as pet states. Mints with no pet
// on screen are left out, and eggs: a hat does not show on an egg.
const wearersOf = ({ wearPick, game, stateOf }) => {
  if (!wearPick) return []

  const bondOf = (mint) => game.pets[mint]?.bond ?? 0
  const byBond = (a, b) => bondOf(b) - bondOf(a)
  const isHatched = (state) => state !== null && state.stage !== 'egg'

  return [...wearPick.mints].sort(byBond).map(stateOf).filter(isHatched)
}

const dayOf = (game) => Math.floor((game.sample?.now ?? Date.now()) / DAY)

const LADDER_PICK_LINE = 'Pick a pet. The month starts at its price today.'

// "Month 3", or "Month 9" on the second ladder, as the ladder's row says it.
const titleOfMonth = (key) => `Month ${ ladderNumberOf(key) }`

// How many times the lesson was started today on the game's clock, so a replay builds new
// questions, after a reload too (takeRoundNumber).
const roundOf = ({ game, key, scope }) => takeRoundNumber({ scope, key, day: dayOf(game) })

// counts: { ghosts, coins, pen }, every ghost and every coin the wallet holds, for the Ghosts
// idea ("86 of this wallet's 106 coins are ghosts, like X."), and the coins in its pen. A
// finished lesson plays as practice: other numbers, the harder kinds first, and it earns its
// next star. `about`: the pet in the news that led here, so the round opens on that pet. A
// round left midway today comes back as it was (savedRound), not as a new one.
const lessonScreenOf = ({ game, key, counts, scope, about = null }) => {
  const lessons = game.school.path.flatMap((unit) => unit.lessons)
  const lesson = lessons.find(isLessonKey(key))
  if (!lesson?.open) return { kind: 'path' }

  const saveId = roundIdOf({ scope, key, day: dayOf(game) })
  const saved = readRound(saveId)
  const resumes = saved?.practice === lesson.done && Boolean(saved?.built && saved?.play)
  const build = lesson.done ? game.practice : game.lesson

  return {
    kind: 'lesson',
    key,
    title: lesson.title,
    built: resumes ? saved.built : build(key, roundOf({ game, key, scope }), counts, { about }),
    saved: resumes ? saved.play : null,
    saveId,
    practice: lesson.done,
    litBefore: game.flame.litToday
  }
}

// Today's quiz, built once, or null when there is nothing to ask or it is done today. A quiz
// started today comes back the same after a reload, with the answers already given (resume).
const quizScreenOf = (game) => {
  if (!game.school.quiz.open) return null

  const built = game.quiz()
  if (!built?.questions?.length) return null

  return {
    kind: 'quiz',
    built,
    resume: game.school.quiz.answers ?? [],
    litBefore: game.flame.litToday,
    paysToday: game.school.quiz.paysToday
  }
}

// The week test when it is open, built once: up to 8 questions, every one asked (a miss never
// stops it), no hearts.
const weekTestScreenOf = (game) => {
  if (!game.school.weekTest?.open) return null

  const built = game.weekTest()
  if (!built?.questions?.length) return null

  return { kind: 'weekTest', built, litBefore: game.flame.litToday }
}

// The test can be open with nothing to ask: every lesson done was seen lately, or none is done.
// Then "Your week" says why, instead of a button that does nothing.
const NO_TEST_LINE = 'Nothing to ask yet: the week test asks about lessons you did and have not ' +
  'seen lately. Do a lesson, then come back.'

const noTestScreenOf = (game) => {
  return game.school.weekTest?.open ? { kind: 'week', note: NO_TEST_LINE } : { kind: 'path' }
}

/**
 * @param {{ game: Object, pets: Object[], demo: boolean, ghosts?: number, coins?: number|null,
 *   pen?: Object[], entry: { kind: 'path'|'lesson'|'practice'|'quiz'|'weekTest'|'plan'|'ladder'
 *   |'badges'|'daily', key?: string, mint?: string, about?: string, fresh?: string[] }|null,
 *   onClose: () => void }} props pets: the
 *   live pets in the habitat. ghosts: every ghost the wallet holds. coins: every coin it holds
 *   (pets, small tokens and ghosts). pen: habitat.pen, the coins it cannot sell ({ mint, symbol,
 *   why, kind, of }). entry.about: the pet in the news that led here. scope: the game's scope
 *   ('demo' or the wallet), which a round left midway is kept under
 */
export const School = (props) => {
  const { game, pets, demo, ghosts = 0, coins = null, pen = [], entry, onClose } = props
  const scope = props.scope ?? (demo ? 'demo' : 'wallet')
  const box = useRef(null)
  const counts = { ghosts, coins: coins ?? undefined, pen }
  const [screen, setScreen] = useState(() => firstScreenOf({ entry, game, counts, scope }))
  const [leaving, setLeaving] = useState(false)

  // Own pets win over the example pets, so a pet is drawn as it is today.
  const stateOf = stateFinderOf(pets.map((pet) => pet.state))
  const wearOf = (mint) => game.pets[mint]?.wear ?? null
  const models = modelsOf(pets)
  const toPath = () => setScreen({ kind: 'path' })
  const toPick = () => setScreen({ kind: 'pick' })
  const fromPick = () => (screen.direct ? onClose() : toPath())

  // A lesson or quiz opened straight from the habitat ends back there, one tap after its end
  // screen: the Next button already shows what comes after.
  const straightIn = ['lesson', 'practice', 'quiz', 'weekTest'].includes(entry?.kind)
  const playing = ['lesson', 'quiz', 'weekTest'].includes(screen.kind)

  // Leaving a lesson, practice round or quiz opened straight from the habitat goes back there.
  const leave = () => {
    setLeaving(false)
    if (straightIn) return onClose()

    toPath()
  }

  // "Later" on a round that did not count: back where the player came from.
  const later = () => (straightIn ? onClose() : toPath())

  const ESCAPES = {
    path: onClose,
    lesson: () => setLeaving(true),
    quiz: () => setLeaving(true),
    weekTest: () => setLeaving(true),
    end: toPath,
    notYet: later,
    pick: fromPick,
    week: toPath,
    plan: () => (screen.direct ? onClose() : toPick()),
    daily: () => (screen.direct ? onClose() : toPath()),
    ladderPick: toPick,
    ladder: toPick
  }

  // With "Leave?" up, Escape means Stay and a second back means Leave.
  const onEscape = () => (leaving ? setLeaving(false) : ESCAPES[screen.kind]())
  const onBack = () => (leaving ? leave() : ESCAPES[screen.kind]())

  useOwnKeys(box, onEscape, onBack)

  // A round left on an earlier day of the game's clock never comes back.
  const today = dayOf(game)

  useEffect(() => {
    clearOldRounds({ scope, day: today })
  }, [scope, today])

  // A new screen takes the focus, so it never drops to the page: its main button when it marks
  // one (data-autofocus), else the box when nothing inside has it.
  useEffect(() => {
    const main = box.current?.querySelector('[data-autofocus]')
    if (main) {
      main.focus({ preventScroll: true })
      return
    }

    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true })
  }, [screen.kind])

  const startLesson = (key) => setScreen(lessonScreenOf({ game, key, counts, scope }))

  const startQuiz = () => {
    const quiz = quizScreenOf(game)
    if (quiz) setScreen(quiz)
  }

  const finishLesson = ({ mistakes, missed, right, stopped }) => {
    clearRound(screen.saveId)
    const finish = screen.practice ? game.finishPractice : game.finishLesson
    const change = finish(screen.key, { mistakes, missed, right, stopped })
    if (!change.ok) return toPath()

    // Too many first-try misses: the round counts for nothing, so nothing else plays.
    if (change.passed === false) {
      return setScreen({
        kind: 'notYet',
        key: screen.key,
        line: change.line,
        teacher: screen.built.teacher?.mint ?? null
      })
    }

    setScreen({
      kind: 'end',
      beats: screen.practice ? ['done'] : endBeatsOf(change),
      change,
      practice: screen.practice,
      mistakes,
      teacher: screen.built.teacher?.mint ?? null,
      litBefore: screen.litBefore
    })
  }

  const startWeekTest = () => setScreen(weekTestScreenOf(game) ?? noTestScreenOf(game))

  const finishWeekTest = ({ right, missed }) => {
    const change = game.finishWeekTest({ right, of: screen.built.questions.length, missed })
    if (!change.ok) return toPath()

    setScreen({
      kind: 'end',
      beats: ['weekTest'],
      change,
      teacher: models[0]?.address ?? null,
      litBefore: screen.litBefore
    })
  }

  const finishQuiz = ({ right, missed }) => {
    const change = game.finishQuiz({ right, missed })
    if (!change.ok) return toPath()

    // One screen: the flame and the jar are lines on it.
    setScreen({
      kind: 'end',
      beats: ['quiz'],
      change,
      quiz: { right, total: screen.built.questions.length, paysToday: screen.paysToday },
      teacher: models[0]?.address ?? null,
      litBefore: screen.litBefore
    })
  }

  const SCREENS = {
    path: () => (
      <Path
        game={game}
        model={models[0] ?? null}
        onLesson={startLesson}
        onQuiz={startQuiz}
        onPlan={() => setScreen({ kind: 'pick' })}
        onDaily={() => setScreen({ kind: 'daily' })}
        onWeek={() => setScreen({ kind: 'week' })}
        onWeekTest={startWeekTest}
        onClose={onClose}
        after={<Badges badges={game.badges} fresh={screen.fresh ?? []} />}
      />
    ),
    week: () => (
      <WeekScreen
        game={game}
        pet={topSharePetOf(game, pets.map((pet) => pet.state))}
        note={screen.note ?? null}
        onLesson={startLesson}
        onTest={startWeekTest}
        onBack={toPath}
      />
    ),
    lesson: () => (
      <Player
        lesson={{ key: screen.key, title: screen.title }}
        teacher={screen.built.teacher}
        idea={screen.built.idea}
        questions={screen.built.questions}
        stateOf={stateOf}
        wearOf={wearOf}
        leaving={leaving}
        onAskLeave={() => setLeaving(true)}
        onStay={() => setLeaving(false)}
        onLeave={leave}
        untilRight
        saved={screen.saved}
        onProgress={(play) => writeRound(screen.saveId, { ...screen, play, saved: null })}
        onFinish={finishLesson}
      />
    ),
    quiz: () => (
      <Player
        teacher={null}
        idea={null}
        questions={screen.built.questions}
        stateOf={stateOf}
        wearOf={wearOf}
        leaving={leaving}
        onAskLeave={() => setLeaving(true)}
        onStay={() => setLeaving(false)}
        onLeave={leave}
        resume={screen.resume}
        onAnswer={game.answerQuiz}
        onFinish={finishQuiz}
      />
    ),
    weekTest: () => (
      <Player
        teacher={null}
        idea={null}
        questions={screen.built.questions}
        stateOf={stateOf}
        wearOf={wearOf}
        leaving={leaving}
        onAskLeave={() => setLeaving(true)}
        onStay={() => setLeaving(false)}
        onLeave={leave}
        counted
        onFinish={finishWeekTest}
      />
    ),
    notYet: () => (
      <NotYet
        line={screen.line}
        teacherState={screen.teacher ? stateOf(screen.teacher) : null}
        wearOf={wearOf}
        onAgain={() => startLesson(screen.key)}
        onLater={later}
      />
    ),
    end: () => (
      <LessonEnd
        beats={screen.beats}
        change={screen.change}
        teacherState={screen.teacher ? stateOf(screen.teacher) : null}
        models={models}
        practice={screen.practice}
        mistakes={screen.mistakes ?? 0}
        quiz={screen.quiz ?? null}
        lit={!screen.litBefore && game.flame.litToday}
        game={game}
        wearOf={wearOf}
        wearers={wearersOf({ wearPick: screen.change.wearPick, game, stateOf })}
        teacherPet={screen.teacher ? gladSharePetIn(game, stateOf(screen.teacher)) : null}
        topPet={topSharePetOf(game, pets.map((pet) => pet.state))}
        onDone={straightIn ? onClose : toPath}
      />
    ),
    pick: () => (
      <PlanPicker
        pets={pets}
        game={game}
        demo={demo}
        onPick={(mint) => setScreen({ kind: 'plan', mint })}
        onBack={fromPick}
        after={(
          <LadderBlocks
            school={game.school}
            focus={screen.toLadder === true}
            sharePet={topSharePetOf(game, pets.map((pet) => pet.state))}
            onMonth={(key) => setScreen({ kind: 'ladderPick', key })}
          />
        )}
      />
    ),
    ladderPick: () => (
      <PlanPicker
        pets={pets}
        game={game}
        demo={demo}
        title={titleOfMonth(screen.key)}
        line={LADDER_PICK_LINE}
        pays={false}
        madeUp
        onPick={(mint) => setScreen({ kind: 'ladder', key: screen.key, mint })}
        onBack={toPick}
      />
    ),
    ladder: () => {
      const pet = pets.find((item) => item.state.address === screen.mint)
      if (!pet) return null

      return <LadderStage pet={pet} monthKey={screen.key} game={game} onClose={toPick} />
    },
    daily: () => {
      const state = topPetStateOf(game, pets.map((pet) => pet.state)) ?? models[0]
      if (!state || !game.daily?.open) return null

      return (
        <DailyStage
          game={game}
          state={state}
          demo={demo}
          onClose={screen.direct ? onClose : toPath}
        />
      )
    },
    plan: () => {
      const pet = pets.find((item) => item.state.address === screen.mint)
      if (!pet) return null

      return (
        <PlanStage
          pet={pet}
          demo={demo}
          game={game}
          onClose={screen.direct ? onClose : () => setScreen({ kind: 'pick' })}
        />
      )
    }
  }

  return createPortal(
    <div className={SCRIM_CLASS} style={{ background: 'var(--scrim)' }}>
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={playing ? 'Lesson' : 'School'}
        tabIndex={-1}
        className={`${ BOX_CLASS } ${ WIDTHS[screen.kind] ?? 'sm:max-w-xl' }`}
        style={{ background: 'var(--bg)', borderColor: 'var(--edge)' }}
      >
        <div key={screen.kind} className='flex h-full min-h-0 flex-col'>
          {SCREENS[screen.kind]()}
        </div>
      </div>
    </div>,
    document.body
  )
}
