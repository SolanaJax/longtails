'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NextDayButton } from '@/app/components/habitat/PlayBar'
import { sendTreats, useTreatsInFlight } from '@/app/components/habitat/TreatCounter'
import { FrogBadge } from '@/app/components/mood/WeatherFrog'
import { ShopIcon, StampIcon } from '@/app/components/pet/Icons'
import { Pet } from '@/app/components/pet/Pet'
import {
  BasketIcon,
  CheckupIcon,
  GuessIcon,
  JarIcon,
  LearnIcon,
  MiniSnack,
  PlanIcon,
  TickIcon,
  TreatIcon,
  WalkIcon
} from '@/app/components/sheet/DockIcons'
import { ShareIcon } from '@/app/components/shell/ShareButton'
import { jarOf } from '@/app/components/sheet/playWords'
import { plural } from '@/app/lib/format'
import { play } from '@/app/lib/sound'

// The habitat's "Next" button: the one best thing to do now, one tap away. Next to it today's
// three goals as small ticks and the treat jar. When the day is done, what tomorrow holds. On
// screen the daily gift is the "treat jar": "gift" already means the present a pumped pet brings.

const GOALS = [
  { key: 'learn', label: 'Learn', Icon: LearnIcon },
  { key: 'care', label: 'Care', Icon: CheckupIcon },
  { key: 'guess', label: 'Guess', Icon: GuessIcon }
]

// The icon on the Next button, by what it leads to (game.next's kind; the jar is a collect).
const NEXT_ICONS = {
  petQuiz: LearnIcon,
  lesson: LearnIcon,
  quiz: LearnIcon,
  weekTest: LearnIcon,
  practice: LearnIcon,
  treat: TreatIcon,
  guess: GuessIcon,
  collect: GuessIcon,
  walk: WalkIcon,
  checkup: CheckupIcon,
  plan: ({ px }) => <PlanIcon px={px - 1} />,
  thing: ({ px }) => <ShopIcon size={px * 9} />,
  jar: ({ px }) => <JarIcon state='ready' px={px} />,
  meal: ({ px }) => <MiniSnack px={px} />,
  basket: BasketIcon,
  frog: ({ px, moodValue }) => <FrogBadge value={moodValue} size={px * 11} />,
  share: ShareIcon,
  daily: ({ px }) => <StampIcon month='daily' size={px * 9} />
}

const iconKeyOf = (step) => (step.key === 'jar' ? 'jar' : step.kind)

const TICK_CLASS = 'absolute -bottom-1 -right-1 grid h-3.5 w-3.5 place-items-center rounded-full'

const TICK_STYLE = { background: 'var(--good)', color: 'var(--on-accent)' }

const GOAL_CLASS = 'pixel-box relative grid h-8 w-8 place-items-center active:translate-y-[2px]'

const goalStyle = (done) => ({
  '--px': '2px',
  '--pb-bg': done ? 'var(--good-soft)' : 'var(--paper)',
  '--pb-edge': done ? 'var(--good)' : 'var(--line)',
  color: 'var(--ink)'
})

// A goal tick with its one word under it, so the three goals are named where they are counted.
const Goal = ({ goal, done, onStart }) => (
  <li>
    <button
      type='button'
      className='flex flex-col items-center gap-0.5'
      aria-label={`${ goal.label }: ${ done ? 'done today' : 'start' }`}
      onClick={(event) => onStart(goal.key, event.currentTarget)}
    >
      <span className={GOAL_CLASS} style={goalStyle(done)}>
        <goal.Icon px={2} />
        {done && (
          <span className={TICK_CLASS} style={TICK_STYLE}>
            <TickIcon px={1} />
          </span>
        )}
      </span>
      <span className={GOAL_WORD_CLASS} style={{ color: 'var(--ink-soft)' }}>{goal.label}</span>
    </button>
  </li>
)

const GOAL_WORD_CLASS = 'text-xs font-extrabold leading-none'

const JAR_HOW = 'Learn, care and guess. Every seventh jar has 7 treats.'

const HOW_CLASS = [
  'animate-arrive absolute right-0 top-full z-20 mt-2 w-56 rounded-2xl border-2 px-3 py-2',
  'text-sm font-bold'
].join(' ')

const JAR_LINE_MS = 4000

// The jar's count. Tapping it says what the three goals are. `explain` opens that line at once:
// the goals and the jar just arrived.
const JarCount = ({ jar, explain = false }) => {
  const [open, setOpen] = useState(explain)

  useEffect(() => {
    if (!open) return

    const timer = window.setTimeout(() => setOpen(false), JAR_LINE_MS)

    return () => window.clearTimeout(timer)
  }, [open])

  return (
    <span className='relative flex min-w-0'>
      <button
        type='button'
        className='flex min-w-0 items-center gap-1.5 text-left text-xs font-extrabold'
        style={{ color: 'var(--ink-soft)' }}
        aria-expanded={open}
        aria-label={jar.text}
        onClick={() => setOpen(!open)}
      >
        <JarIcon state={jar.state} />
        <span className='whitespace-nowrap underline decoration-dotted underline-offset-2'>
          {jar.text.startsWith('Big') ? 'Big jar' : 'Treat jar'}
        </span>
      </button>
      {open && (
        <span
          role='status'
          className={HOW_CLASS}
          style={{ background: 'var(--paper)', borderColor: 'var(--edge)' }}
        >
          {JAR_HOW}
        </span>
      )}
    </span>
  )
}

const JarLine = ({ jar, explain = false, onOpen }) => {
  if (jar.state === 'ready') {
    return (
      <button
        type='button'
        className='toy-button toy-button-primary !min-h-9'
        onClick={(event) => onOpen(event.currentTarget)}
      >
        <JarIcon state='ready' />
        {jar.text}
      </button>
    )
  }

  if (jar.state === 'open') return <JarCount jar={jar} explain={explain} />

  return (
    <p
      className='flex min-w-0 items-center gap-1.5 text-xs font-extrabold'
      style={{ color: 'var(--ink-soft)' }}
    >
      <JarIcon state={jar.state} />
      <span className='truncate'>{jar.text}</span>
    </p>
  )
}

const NEXT_CLASS = [
  'toy-button toy-button-primary min-w-0 flex-1 !justify-start gap-3',
  'text-left'
].join(' ')

const NEWS_KINDS = ['lesson', 'practice']

// A lesson or practice sent by a pet in the news ("MRKT's pools are draining. Today: Pools.")
// shows that pet's face in place of the icon.
const newsFaceOf = (step, faceOf) => {
  if (!NEWS_KINDS.includes(step.kind) || !step.mint) return null

  return faceOf(step.mint)
}

const FACE_SIZE = 48

// The big button. Its line says what happens; one tap goes there.
const NextButton = ({ step, faceOf, moodValue, onGo, buttonRef }) => {
  const Icon = NEXT_ICONS[iconKeyOf(step)] ?? TickIcon
  const face = newsFaceOf(step, faceOf)

  return (
    <button
      ref={buttonRef}
      type='button'
      className={NEXT_CLASS}
      data-long={step.line.length > 34 || undefined}
      onClick={(event) => onGo(step, event.currentTarget)}
    >
      <span className='grid h-9 w-9 shrink-0 place-items-center'>
        {face
          ? <Pet state={face.state} size={FACE_SIZE} wear={face.wear} />
          : <Icon px={3} moodValue={moodValue} />}
      </span>
      <span className='flex min-w-0 flex-1 flex-col leading-tight'>
        <span className='text-[11px] font-extrabold uppercase tracking-wide opacity-80'>Next</span>
        <span className='text-base font-extrabold'>{step.line}</span>
      </span>
      <span aria-hidden='true' className='next-arrow'></span>
    </button>
  )
}

const stepKeyOf = (step) => `${ step.kind }|${ step.mint ?? '' }|${ step.key ?? '' }|${ step.line }`

// Steps the treat count decides: which look is closest, which thing they buy.
const TREAT_STEPS = ['treat', 'thing']

const isTreatStep = (step) => TREAT_STEPS.includes(step.kind)

// A treat step holds still while treats are in the air: as they count in, another pet's look
// can come in reach, and the line must not change under the finger. The tap acts on the step
// shown. Any other change (the jar opened, a lesson done) shows at once.
const useSteadyStep = (step) => {
  const flying = useTreatsInFlight() > 0
  const [held, setHeld] = useState(step)
  const moved = stepKeyOf(held) !== stepKeyOf(step)
  const holds = flying && isTreatStep(held) && isTreatStep(step)
  if (!holds && moved) setHeld(step)

  return holds ? held : step
}

const TomorrowList = ({ lines, standalone }) => {
  if (lines.length === 0) return null

  return (
    <div className={standalone ? 'mt-1' : 'day-notes flex flex-col gap-1'}>
      {!standalone && (
        <h3
          className='text-[11px] font-extrabold uppercase tracking-wide'
          style={{ color: 'var(--muted)' }}
        >
          Tomorrow
        </h3>
      )}
      <ul className='flex flex-col gap-0.5 text-sm font-bold'>
        {lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
    </div>
  )
}

const DoneCard = () => (
  <div className='flex flex-col gap-2 rounded-2xl border-2 px-4 py-3' style={DONE_STYLE}>
    <p className='flex items-center gap-2 font-display text-lg font-bold'>
      <TickIcon px={2} />
      All done for today
    </p>
  </div>
)

const DONE_STYLE = { borderColor: 'var(--good)', background: 'var(--good-soft)' }

const DailyDetails = ({ label, children }) => {
  const [open, setOpen] = useState(false)
  const toggle = useRef(null)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return

    const outside = (event) => {
      if (event.target.closest('[role="dialog"]')) return
      if (!box.current?.contains(event.target)) setOpen(false)
    }

    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  const escape = (event) => {
    if (event.key !== 'Escape' || !open || !box.current.contains(event.target)) return

    setOpen(false)
    toggle.current.focus()
  }

  return (
    <div ref={box} className='daily-details' onKeyDown={escape}>
      <button
        type='button'
        className='toy-button daily-toggle text-sm'
        aria-expanded={open}
        ref={toggle}
        onClick={() => setOpen(!open)}
      >
        {label}
        <span aria-hidden='true'>{open ? '▾' : '▴'}</span>
      </button>
      <div className='daily-progress flex flex-col gap-2'>{children}</div>
    </div>
  )
}

const STRIP_CLASS = 'daily-board flex flex-col gap-2 p-2 sm:p-3'

const isTodayGoal = (goals) => (goal) => goal.key in goals

/**
 * Every goal of today is done: the calm point of the day (badge notes wait for it).
 * @param {Object} game
 */
export const goalsDoneOf = (game) => {
  if (!game?.goals) return false

  const goals = GOALS.filter(isTodayGoal(game.goals))
  const isDoneGoal = (goal) => Boolean(game.goals[goal.key])

  return goals.length > 0 && goals.every(isDoneGoal)
}

const LATER_CLASS = 'toy-button shrink-0 text-sm'

// "Later": Next moves on to the next step, and this one comes back once the rest are done
// (game.laterStep, game/next.js laterStepIn).
const LaterButton = ({ onLater }) => (
  <button
    type='button'
    className={LATER_CLASS}
    style={{ color: 'var(--ink-soft)' }}
    onClick={onLater}
  >
    Later
  </button>
)

const SAVING_CLASS = 'saving-for flex items-center gap-1.5 self-start px-1 text-xs font-extrabold'

// "8 more treats: a ball." What the treats are saving for, a tap opens the shop.
const SavingFor = ({ next, onShop }) => {
  if (!(next?.toGo > 0)) return null

  return (
    <button type='button' className={SAVING_CLASS} onClick={onShop}>
      <TreatIcon px={1} />
      {plural(next.toGo, 'more treat')}: {next.a}.
    </button>
  )
}

const noFace = () => null

// Every part shown, for a caller that does not stage them (see useShown).
const ALL_SHOWN = { isShown: () => true, isNew: () => false }

/**
 * A first visit shows only the Next button: the Intro cards say what this is. The goal ticks
 * and the jar come with the first goal done (with a small pop and the jar's line), the sample's
 * "Skip to tomorrow" then or after a minute, and the "N more treats" line with the first treat
 * earned (useShown).
 * @param {{ game: Object, shown?: { isShown: Function, isNew: Function }, step: Object,
 *   tomorrow: string[], faceOf?: (mint: string) => { state: Object, wear: string|null }|null,
 *   onGo: (step: Object, from: Element) => void,
 *   onStart: (goal: string, from: Element) => void,
 *   onOpenJar: (from: Element) => void, onShop: () => void, onLater?: () => void,
 *   moodValue?: number|null }} props game from useGame; step: game.next; tomorrow:
 *   game.tomorrow's lines, for when the day is done; onLater: puts the step shown off;
 *   moodValue: the market mood today, for the frog step's icon
 */
export const DailyStrip = (props) => {
  const { game, shown = ALL_SHOWN, tomorrow, faceOf = noFace, moodValue = null } = props
  const { onGo, onStart, onOpenJar, onShop, onLater = null } = props
  const step = useSteadyStep(props.step)
  const nextRef = useRef(null)
  const focusLater = useRef(false)
  if (!game.ready) return null

  // The Next button takes focus after "Skip to tomorrow". When the day was done there is no Next
  // button yet: it takes focus as it appears, before a welcome back card notes where focus was.
  const holdNext = (node) => {
    nextRef.current = node
    if (!node || !focusLater.current) return

    focusLater.current = false
    node.focus()
  }

  const focusNext = () => {
    if (nextRef.current) return nextRef.current.focus()

    focusLater.current = true
  }

  const jar = jarOf(game)
  const goals = GOALS.filter(isTodayGoal(game.goals))
  const openGoals = goals.filter((goal) => !game.goals[goal.key]).length
  const { isShown, isNew } = shown
  const showGoals = isShown('goals')
  const showNextDay = isShown('nextDay') && Boolean(game.sample)
  const goalsPop = isNew('goals') ? 'animate-arrive' : ''
  const nextDayPop = isNew('nextDay') ? 'animate-arrive' : ''
  const canLater = Boolean(onLater) && step.kind !== 'done'

  const saving = isShown('treats') && game.things?.next?.toGo > 0
  const done = step.kind === 'done'
  const today = done || showGoals || saving || showNextDay
  const details = today || tomorrow.length || props.children
  const heading = !today && tomorrow.length ? 'Tomorrow' : 'Today'
  const label = showGoals ? `Goals ${ goals.length - openGoals }/${ goals.length }` : heading

  return (
    <section aria-label='Today' className={STRIP_CLASS}>
      {!done && (
        <div className='daily-step flex items-stretch gap-2'>
          <NextButton
            step={step}
            faceOf={faceOf}
            moodValue={moodValue}
            onGo={onGo}
            buttonRef={holdNext}
          />
          {canLater && <LaterButton onLater={onLater} />}
        </div>
      )}
      {Boolean(details) && (
        <DailyDetails label={done ? 'All done for today' : label}>
          <div className='day-page' hidden={!today && !tomorrow.length}>
            <div className='day-heading'>
              <h2 className='font-display'>{heading}</h2>
              {showNextDay && (
                <div className={nextDayPop}>
                  <NextDayButton sample={game.sample} openGoals={openGoals} onDay={focusNext} />
                </div>
              )}
            </div>
            {done && <DoneCard />}
            {showGoals && (
              <div className='goal-row flex flex-wrap items-center gap-x-3 gap-y-2'>
                <ul
                  className={`flex shrink-0 items-center gap-2 ${ goalsPop }`}
                  aria-label='Goals today'
                >
                  {goals.map((goal) => (
                    <Goal
                      key={goal.key}
                      goal={goal}
                      done={game.goals[goal.key]}
                      onStart={onStart}
                    />
                  ))}
                </ul>
                <span className={goalsPop}>
                  <JarLine jar={jar} explain={isNew('goals')} onOpen={onOpenJar} />
                </span>
              </div>
            )}
            <TomorrowList lines={tomorrow} standalone={!today} />
            {saving && <SavingFor next={game.things.next} onShop={onShop} />}
          </div>
          {props.children}
        </DailyDetails>
      )}
    </section>
  )
}

const SHAKE_MS = 300
const SHOW_MS = 1100

const PRIZE_STYLE = {
  '--px': '3px',
  '--pb-bg': 'var(--paper)',
  '--pb-edge': 'var(--pixel-edge)',
  color: 'var(--accent)'
}

const REVEAL_CLASS = 'animate-fade fixed inset-0 z-[80] grid place-items-center'

/**
 * The treat jar opening: a short pause while it shakes, then it pops, the treats fly to the
 * counter and the reveal sound plays. Opening happens here, through `game.openGift`.
 * @param {{ game: Object, onDone: () => void }} props
 */
export const JarReveal = ({ game, onDone }) => {
  const jar = useRef(null)
  const [opened, setOpened] = useState(null)
  const gameRef = useRef(game)
  const doneRef = useRef(onDone)

  useEffect(() => {
    gameRef.current = game
    doneRef.current = onDone
  })

  useEffect(() => {
    let closeTimer = null
    const quiet = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const popTimer = setTimeout(() => {
      const change = gameRef.current.openGift()
      if (!change.ok) return doneRef.current()

      play('reveal')
      setOpened(change)
      sendTreats({ amount: change.treats, from: jar.current, label: false })
      closeTimer = setTimeout(() => doneRef.current(), SHOW_MS)
    }, quiet ? 0 : SHAKE_MS)

    return () => {
      clearTimeout(popTimer)
      clearTimeout(closeTimer)
    }
  }, [])

  return createPortal(
    <div
      className={REVEAL_CLASS}
      style={{ background: 'var(--scrim)' }}
      role='status'
      onClick={() => opened && onDone()}
    >
      <div className='flex flex-col items-center gap-3'>
        <span ref={jar} className='prize-jar' data-open={opened ? 'yes' : 'no'}>
          <JarIcon px={9} state={opened ? 'open' : 'ready'} />
        </span>
        <p
          className='pixel-box font-display flex items-center gap-2 px-4 py-1 text-3xl font-bold'
          style={{ ...PRIZE_STYLE, visibility: opened ? 'visible' : 'hidden' }}
        >
          <TreatIcon px={3} /> +{opened?.treats ?? 0} treats
        </p>
      </div>
    </div>,
    document.body
  )
}
