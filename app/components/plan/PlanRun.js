'use client'

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { PetArt } from '@/app/components/pet/PetArt'
import { DollarCoin, EndCard, PausedCard, ReadyCard } from '@/app/components/plan/PlanCards'
import { COLOURS, PlanChart } from '@/app/components/plan/PlanChart'
import { flyTo, shake } from '@/app/components/run/effects'
import { BOTS, viewOf } from '@/app/lib/plan/bots'
import {
  PLAN,
  averageOf,
  canFeed,
  dayAt,
  feedOf,
  finishOf,
  gapOf,
  gapPercentOf,
  mealsLeftOf,
  movesOf,
  nextDayOf,
  planMealsLeftOf,
  resultOf,
  scheduleOf,
  spendOf,
  startOf,
  windowOf
} from '@/app/lib/plan/round'
import { ladderLessonOf, ladderReadyLineOf } from '@/app/lib/plan/ladder'
import {
  buyNoteOf,
  coachOf,
  endWhyOf,
  forcedLineOf,
  moveOf,
  mysteryFactsOf,
  priceBesideOf,
  shownPricesOf,
  sourceLineOf
} from '@/app/lib/plan/words'
import { play, warmUp } from '@/app/lib/sound'

// A friend's round can only be shown with a price to compare.
const isRival = (rival) => Boolean(rival?.label) && Number.isFinite(rival.paid) && rival.paid > 0

// A frame longer than this (a hidden tab, a hiccup) counts as this long, so no day is skipped.
const MAX_FRAME = 0.1

// Once the player has fed all 10 meals, the rest of the month runs in about this many seconds,
// still drawn day by day, so the player sees what came after without waiting for it.
const ALL_FED_SECONDS = 2

// The meals left at the end fly in this far apart, then the end card shows.
const FORCED_GAP_MS = 120
const FORCED_MS = 1600
const END_PAUSE_MS = 600

// From this box width (the @2xl container) the pet and its meals take a column on the right.
const WIDE = 672

const FEED_KEYS = [' ', 'Spacebar', 'Enter']
const FORM_TAGS = ['INPUT', 'SELECT', 'TEXTAREA']

const LESS_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeMotion = (onChange) => {
  const query = window.matchMedia(LESS_MOTION)

  query.addEventListener('change', onChange)

  return () => query.removeEventListener('change', onChange)
}

const wantsLessMotion = () => window.matchMedia(LESS_MOTION).matches

const useLessMotion = () => useSyncExternalStore(subscribeMotion, wantsLessMotion, () => false)

const DAY_MS = 24 * 60 * 60 * 1000

const noChanges = () => () => {}

// The start of today in UTC, read in the browser only. The server has no "today" for a round, so
// it draws an empty frame and the browser picks the day's window.
const startOfToday = () => Math.floor(Date.now() / DAY_MS) * DAY_MS

const useToday = () => useSyncExternalStore(noChanges, startOfToday, () => null)

const useSize = (ref) => {
  const [size, setSize] = useState(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect

      setSize({ width: Math.floor(width), height: Math.floor(height) })
    })

    observer.observe(element)

    return () => observer.disconnect()
  }, [ref])

  return size
}

const isFormField = (target) => FORM_TAGS.includes(target?.tagName)

const isButton = (target) => Boolean(target?.closest?.('button, a, select, input'))

const moveColourOf = (move) => {
  if (!Number.isFinite(move) || move === 0) return 'var(--ink-soft)'

  return move > 0 ? 'var(--good)' : 'var(--bad)'
}

// "Plan ahead by 2.9%" while both have fed, so the race reads in words too. The gap is the same
// number the end card shows (gapOf: a share of the plan's average).
const leadOf = (days, round) => {
  const you = averageOf(days, round.buys)
  const plan = averageOf(days, round.planBuys)
  if (!Number.isFinite(you) || !Number.isFinite(plan)) return null

  const by = gapOf(you, plan)
  if (by < PLAN.TIE_BELOW) return { text: 'Neck and neck', colour: 'var(--ink-soft)' }

  return you < plan
    ? { text: `You're ahead by ${ gapPercentOf(by) }`, colour: COLOURS.you }
    : { text: `Plan ahead by ${ gapPercentOf(by) }`, colour: COLOURS.plan }
}

// How fast the days run: as set until all 10 meals are fed, then fast enough that the days after
// the last feed take ALL_FED_SECONDS.
const speedOf = (schedule, round) => {
  if (mealsLeftOf(round) > 0) return 1

  const left = schedule.end - schedule.starts[round.buys.at(-1)]

  return Math.max(1, left / ALL_FED_SECONDS)
}

const buttonWordsOf = ({ phase, round }) => {
  if (phase === 'ready') return 'Feed'
  if (phase !== 'run') return 'Round done'
  if (mealsLeftOf(round) === 0) return 'All fed'
  if (!canFeed(round)) return 'Fed today'

  return 'Feed'
}

// The round's own CSS: marks pop in, the average lines glide, and the day's time runs down.
const PLAN_CSS = `
@keyframes lt-plan-pop {
  from { transform: scale(0) }
  60% { transform: scale(1.35) }
  to { transform: scale(1) }
}
.lt-plan .lt-plan-pop {
  transform-box: fill-box;
  transform-origin: center;
  animation: lt-plan-pop 260ms ease-out
}
.lt-plan .lt-plan-line { transition: transform 220ms ease-out }
@keyframes lt-plan-day {
  from { transform: scaleX(1) }
  to { transform: scaleX(0) }
}
.lt-plan-bar {
  transform-origin: left center;
  animation-name: lt-plan-day;
  animation-timing-function: linear;
  animation-fill-mode: both
}
@keyframes lt-plan-big {
  0%, 100% { transform: scale(1) }
  50% { transform: scale(1.12) }
}
.lt-plan-big { animation: lt-plan-big 0.5s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) {
  .lt-plan .lt-plan-pop, .lt-plan-big { animation: none }
  .lt-plan .lt-plan-line { transition: none }
}
`

const CloseButton = ({ onClose }) => (
  <button
    type='button'
    aria-label='Close the game'
    className='toy-button !min-h-9 !px-2.5 text-lg leading-none'
    onPointerDown={(event) => event.stopPropagation()}
    onClick={onClose}
  >
    ×
  </button>
)

const PILL = { background: 'var(--paper)', border: '2.5px solid var(--edge)' }

// The player's 10 pretend dollars: a coin each, faded once spent.
const YourMeals = ({ round, tokenRefs }) => (
  <div className='flex items-center gap-1.5'>
    <span className='w-9 text-xs font-black' style={{ color: COLOURS.you }}>You</span>
    <div className='flex flex-wrap gap-0.5'>
      {Array.from({ length: PLAN.MEALS }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            tokenRefs.current[index] = element
          }}
          className='flex transition-opacity duration-150'
          style={{ opacity: index < round.buys.length ? 0.18 : 1 }}
        >
          <DollarCoin size={18} />
        </span>
      ))}
    </div>
  </div>
)

// The plan's 10 meals: a diamond each, faded once used.
const PlanMeals = ({ round }) => (
  <div className='flex items-center gap-1.5'>
    <span className='w-9 text-xs font-black' style={{ color: COLOURS.plan }}>Plan</span>
    <div className='flex flex-wrap items-center gap-0.5'>
      {Array.from({ length: PLAN.MEALS }, (_, index) => (
        <span key={index} className='flex h-4 w-4 items-center justify-center'>
          <span
            className='block h-2.5 w-2.5 rotate-45 rounded-[2px] transition-opacity duration-150'
            style={{
              background: COLOURS.plan,
              opacity: index < round.planBuys.length ? 0.18 : 1
            }}
          />
        </span>
      ))}
    </div>
  </div>
)

// One round on its days. PlanRun below picks the days and mounts this once they are known.
const PlanGame = (props) => {
  const { days, state, wear, onDone, onClose, record, payout, unpaid, autoplay, onTick } = props
  const { first: given, madeUp = false, month = null, endNote = null, endExtra = null } = props
  const { mystery = null, rival = null, dates = null, readyLine = null } = props
  const first = given ?? !(record?.rounds > 0)
  const schedule = useMemo(() => scheduleOf(days), [days])
  const moves = useMemo(() => movesOf(days), [days])
  const lessMotion = useLessMotion()

  const [phase, setPhase] = useState('ready')
  const [paused, setPaused] = useState(false)
  const [round, setRound] = useState(() => startOf(days))
  const [result, setResult] = useState(null)
  const [meal, setMeal] = useState(null)

  const roundRef = useRef(round)
  const clock = useRef(0)
  const bot = useRef(null)
  const mealKey = useRef(0)
  const reported = useRef(false)
  const timers = useRef([])
  const rootRef = useRef(null)
  const chartBoxRef = useRef(null)
  const fxRef = useRef(null)
  const petRef = useRef(null)
  const buttonRef = useRef(null)
  const doneRef = useRef(null)
  const tokenRefs = useRef([])
  const chartSize = useSize(chartBoxRef)
  const rootSize = useSize(rootRef)

  const name = state?.name || state?.symbol || 'your pet'
  const symbol = state?.symbol || name
  const shown = days[round.day]
  const move = moves[round.day]
  const isBigDay = phase === 'run' && schedule.big.includes(round.day)
  const lead = leadOf(days, round)
  const coaching = first && phase === 'run'
  const coach = coaching ? coachOf(round) : null
  const note = coaching ? buyNoteOf(round) : null

  const later = (callback, ms) => {
    timers.current.push(setTimeout(callback, ms))
  }

  const commit = (next) => {
    roundRef.current = next
    setRound(next)
  }

  const squash = () => {
    if (lessMotion || !petRef.current) return

    petRef.current.animate([
      { transform: 'scale(1.14, 0.86)' },
      { transform: 'scale(0.96, 1.05)', offset: 0.5 },
      { transform: 'scale(1, 1)' }
    ], { duration: 260, easing: 'ease-out' })
  }

  const eat = () => {
    mealKey.current += 1
    setMeal({ size: 'crumb', key: mealKey.current })
    squash()
  }

  // A meal flies from its heart in the row into the pet, which takes a bite as it lands.
  const serve = (index) => {
    const token = tokenRefs.current[index]
    const layer = fxRef.current
    if (lessMotion || !token || !layer || !petRef.current) return eat()

    const box = layer.getBoundingClientRect()
    const spot = token.getBoundingClientRect()
    const from = { left: spot.left - box.left + spot.width / 2, top: spot.top - box.top }

    flyTo(layer, token, from, petRef.current).finished.then(eat).catch(() => {})
  }

  const feed = () => {
    const current = roundRef.current

    if (!canFeed(current)) {
      if (buttonRef.current && !lessMotion) shake(buttonRef.current)

      return
    }

    const next = feedOf(current)
    const index = next.buys.length - 1

    commit(next)
    play('pickup', index)
    serve(index)
  }

  // The end is the same for a lower price or a higher one: one month proves nothing either way.
  const showEnd = () => {
    setPhase('end')
    play('treat')
  }

  // The last day is over: meals left are bought on it, then the end card.
  const finish = useEffectEvent(() => {
    const before = roundRef.current
    const finished = finishOf(before, days)
    const outcome = resultOf(days, finished)

    commit(finished)
    setResult(outcome)

    Array.from({ length: finished.forced }, (_, step) => before.buys.length + step)
      .forEach((index, step) => {
        later(() => {
          play('pickup', index)
          serve(index)
        }, step * FORCED_GAP_MS)
      })

    setPhase(finished.forced > 0 ? 'forced' : 'ending')
    later(showEnd, finished.forced > 0 ? FORCED_MS : END_PAUSE_MS)

    if (reported.current) return

    reported.current = true
    onDone?.({ ...outcome, spend: spendOf(finished.buys) })
  })

  const newDay = useEffectEvent(() => {
    play('tick')

    const choice = bot.current?.(viewOf(days, roundRef.current))

    if (choice) feed()
  })

  // Moves the round on to the day showing at `seconds` of play.
  const advance = useEffectEvent((seconds) => {
    const target = dayAt(schedule, seconds)
    let next = roundRef.current

    while (next.day < target) next = nextDayOf(next, days)
    if (next === roundRef.current) return

    commit(next)
    newDay()
  })

  // The clock: each day shows for its time, a big day a little longer.
  useEffect(() => {
    if (phase !== 'run' || paused) return

    let frame = 0
    let last = null

    const tick = (now) => {
      const seconds = last === null ? 0 : Math.min(MAX_FRAME, (now - last) / 1000)
      const speed = speedOf(schedule, roundRef.current)

      last = now
      clock.current += seconds * speed

      if (clock.current >= schedule.end) return finish()

      advance(clock.current)
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)

    return () => cancelAnimationFrame(frame)
  }, [phase, paused, schedule])

  const begin = () => {
    if (phase !== 'ready') return

    // Setting up the browser's audio can take 100 ms. Doing it on the start tap keeps that
    // pause out of the round.
    warmUp()

    bot.current = BOTS[autoplay]?.(days) ?? null
    clock.current = 0
    document.activeElement?.blur?.()
    setPhase('run')
    play('tick')

    if (bot.current?.(viewOf(days, roundRef.current))) feed()
  }

  const pressNow = () => {
    if (phase === 'ready') return begin()
    if (phase !== 'run') return
    if (paused) return setPaused(false)
    if (bot.current) return

    feed()
  }

  const press = useEffectEvent(pressNow)

  const hide = useEffectEvent(() => {
    if (document.hidden && phase === 'run') setPaused(true)
  })

  // One input: tap the feed area or press space. Buttons answer their own clicks.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (!FEED_KEYS.includes(event.key) || isFormField(event.target)) return
      if (isButton(event.target)) return

      event.preventDefault()
      if (!event.repeat) press()
    }

    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('visibilitychange', hide)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])

  useEffect(() => {
    onTick?.({ days, round, phase })
  }, [onTick, days, round, phase])

  useEffect(() => {
    if (phase === 'end') doneRef.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    const pending = timers.current

    return () => pending.forEach(clearTimeout)
  }, [])

  // A meal's "just ate" face goes back to normal a little after the bite.
  useEffect(() => {
    if (!meal) return

    const timer = setTimeout(() => setMeal(null), 2200)

    return () => clearTimeout(timer)
  }, [meal])

  const onFeedArea = (event) => {
    if (event.button !== 0) return

    event.preventDefault()
    pressNow()
  }

  // A keyboard click on the button (Enter or space while it has focus); taps come through the
  // area around it.
  const onButtonClick = (event) => {
    if (event.detail === 0) pressNow()
  }

  const dayLength = schedule.starts[round.day + 1] === undefined
    ? schedule.end - schedule.starts[round.day]
    : schedule.starts[round.day + 1] - schedule.starts[round.day]

  const speed = speedOf(schedule, round)

  // Not a disabled button: a tap on "Fed today" still answers, with a small shake.
  const feedable = phase === 'ready' || canFeed(round)

  // A ladder month has its own lesson, said with this round's numbers (lib/plan/ladder). Any
  // other round says in one line why it went as it did (endWhyOf).
  const monthLesson = result && month ? ladderLessonOf(month, days, round) : null
  const lesson = monthLesson?.lesson ?? (result ? endWhyOf({ days, ...round }, result) : null)

  // Every price on screen, the header's, the chart's labels and the end card's, prints beside
  // the same prices, so they all have the same decimals.
  const beside = shownPricesOf(days, round)

  // At the end the chart keeps at least its smallest height and the end card scrolls instead.
  const ended = phase === 'end' && Boolean(result)

  // A daily month hides its coin until the end; a friend's round shows only once it is over.
  const title = mystery ? `Daily month ${ mystery.number }` : symbol
  const shownRival = ended && isRival(rival) ? rival : null

  const wide = (rootSize?.width ?? 0) >= WIDE
  const petSize = wide ? 176 : 112

  return (
    <div
      ref={rootRef}
      className='lt-plan @container relative h-full w-full select-none overflow-hidden'
      style={{ background: 'var(--bg)', WebkitTouchCallout: 'none' }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <style>{PLAN_CSS}</style>
      <div className='flex h-full flex-col gap-2 p-3 @2xl:flex-row @2xl:gap-4 @2xl:p-4'>
        <div className={`flex min-w-0 flex-1 flex-col gap-2 ${ ended ? '' : 'min-h-0' }`}>
          <div className='relative z-30 flex items-center gap-2'>
            <p
              className='min-w-0 flex-1 truncate rounded-full px-3 py-1 text-sm font-black'
              style={PILL}
            >
              {title} · Day {round.day + 1} of {days.length}
            </p>
            {onClose && <CloseButton onClose={onClose} />}
          </div>
          <div className='flex items-end gap-3 px-1'>
            <p
              className='font-display text-4xl font-bold leading-none tabular-nums'
              aria-live='polite'
            >
              {shown ? priceBesideOf(shown.close, beside) : '–'}
            </p>
            <p
              className='pb-0.5 text-lg font-black tabular-nums'
              style={{ color: moveColourOf(move) }}
            >
              {moveOf(move)}
            </p>
            {isBigDay && (
              <p
                className='lt-plan-big mb-0.5 rounded-full px-2 py-0.5 text-xs font-black'
                style={{ background: 'var(--watch-soft)', color: 'var(--watch)' }}
              >
                Big day!
              </p>
            )}
          </div>
          <div className='h-1.5 overflow-hidden rounded-full' style={{ background: 'var(--line)' }}>
            {phase === 'run' && (
              <div
                key={round.day}
                className='lt-plan-bar h-full rounded-full'
                style={{
                  background: 'var(--ink-soft)',
                  animationDuration: `${ dayLength / speed }s`,
                  animationPlayState: paused ? 'paused' : 'running'
                }}
              />
            )}
          </div>
          <div
            className='relative min-h-0 flex-1 overflow-hidden rounded-2xl'
            style={{ ...PILL, minHeight: 150 }}
          >
            <div ref={chartBoxRef} className='absolute inset-0'>
              {chartSize && (
                <PlanChart
                  days={days}
                  round={round}
                  width={chartSize.width}
                  height={chartSize.height}
                  note={note}
                  beside={beside}
                  rival={shownRival}
                />
              )}
            </div>
            {coach && (
              <p
                key={coach}
                className='animate-grow absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap
                  rounded-full px-3 py-1 text-sm font-black'
                style={{ background: 'var(--ink)', color: 'var(--paper)' }}
                role='status'
              >
                {coach}
              </p>
            )}
            {phase === 'forced' && (
              <p
                className='animate-grow absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap
                  rounded-full px-3 py-1 text-sm font-black'
                style={{ background: 'var(--watch-soft)', color: 'var(--watch)' }}
                role='status'
              >
                {forcedLineOf(round.forced)}
              </p>
            )}
          </div>
        </div>
        {ended
          ? (
            <EndCard
              result={result}
              lesson={lesson}
              lessonProof={monthLesson?.proof ?? null}
              note={endNote}
              payout={payout}
              unpaid={unpaid}
              onClose={onClose}
              doneRef={doneRef}
              beside={beside}
              extra={endExtra}
              rival={shownRival}
              facts={mystery ? mysteryFactsOf(mystery) : sourceLineOf({ madeUp, dates })}
            />
          )
          : (
            <div
              className='flex shrink-0 flex-col gap-2 @2xl:w-72'
              onPointerDown={onFeedArea}
              style={{ touchAction: 'manipulation' }}
            >
              <p
                className='h-5 text-center text-sm font-black'
                style={{ color: lead?.colour }}
                aria-live='polite'
              >
                {lead?.text}
              </p>
              <div
                className='flex items-center gap-3 @2xl:flex-1 @2xl:flex-col-reverse
                  @2xl:justify-between'
              >
                <div ref={petRef} style={{ transformOrigin: '50% 90%' }}>
                  <PetArt
                    state={state}
                    size={petSize}
                    meal={meal}
                    wear={wear}
                  />
                </div>
                <div
                  className='flex min-w-0 flex-1 flex-col gap-1.5 @2xl:w-full @2xl:flex-none
                    @2xl:rounded-2xl @2xl:p-3'
                  style={{ background: wide ? 'var(--paper)' : undefined }}
                >
                  <YourMeals round={round} tokenRefs={tokenRefs} />
                  <PlanMeals round={round} />
                  <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
                    {mealsLeftOf(round)} left · plan {planMealsLeftOf(round)} left
                  </p>
                </div>
              </div>
              <button
                ref={buttonRef}
                type='button'
                className='toy-button toy-button-primary w-full !min-h-14 text-lg'
                aria-disabled={!feedable}
                style={{ opacity: feedable ? 1 : 0.55 }}
                onClick={onButtonClick}
              >
                {buttonWordsOf({ phase, round })}
              </button>
            </div>
          )}
      </div>
      <div ref={fxRef} className='pointer-events-none absolute inset-0 z-10' />
      {phase === 'ready' && (
        <ReadyCard
          name={name}
          madeUp={madeUp}
          line={readyLine ?? (month ? ladderReadyLineOf(month, name) : null)}
          dayCount={days.length}
          dates={dates}
          mystery={Boolean(mystery)}
          onStart={begin}
        />
      )}
      {phase === 'run' && paused && <PausedCard onResume={() => setPaused(false)} />}
    </div>
  )
}

/**
 * "Beat the plan": a pet's real day closes play out one day at a time, about 35 seconds in all.
 * The player has 10 pretend meals of $1 and feeds on the days they pick; a steady plan feeds
 * every third day from day 1, the same days in every round. Only the days so far show. The lower
 * average price wins. One input: tap the Feed area, or press space. Fills its parent and does not
 * touch storage.
 * @param {Object} props
 * @param {import('@/app/lib/pet/contract').PetState} props.state
 * @param {{ t: number, close: number }[]} props.points Day closes, oldest first, 30 or more. With
 *   more, a 30 day window is picked by the UTC day (windowOf in lib/plan/round)
 * @param {string|null} [props.wear] A look the pet wears, passed to PetArt
 * @param {(result: { paid: number, planPaid: number, won: boolean, by: number,
 *   outcome: 'won'|'lost'|'tie', forced: number, fed: number,
 *   spend: { day: number, usd: number }[] }) => void} [props.onDone] Once, when the round
 *   ends. `paid` and `planPaid` are prices a coin, `by` how far apart they are as a share of
 *   `planPaid` (under 0.5% is a tie). `forced` is the dollars left for the last day, `fed` the
 *   dollars fed by hand (0 to 10). `spend` is the days bought on and the dollars of each, the
 *   last day's left-overs too (spendOf). Store the next record with recordAfter(record,
 *   result): its `best` and `worst` are `(planPaid - paid) / planPaid`
 * @param {() => void} [props.onClose] The "Done" button and the close button
 * @param {{ you: number, plan: number, rounds: number, best: number|null,
 *   worst: number|null }} [props.record] The lifetime record before this round, as
 *   recordAfter in lib/plan/round makes it. With no rounds in it, this is the first round
 * @param {number} [props.payout] Treats the rules paid for this round, shown on the end card once
 *   known. 0 shows no pill
 * @param {'fed'|'pet'|'day'|null} [props.unpaid] Why the rules paid nothing for this round,
 *   said on the end card: `fed` under 3 dollars fed by hand, `pet` this pet already paid today,
 *   `day` the day's paid plays are used up
 * @param {boolean} [props.first] The player's first round ever: a few words over the chart and
 *   a label on the first buys teach while it plays. Left out, it is true when `record` has no
 *   rounds yet
 * @param {boolean} [props.madeUp] The month is made up (the sample's, sampleMonthOf): the ready
 *   card says so
 * @param {string|null} [props.month] A month ladder month's key (lib/plan/ladder), played on
 *   `points` from ladderDaysOf: the ready card says which, and the end card says its lesson and
 *   proof in place of the usual lesson line
 * @param {string|null} [props.endNote] One more line for the end card, once known: for a ladder
 *   month, ladderClearLineOf
 * @param {string|null} [props.readyLine] Said on the ready card in place of its own line (the
 *   ladder's "Made-up month 2 of 6"), such as for a friend's challenge. Left out, nothing changes
 * @param {import('react').ReactNode} [props.endExtra] Shown in the end card under "Done", such
 *   as a Share button. Left out, the end card is as it was
 * @param {{ number: number, coin: { symbol: string, name: string }, from: string, to: string,
 *   prices: number[] }|null} [props.mystery] The daily month (/api/daily's answer): the header
 *   says "Daily month 9" in place of the coin, the ready card says the prices are scaled, and
 *   the end card's caption names the coin and its days (mysteryFactsOf). Pass the scaled
 *   prices as `points`
 *   (indexedOf in lib/daily)
 * @param {{ label: string, paid: number, buys?: { day: number, usd: number }[] }|null}
 *   [props.rival] A friend's round on the same days, shown only once the round is over: their
 *   buys and average on the chart, and the end card leads with who paid less of the two. `paid`
 *   is on the prices this round plays; `buys` (the friend's `spend`) may be missing
 * @param {{ from: number|string, to: number|string }|null} [props.dates] A real month's first
 *   and last day, said on the ready card and the end card
 * @param {number} [props.round] Rounds played so far: each round picks a 30 day window the
 *   player has not just seen (windowOf in lib/plan/round). For the sample, pass the same round to
 *   sampleMonthOf
 * @param {'dip'|'bottom'|'chase'|'eager'|'random'|'copy'|'best'|'worst'} [props.autoplay] A bot
 *   plays the round, for the lab and tests
 * @param {(game: { days: Object[], round: Object, phase: string }) => void} [props.onTick] On
 *   every change, for the lab and tests
 */
export const PlanRun = (props) => {
  const { points, wear = null, round = 0, ...rest } = props
  const today = useToday()
  const pointsKey = JSON.stringify(points ?? [])

  // Keyed by what the points say and the UTC day, so a reload is the same round.
  const days = useMemo(() => {
    return today === null ? [] : windowOf(JSON.parse(pointsKey), today, round)
  }, [pointsKey, today, round])

  if (days.length === 0) {
    return <div className='h-full w-full' style={{ background: 'var(--bg)' }} />
  }

  const key = [today, days[0].t, days.length, days.at(-1).close].join('-')

  return <PlanGame key={key} days={days} wear={wear} {...rest} />
}
