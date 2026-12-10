'use client'

import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { skyBackground } from '@/app/components/habitat/Sky'
import { PetArt } from '@/app/components/pet/PetArt'
import { PixelArt } from '@/app/components/world/PixelArt'
import { Backdrop, CLOUDS_SIZE, HILLS_SIZE, PARALLAX } from '@/app/components/run/Backdrop'
import { ChartStrip, stripYOf } from '@/app/components/run/ChartStrip'
import {
  bump,
  burst,
  dropFrom,
  dustAt,
  fadeAway,
  flash,
  flicker,
  flyTo,
  kickAt,
  knockAway,
  momentAt,
  pop,
  popAt,
  scatter,
  shake,
  springBack,
  streakLostAt,
  tumble
} from '@/app/components/run/effects'
import { EndCard, PausedCard, ReadyCard, RunTreatIcon } from '@/app/components/run/RunCards'
import {
  JUMP_PIP_LEGEND,
  JUMP_PIP_ROWS,
  JUMP_PIP_USED_LEGEND,
  PARACHUTE_LEGEND,
  PARACHUTE_ROWS
} from '@/app/components/run/sprites'
import { Terrain } from '@/app/components/run/Terrain'
import { pixelVars } from '@/app/components/world/pixels'
import { skyOf } from '@/app/lib/attention'
import { mashBot, perfectBot, simpleBot } from '@/app/lib/run/bots'
import { factLinesOf, levelOf, lineAt, progressOf } from '@/app/lib/run/level'
import { questionOf } from '@/app/lib/run/question'
import { noTreatTipOf } from '@/app/lib/run/tips'
import { PHYSICS, paceOfEnergy, startOf, stepRun, treatsOf } from '@/app/lib/run/physics'
import { play, warmUp } from '@/app/lib/sound'

// Where the pet stands on screen: across, and how far down its ground is. Two thirds down, so
// the world fills a phone instead of the sky.
const PET_AT = 0.25
const GROUND_AT = 0.66

// Room kept free at the top for the header and the chart strip.
const HUD_SPACE = 124

// Over the pet's picture, room for the pickups over its head, in grid pixels.
const HEAD_ROOM = 12

// Sky to fit over the ground line, in grid pixels: the pet and a held jump.
const SKY_ROWS = 64

// Grid pixels to fit across: a phone shows about 90, so the pet is about a quarter of it.
const ACROSS = 90

// Floating down a long drop, the camera looks this far ahead of the pet, in grid pixels.
const FALL_LOOK = 30

// The pet's picture is 32 grid pixels square with its feet on row 30.
const SCENE = 32
const FEET_ROW = 30

const MIN_PX = 2
const MAX_PX = 4

// A frame longer than this (a hidden tab, a hiccup) counts as this long, so nothing jumps.
const MAX_FRAME = 0.1

const CAMERA_EASE = 6

// Presses are ignored this long after the end card shows, so a mashed press does not close it
// and the day's line has a moment to be read.
const ARM_MS = 1500

// A 24 hour fall past this is a crash, not a dip.
const CRASH_BELOW = -24

// A spring throws faster than the camera eases: past this many grid pixels over its room the
// camera keeps up at once.
const UP_SLACK = 4
const SQUASH_EASE = 12
const TILT_EASE = 14
const BOB_RATE = 7
const REACT_MS = 700
const END_PAUSE_MS = 700

// The pet leans into the run, tilts back as it takes off and forward as it comes down, in
// degrees.
const TILTS = [
  { isMatch: (state) => state.still > 0, angle: 0 },
  { isMatch: (state) => state.grounded, angle: 5 },
  { isMatch: (state) => state.vy > 0, angle: -9 },
  { isMatch: () => true, angle: 4 }
]

// A puff of dust behind the feet every this many grid pixels of running.
const KICK_EVERY = 11

// The far hills stand a little above the ground line. Up a climb they fall away below; down a
// fall they rise no further than this, in grid pixels, so they never fill the sky.
const HILLS_SINK = -4
const HILLS_MOST_UP = 6

// The clouds drift this many grid pixels a second on their own.
const CLOUD_DRIFT = 2

// Speed lines from this pace on: a pet with lots of energy.
const FAST = 1.15

// The streak shows from this many in a row.
const STREAK_FROM = 2

const JUMP_KEYS = [' ', 'Spacebar', 'ArrowUp']
const FORM_TAGS = ['INPUT', 'SELECT', 'TEXTAREA']

const LESS_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeMotion = (onChange) => {
  const query = window.matchMedia(LESS_MOTION)

  query.addEventListener('change', onChange)

  return () => query.removeEventListener('change', onChange)
}

const wantsLessMotion = () => window.matchMedia(LESS_MOTION).matches

const useLessMotion = () => useSyncExternalStore(subscribeMotion, wantsLessMotion, () => false)

const useSize = (ref) => {
  const [size, setSize] = useState(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect

      setSize({ width, height })
    })

    observer.observe(element)

    return () => observer.disconnect()
  }, [ref])

  return size
}

// One grid pixel in screen pixels: as big as fits, so the pet and a held jump fit under the
// header. 4 on a phone and a 600 px box, 3 on a small phone, 2 on a very small box.
const pxOf = ({ width, height }) => {
  const across = width / ACROSS
  const down = (height * GROUND_AT - HUD_SPACE) / SKY_ROWS

  return Math.min(MAX_PX, Math.max(MIN_PX, Math.floor(Math.min(across, down))))
}

const lerp = (from, to, share) => from + (to - from) * share

const easeOf = (seconds, rate) => 1 - Math.exp(-seconds * rate)

const snapOf = () => {
  const ratio = window.devicePixelRatio || 1

  return (value) => Math.round(value * ratio) / ratio
}

const tiltOf = (state) => TILTS.find((row) => row.isMatch(state)).angle

// "SOL today: +9.1%", and "SOL: +9.1%" when the box is narrow.
const ChangeLine = ({ symbol, change }) => {
  const known = Number.isFinite(change)
  const sign = change > 0 ? '+' : ''

  return (
    <>
      {symbol}
      <span className='hidden @sm:inline'> today</span>
      {known && `: ${ sign }${ change.toFixed(1) }%`}
    </>
  )
}

// The day's change from the pet's state: what the rest of the app shows.
const changeOfState = (state) => {
  const vital = state?.vitals?.find((each) => each.key === 'change24h')

  return Number.isFinite(vital?.value) ? vital.value : undefined
}

// "14:15": the local time of day, to the nearest quarter hour.
const QUARTER_HOUR = 15 * 60 * 1000

const clockOf = (t) => {
  const rounded = Math.round(t / QUARTER_HOUR) * QUARTER_HOUR

  return new Date(rounded).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// The parachute over a pet floating down a long drop.
const Parachute = ({ px, parachuteRef }) => (
  <div
    ref={parachuteRef}
    className='pointer-events-none absolute left-1/2'
    style={{ top: -px * 6, transform: 'translateX(-50%)', display: 'none' }}
    aria-hidden='true'
  >
    <PixelArt rows={PARACHUTE_ROWS} legend={PARACHUTE_LEGEND} px={px} />
  </div>
)

const lineColourOf = ({ height, change }) => {
  if (height === 0) return 'var(--ink-soft)'

  return (change ?? 0) >= 0 ? 'var(--good)' : 'var(--bad)'
}

const isFormField = (target) => FORM_TAGS.includes(target?.tagName)

const isButton = (target) => Boolean(target?.closest?.('button, a, select, input'))

const BOTS = {
  stroll: () => simpleBot({ chasing: false }),
  simple: () => simpleBot(),
  perfect: (level) => perfectBot(level),
  mash: () => mashBot({ held: true })
}

const newEngine = (level) => {
  const state = startOf(level)

  return {
    level,
    state,
    prev: state,
    acc: 0,
    input: { pressed: false, held: false },
    presses: 0,
    bot: null,
    camY: state.y,
    camTarget: state.y,
    camStart: state.y,
    squash: 0,
    tilt: 0,
    lastKick: state.x,
    screen: { left: 0, top: 0, petLeft: 0, petTop: 0 },
    treatEls: [],
    springEls: [],
    thornEls: []
  }
}

const Counter = ({ treats, counterRef, iconRef }) => (
  <div
    ref={counterRef}
    className='flex items-center gap-1.5 rounded-full px-3 py-1 font-black'
    style={{ background: 'var(--paper)', border: '2.5px solid var(--edge)' }}
    aria-label={`${ treats } ${ treats === 1 ? 'treat' : 'treats' }`}
  >
    <span ref={iconRef} className='flex'>
      <RunTreatIcon px={2} />
    </span>
    <span className='tabular-nums'>{treats}</span>
  </div>
)

const CloseButton = ({ onClose }) => (
  <button
    type='button'
    aria-label='Close the walk'
    className='toy-button !min-h-9 !px-2.5 text-lg leading-none'
    onPointerDown={(event) => event.stopPropagation()}
    onClick={onClose}
  >
    ×
  </button>
)

const PIPS = Array.from({ length: PHYSICS.JUMPS }, (_, index) => index)

// A star's pixel in screen pixels: 3 on a phone, 2 on a small one.
const pipPxOf = (px) => Math.max(2, Math.min(3, px - 1))

// The jumps left, as stars over the pet's head: each star has its used grey copy on top, hidden
// until the jump is spent. The inner row is the one that shakes, so the outer one keeps it
// centred.
const JumpPips = ({ px, pipsRef }) => (
  <div
    className='pointer-events-none absolute left-1/2'
    style={{ top: -px * 4, transform: 'translateX(-50%)' }}
    aria-hidden='true'
  >
    <div ref={pipsRef} className='flex' style={{ gap: px }}>
      {PIPS.map((index) => (
        <span key={index} className='relative block'>
          <PixelArt rows={JUMP_PIP_ROWS} legend={JUMP_PIP_LEGEND} px={pipPxOf(px)} />
          <PixelArt
            rows={JUMP_PIP_ROWS}
            legend={JUMP_PIP_USED_LEGEND}
            px={pipPxOf(px)}
            className='absolute inset-0'
            style={{ visibility: 'hidden' }}
          />
        </span>
      ))}
    </div>
  </div>
)

// A dark outline, so the streak reads on any sky.
const OUTLINE = [
  '0 2px 0 var(--edge)',
  '0 -2px 0 var(--edge)',
  '2px 0 0 var(--edge)',
  '-2px 0 0 var(--edge)'
].join(', ')

const SpeedLines = ({ px }) => (
  <div className='lt-run-lines absolute' style={{ left: px * 2, top: px * 16 }} aria-hidden='true'>
    {[0, 1, 2].map((index) => (
      <span
        key={index}
        className='absolute block'
        style={{
          top: index * px * 4,
          left: -index * px * 2,
          width: px * 6,
          height: px,
          background: 'color-mix(in srgb, var(--paper) 85%, transparent)',
          animationDelay: `${ -index * 0.1 }s`
        }}
      />
    ))}
  </div>
)

// The ground's colours, which follow the theme, and what the walk hides or moves with CSS.
const RUN_CSS = `
.lt-run {
  --run-dirt: #c99a6b;
  --run-dirt-deep: #8c6340;
  --run-speck: #ae7f53;
  --run-stone: #e0c09a;
  --run-stone-light: #f3dfc3;
  --run-pit: #3b2b30;
}
@media (prefers-color-scheme: dark) {
  .lt-run {
    --run-dirt: #5e4534;
    --run-dirt-deep: #3c2b20;
    --run-speck: #4e392b;
    --run-stone: #77604d;
    --run-stone-light: #8f7862;
    --run-pit: #0f0b12;
  }
}
.lt-run .lt-heart { display: none }
.lt-run-stroll [data-treat] { opacity: 0.4 }
@keyframes lt-run-speed {
  from { transform: translateX(0); opacity: 0.9 }
  to { transform: translateX(-24px); opacity: 0 }
}
.lt-run-lines span { animation: lt-run-speed 0.32s linear infinite }
@keyframes lt-run-fill {
  from { transform: scaleX(1) }
  to { transform: scaleX(0) }
}
.lt-run-fill {
  animation-name: lt-run-fill;
  animation-timing-function: linear;
  animation-fill-mode: both
}
@media (prefers-reduced-motion: reduce) {
  .lt-run-lines { display: none }
}
`

/**
 * "Take it for a walk": the pet runs along its token's last 24 hours of prices. One input (tap,
 * click, space or the up arrow; hold for a higher jump). Crumbs build a streak, 4 real treats sit
 * on the hardest jumps and a streak of 25 pays one more. Thorns trip a pet that jumps into them.
 * Each jump uses one of the 3 stars over the pet's head, and a pause in tapping refills them.
 * It never fails. Fills its parent and does not touch storage.
 * @param {Object} props
 * @param {import('@/app/lib/pet/contract').PetState} props.state Its change24h vital is the
 *   day's change the walk shows, over the points' own
 * @param {{ t: number, close: number }[]} props.points The last 24 hours, oldest first. Older
 *   points are left out
 * @param {(result: { treats: number, bonus: number, streak: number, crumbs: number,
 *   total: number, perfect: boolean }) => void} [props.onDone] Once, when the walk reaches the
 *   end. `treats` is 0 to 5 (the 4 on the level plus 1 for a streak of 25), `bonus` is 1 when
 *   that streak treat is one of them, `streak` the longest streak, `crumbs`
 *   the crumbs picked up and `total` the crumbs a perfect walk gets. A stroll reports 0 treats,
 *   0 crumbs and no streak
 * @param {() => void} [props.onClose] The "Done" button and the close button
 * @param {{ streak: number, treats: number }|null} [props.best] The best walk so far, for the
 *   end card
 * @param {number} [props.payout] Treats paid for this walk, shown on the end card once known
 * @param {number} [props.bond] Bond this walk pays, shown on the end card when above 0
 * @param {string|null} [props.wear] A look the pet wears, passed to PetArt
 * @param {(game: { level: Object, state: Object }) => void} [props.onTick] Every frame, for the
 *   lab and tests
 * @param {'simple'|'perfect'|'mash'} [props.autoplay] A bot plays the walk, for the lab and tests
 * @param {(answer: { right: boolean }) => void} [props.onAnswer] Once, when the player taps a
 *   spot, or on a flat day an answer, to the end card's question (questionOf in
 *   lib/run/question). Every walk asks one: with fewer than 2 prices it is the day from the
 *   state's `priceUsd` and 24 hour change
 * @param {number} [props.answerPayout] Treats the rules paid for the answer, shown once known
 */
export const ChartRun = (props) => {
  const { state, points, onDone, onClose, best = null, payout, bond, wear = null } = props
  const { onTick, autoplay, onAnswer, answerPayout = 0 } = props

  // Keyed by what the points say, so a new array with the same prices keeps the same walk.
  const pointsKey = JSON.stringify(points ?? [])
  const stateChange = changeOfState(state)

  const level = useMemo(() => {
    return levelOf(JSON.parse(pointsKey), { change: stateChange })
  }, [pointsKey, stateChange])

  const facts = useMemo(() => factLinesOf(JSON.parse(pointsKey), clockOf), [pointsKey])
  const price = state?.priceUsd

  const question = useMemo(() => {
    return questionOf(JSON.parse(pointsKey), { price, change: stateChange })
  }, [pointsKey, price, stateChange])

  const lessMotion = useLessMotion()
  const rootRef = useRef(null)
  const size = useSize(rootRef)
  const px = size ? pxOf(size) : 3

  const [phase, setPhase] = useState('ready')
  const [paused, setPaused] = useState(false)
  const [stroll, setStroll] = useState(false)
  const [treats, setTreats] = useState(0)
  const [outcome, setOutcome] = useState(null)
  const [fact, setFact] = useState(null)
  const [tip, setTip] = useState(null)
  const [chosen, setChosen] = useState(null)
  const [reacting, setReacting] = useState(false)
  const [armed, setArmed] = useState(false)

  const engine = useRef(null)
  const stageRef = useRef(null)
  const worldRef = useRef(null)
  const worldFxRef = useRef(null)
  const petRef = useRef(null)
  const tumbleRef = useRef(null)
  const squashRef = useRef(null)
  const streakRef = useRef(null)
  const fxRef = useRef(null)
  const dotRef = useRef(null)
  const clipRef = useRef(null)
  const counterRef = useRef(null)
  const iconRef = useRef(null)
  const hillsRef = useRef(null)
  const cloudsRef = useRef(null)
  const parachuteRef = useRef(null)
  const pipsRef = useRef(null)
  const doneRef = useRef(null)
  const timers = useRef({ react: null, end: null, arm: null })
  const reported = useRef(false)

  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const clipId = `run-clip-${ id }`
  const ids = useMemo(() => ({
    crumb: `run-crumb-${ id }`,
    treat: `run-treat-${ id }`,
    thorn: `run-thorn-${ id }`,
    dirt: `run-dirt-${ id }`
  }), [id])

  const pace = paceOfEnergy(state?.energy)
  const name = state?.name || state?.symbol || 'your pet'
  const symbol = state?.symbol || name
  const sky = state ? skyOf([state]) : 'clear'
  const change = level.summary.change
  const lineColour = lineColourOf(level.summary)

  // The far hills and the clouds slide by slower than the ground, and less up and down.
  const placeBackdrop = (game, x, line, snap) => {
    const rise = (game.camY - game.camStart) * px
    const hillsTile = HILLS_SIZE.width * px
    const cloudsTile = CLOUDS_SIZE.width * px
    const hillsLeft = snap(-((x * px * PARALLAX.hills) % hillsTile))
    const sink = Math.max(-HILLS_MOST_UP * px, rise * PARALLAX.hills)
    const hillsTop = snap(line - (HILLS_SIZE.height - HILLS_SINK) * px + sink)
    const drift = (x * PARALLAX.clouds + game.state.time * CLOUD_DRIFT) * px
    const cloudsLeft = snap(-(drift % cloudsTile))
    const cloudsTop = snap(rise * PARALLAX.clouds)

    hillsRef.current.style.transform = `translate3d(${ hillsLeft }px, ${ hillsTop }px, 0)`
    cloudsRef.current.style.transform = `translate3d(${ cloudsLeft }px, ${ cloudsTop }px, 0)`
  }

  // Puts the world, the pet and the chart dot where the game says, between the last two steps.
  const place = useEffectEvent((share, seconds) => {
    const game = engine.current
    if (!game || !size || !worldRef.current || !petRef.current) return

    const snap = snapOf()
    const { state: now, prev } = game
    const x = lerp(prev.x, now.x, share)
    const y = lerp(prev.y, now.y, share)
    const settled = now.grounded || now.still > 0
    const line = size.height * GROUND_AT

    // In the air the camera follows down at once, and up only as far as it must to keep the
    // pet and what it reaches for under the header. Floating down, it looks ahead.
    const upRoom = Math.max(10, (line - HUD_SPACE) / px - SCENE - HEAD_ROOM)
    const inAir = Math.max(Math.min(game.camTarget, now.y), now.y - upRoom)
    const ahead = now.floating ? now.y - FALL_LOOK : inAir

    game.camTarget = settled ? now.y : Math.min(inAir, ahead)
    game.camY += (game.camTarget - game.camY) * easeOf(seconds, CAMERA_EASE)
    game.camY = Math.max(game.camY, now.y - upRoom - UP_SLACK)

    const anchorX = size.width * PET_AT
    const left = snap(anchorX - x * px)
    const top = snap(line + game.camY * px)
    const running = now.grounded && now.still <= 0 && phase === 'run' && !lessMotion
    const bob = running ? (Math.floor(now.time * BOB_RATE) % 2) * px : 0
    const petTop = snap(line - (y - game.camY) * px - FEET_ROW * px - bob)
    const petLeft = snap(anchorX - SCENE / 2 * px)

    game.screen = { left, top, petLeft, petTop }
    worldRef.current.style.transform = `translate3d(${ left }px, ${ top }px, 0)`
    petRef.current.style.transform = `translate3d(${ petLeft }px, ${ petTop }px, 0)`

    game.squash *= Math.exp(-seconds * SQUASH_EASE)
    game.tilt += ((lessMotion ? 0 : tiltOf(now)) - game.tilt) * easeOf(seconds, TILT_EASE)

    const squash = lessMotion ? 0 : game.squash
    const scale = `scale(${ 1 - squash * 0.12 }, ${ 1 + squash * 0.15 })`

    squashRef.current.style.transform = `rotate(${ game.tilt }deg) ${ scale }`
    if (parachuteRef.current) parachuteRef.current.style.display = now.floating ? '' : 'none'

    if (running && now.x - game.lastKick > KICK_EVERY) {
      kickAt(worldFxRef.current, { x: now.x - 5, y: now.y, px })
      game.lastKick = now.x
    }

    placeBackdrop(game, x, line, snap)

    const progress = progressOf(level, x)

    dotRef.current.style.left = `calc(${ progress * 100 }% - 7px)`
    dotRef.current.style.top = `${ stripYOf(lineAt(level.line, progress)) - 7 }px`
    clipRef.current.setAttribute('width', String(progress * 100))
  })

  const showStreak = (count) => {
    const label = streakRef.current
    if (!label) return

    const shown = count >= STREAK_FROM && !stroll

    label.textContent = `x${ count }`
    label.style.opacity = shown ? '1' : '0'
    if (shown && !lessMotion) pop(label)
  }

  // A gold star is a jump left, a grey one used. Only redrawn when the count changes.
  const showPips = (game) => {
    const row = pipsRef.current
    if (!row || game.shownJumps === game.state.jumps) return

    const pips = [...row.children]

    game.shownJumps = game.state.jumps
    pips.forEach((pip, index) => {
      pip.lastElementChild.style.visibility = index < game.state.jumps ? 'hidden' : 'visible'
    })
  }

  // A press with no jump left: a soft click and the stars shake, and the pet runs on.
  const emptyPress = () => {
    play('tick')
    if (!pipsRef.current) return

    if (lessMotion) flicker(pipsRef.current)
    else shake(pipsRef.current)
  }

  // A treat flies to the counter, from a spot on screen.
  const flyTreat = (from) => {
    const icon = iconRef.current?.firstElementChild
    if (!icon || !counterRef.current) return

    flyTo(fxRef.current, icon, from, counterRef.current).finished
      .then(() => bump(counterRef.current))
      .catch(() => {})
  }

  // A thorn took a treat already picked up: it falls out of the counter, and the counter shakes.
  const dropTreat = (game) => {
    setTreats(treatsOf(game.state))

    const icon = iconRef.current?.firstElementChild
    if (!icon || !counterRef.current) return

    if (lessMotion) flicker(counterRef.current)
    else {
      dropFrom(fxRef.current, icon, counterRef.current)
      shake(counterRef.current)
    }
  }

  const react = () => {
    setReacting(true)
    clearTimeout(timers.current.react)
    timers.current.react = setTimeout(() => setReacting(false), REACT_MS)
  }

  // A crumb counts for the streak; a real treat flies to the counter at once and is kept.
  const pickUp = (game, event) => {
    const { treat, index, step, streak, real } = event
    const element = game.treatEls[index]

    if (element) element.style.visibility = 'hidden'
    showStreak(streak)

    if (!real) return play('pickup', step)

    play('treat')
    popAt(worldFxRef.current, { x: treat.x, y: treat.y, px, golden: true })
    flyTreat({ left: game.screen.left + treat.x * px, top: game.screen.top - treat.y * px })
    setTreats(treatsOf(game.state))
    react()
  }

  // The streak bonus: a moment over the game, and one more treat to the counter.
  const streakBonus = (game, event) => {
    const { petLeft, petTop } = game.screen

    play('lucky', 4)
    momentAt(fxRef.current, `Streak ${ event.streak }! +1`, { top: petTop - px * 6 })
    flyTreat({ left: petLeft + SCENE / 2 * px, top: petTop + SCENE / 3 * px })
    setTreats(treatsOf(game.state))
    react()
  }

  // A thorn or a hole has to be felt: the stumble sound, a short flash, the streak breaking with
  // "x13 lost", the crumbs ahead scattering, and a thorn's treat falling out of the counter. A wall
  // is only a bump: the sound and the tumble.
  const stumbleOf = (game, event) => {
    if (event.bump) return bumpOf()

    const { petLeft, petTop } = game.screen
    const broken = !stroll && event.streak >= STREAK_FROM

    play('stumble')
    showStreak(0)
    if (event.dropped) dropTreat(game)

    if (broken) {
      streakLostAt(fxRef.current, event.streak, {
        left: petLeft + SCENE / 2 * px,
        top: petTop - px * 10
      })
    }

    if (lessMotion) flicker(petRef.current)
    else {
      flash(fxRef.current)
      shake(stageRef.current)
      tumble(tumbleRef.current, { px, inHole: event.inHole })
    }

    event.lost.forEach((index, order) => {
      const element = game.treatEls[index]
      if (!element) return

      if (lessMotion) knockAway(element)
      else scatter(element, order)
    })
  }

  const bumpOf = () => {
    play('stumble')

    if (lessMotion) flicker(petRef.current)
    else {
      shake(stageRef.current)
      tumble(tumbleRef.current, { px, inHole: false })
    }
  }

  // One tap answers the end card's question, once.
  const answer = (key) => {
    if (chosen !== null || !question) return

    setChosen(key)
    play(key === question.answer ? 'right' : 'wrong')
    onAnswer?.({ right: key === question.answer })
  }

  const celebrate = (game) => {
    const icon = iconRef.current?.firstElementChild
    if (!icon || lessMotion) return

    const { petLeft, petTop } = game.screen

    burst(fxRef.current, icon, { left: petLeft + SCENE / 2 * px, top: petTop + SCENE / 3 * px })
  }

  const finish = (game) => {
    const { crumbs: got, realTreats, bestStreak } = game.state
    const perfect = !stroll && got === level.total && realTreats === level.realTotal

    const result = {
      treats: stroll ? 0 : treatsOf(game.state),
      bonus: stroll ? 0 : game.state.bonus,
      streak: stroll ? 0 : bestStreak,
      crumbs: stroll ? 0 : got,
      total: level.total,
      perfect
    }

    play(perfect ? 'reveal' : 'treat')
    if (perfect) celebrate(game)

    // A different true line about the day each walk, and for a walk with no treat a tip that
    // fits what the player did.
    setFact(facts[Math.floor(Math.random() * facts.length)] ?? null)
    setTip(noTreatTipOf({
      presses: game.presses,
      planPresses: level.plan.length,
      thornHits: game.state.thornHits
    }))

    setOutcome(result)
    timers.current.end = setTimeout(() => setPhase('end'), END_PAUSE_MS)

    if (reported.current) return

    reported.current = true
    onDone?.(result)
  }

  const HANDLERS = {
    jump: (game) => {
      play('jump')
      game.squash = 1
    },
    spring: (game, event) => {
      play('jump')
      game.squash = event.high ? 2 : 1.6

      const element = game.springEls[event.index]

      if (element) springBack(element)
      if (!lessMotion) {
        dustAt(worldFxRef.current, { x: game.state.x, y: game.state.y, px, strength: 1 })
      }
    },
    land: (game, event) => {
      const strength = Math.min(1, event.speed / 220)

      if (event.speed > 40) play('land')
      game.squash = -strength
      if (event.speed > 90 && !lessMotion) {
        dustAt(worldFxRef.current, { x: game.state.x, y: game.state.y, px, strength })
      }
    },
    pickup: pickUp,
    bonus: streakBonus,
    thorn: (game, event) => {
      const element = game.thornEls[event.index]

      if (element) knockAway(element)
    },
    fork: (game, event) => {
      event.off.forEach((index) => game.treatEls[index] && fadeAway(game.treatEls[index]))
    },
    miss: () => showStreak(0),
    empty: emptyPress,
    stumble: stumbleOf,
    end: finish
  }

  const handle = useEffectEvent((events) => {
    const game = engine.current

    events.forEach((event) => HANDLERS[event.type]?.(game, event))
    showPips(game)
    onTick?.(game)
  })

  // The game, made fresh for each level.
  useEffect(() => {
    const root = rootRef.current

    engine.current = newEngine(level)
    engine.current.treatEls = level.treats.map((treat) => {
      return root?.querySelector(`[data-treat="${ treat.id }"]`) ?? null
    })

    engine.current.springEls = level.springs.map((_, index) => {
      return root?.querySelector(`[data-spring="${ index }"]`) ?? null
    })

    engine.current.thornEls = level.thorns.map((_, index) => {
      return root?.querySelector(`[data-thorn="${ index }"]`) ?? null
    })
  }, [level])

  // Before the start and on every resize: put everything in place.
  useEffect(() => {
    place(1, 0)
  }, [size, px, level, phase])

  // The loop: fixed steps of game time, drawn every frame between the last two steps.
  useEffect(() => {
    if (phase !== 'run' || paused) return

    const game = engine.current
    const options = { collect: !stroll }
    let frame = 0
    let last = null

    const tick = (now) => {
      const seconds = last === null ? 0 : Math.min(MAX_FRAME, (now - last) / 1000)
      const events = []

      last = now
      game.acc += seconds * pace

      while (game.acc >= PHYSICS.STEP && !game.state.done) {
        const input = game.bot ? game.bot(level, game.state) : game.input
        const result = stepRun(level, game.state, input, options)

        if (input.pressed) game.presses += 1

        game.prev = game.state
        game.state = result.state
        game.input.pressed = false
        game.acc -= PHYSICS.STEP
        events.push(...result.events)
      }

      place(game.state.done ? 1 : game.acc / PHYSICS.STEP, seconds)
      handle(events)

      if (!game.state.done) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)

    return () => cancelAnimationFrame(frame)
  }, [phase, paused, stroll, level, pace])

  const begin = (walkAlone) => {
    const game = engine.current
    if (!game || phase !== 'ready') return

    // Setting up the browser's audio can take 100 ms. Doing it on the start tap keeps that
    // pause out of the walk.
    warmUp()

    const botKind = walkAlone ? 'stroll' : autoplay

    game.squash = 1
    game.bot = BOTS[botKind]?.(level) ?? null
    document.activeElement?.blur?.()
    setStroll(walkAlone)
    setPhase('run')
  }

  const press = useEffectEvent(() => {
    if (phase === 'ready') return begin(false)
    if (phase !== 'run') return
    if (paused) return setPaused(false)
    if (engine.current.bot) return

    engine.current.input.pressed = true
    engine.current.input.held = true
  })

  const release = useEffectEvent(() => {
    if (engine.current) engine.current.input.held = false
  })

  const hide = useEffectEvent(() => {
    if (!document.hidden || phase !== 'run') return

    release()
    setPaused(true)
  })

  // One input: tap, click, space or the up arrow. Holding makes the jump higher.
  useEffect(() => {
    const root = rootRef.current

    const onPointerDown = (event) => {
      if (event.button !== 0 || isButton(event.target)) return

      event.preventDefault()
      press()
    }

    const onKeyDown = (event) => {
      if (!JUMP_KEYS.includes(event.key) || isFormField(event.target)) return
      if (isButton(event.target) && phase !== 'run') return

      event.preventDefault()
      if (!event.repeat) press()
    }

    const onKeyUp = (event) => {
      if (!JUMP_KEYS.includes(event.key)) return
      if (phase === 'run') event.preventDefault()

      release()
    }

    root.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    document.addEventListener('visibilitychange', hide)

    return () => {
      root.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [phase])

  // The end card takes presses, and focus, a moment after it shows.
  useEffect(() => {
    if (phase !== 'end') return

    timers.current.arm = setTimeout(() => {
      setArmed(true)
      doneRef.current?.focus({ preventScroll: true })
    }, ARM_MS)
  }, [phase])

  // With a question, Done only shows once it is answered, and takes focus then.
  useEffect(() => {
    if (chosen !== null && armed) doneRef.current?.focus({ preventScroll: true })
  }, [chosen, armed])

  useEffect(() => {
    const pending = timers.current

    return () => {
      clearTimeout(pending.react)
      clearTimeout(pending.end)
      clearTimeout(pending.arm)
    }
  }, [])

  const petSize = SCENE * px

  // Clip, not hidden: a hidden box can still be scrolled by focus or scrollIntoView, which
  // pushed the end card off the left edge.
  const rootClass = 'lt-run @container relative h-full w-full select-none overflow-clip'
  const strollClass = stroll ? 'lt-run-stroll' : ''
  const fast = pace >= FAST && phase === 'run'

  return (
    <div
      ref={rootRef}
      className={`${ rootClass } ${ strollClass }`}
      style={{
        ...pixelVars(px),
        background: skyBackground(sky),
        touchAction: 'none',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none'
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <style>{RUN_CSS}</style>
      <Backdrop
        kind={sky}
        px={px}
        hillsRef={hillsRef}
        cloudsRef={cloudsRef}
        cloudsTop={HUD_SPACE + px * 6}
      />
      <div ref={stageRef} className='absolute inset-0'>
        <div ref={worldRef} className='absolute left-0 top-0' style={{ willChange: 'transform' }}>
          <Terrain level={level} px={px} ids={ids} />
          <div ref={worldFxRef} className='pointer-events-none absolute left-0 top-0' />
        </div>
        <div
          ref={petRef}
          data-run-pet=''
          className='absolute left-0 top-0'
          style={{ width: petSize, height: petSize, willChange: 'transform' }}
        >
          {fast && <SpeedLines px={px} />}
          <Parachute px={px} parachuteRef={parachuteRef} />
          {!stroll && <JumpPips px={px} pipsRef={pipsRef} />}
          <div ref={tumbleRef} style={{ transformOrigin: '50% 60%' }}>
            <div ref={squashRef} style={{ transformOrigin: `50% ${ FEET_ROW / SCENE * 100 }%` }}>
              <PetArt
                state={state}
                size={petSize}
                reacting={reacting}
                reactionKey={treats}
                wear={wear}
                withStyles={false}
              />
            </div>
          </div>
          <span
            ref={streakRef}
            className='pointer-events-none absolute left-1/2 top-0 text-xl font-black'
            style={{
              opacity: 0,
              transform: 'translateX(-50%)',
              color: 'var(--sun)',
              textShadow: OUTLINE,
              transition: 'opacity 200ms'
            }}
            aria-hidden='true'
          />
        </div>
      </div>

      {/* Over the cards (z-20) so the x stays tappable; the treats fly over it to the counter. */}
      <div className='pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 p-3'>
        <div className='pointer-events-auto flex items-center gap-2'>
          <p
            className='min-w-0 flex-1 truncate rounded-full px-3 py-1 text-sm font-black'
            style={{ background: 'var(--paper)', border: '2.5px solid var(--edge)' }}
          >
            <ChangeLine symbol={symbol} change={change} />
          </p>
          <Counter treats={treats} counterRef={counterRef} iconRef={iconRef} />
          {onClose && <CloseButton onClose={onClose} />}
        </div>
        <div
          className='mx-auto w-full max-w-md rounded-2xl px-3 py-1'
          style={{
            background: 'color-mix(in srgb, var(--paper) 88%, transparent)',
            border: '2.5px solid var(--edge)'
          }}
        >
          <p className='text-[11px] font-extrabold' style={{ color: 'var(--ink-soft)' }}>
            {level.summary.label}
          </p>
          <ChartStrip
            line={level.line}
            colour={lineColour}
            clipId={clipId}
            clipRef={clipRef}
            dotRef={dotRef}
            dashed={!level.summary.known}
          />
        </div>
      </div>
      <div ref={fxRef} className='pointer-events-none absolute inset-0 z-30' />
      {phase === 'ready' && (
        <ReadyCard
          name={name}
          question={question}
          calm={lessMotion}
          onStart={() => begin(false)}
          onStroll={() => begin(true)}
        />
      )}
      {phase === 'run' && paused && <PausedCard onResume={() => setPaused(false)} />}
      {phase === 'end' && (
        <EndCard
          treats={outcome?.treats ?? 0}
          streakBonus={outcome?.bonus ?? 0}
          streak={outcome?.streak ?? 0}
          perfect={outcome?.perfect ?? false}
          stroll={stroll}
          fact={fact}
          tip={tip}
          crash={Number.isFinite(change) && change <= CRASH_BELOW}
          best={best}
          payout={payout}
          bond={bond}
          armed={armed}
          armMs={ARM_MS}
          onClose={onClose}
          doneRef={doneRef}
          question={question}
          chosen={chosen}
          answerPayout={answerPayout}
          onAnswer={answer}
        />
      )}
    </div>
  )
}
