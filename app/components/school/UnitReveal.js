'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { unitDoneTextOf } from '@/app/components/school/schoolWords'
import { BARE } from '@/app/lib/game'
import { play } from '@/app/lib/sound'

// The school's biggest moment: a unit is done and its look goes in every pet's wardrobe. The
// title and the buttons are there from the first frame; the pets stand bare, the look drops onto
// each head in turn with a pop, then the reveal sound and confetti. With reduced motion it all
// shows at once. When the player has pets to pick from, those pets are the faces and each one
// is a button: the dropped look is a preview, and the tap picks who wears it first.

const PET_SIZE = 116
const PICK_SIZE = 76
const PICK_SHOWN = 6
const FIRST_DROP_MS = 500
const DROP_GAP_MS = 550
const FALL_MS = 380
const CONFETTI_COUNT = 28

const CONFETTI_COLOURS = ['var(--accent)', 'var(--sun)', 'var(--good)', 'var(--heart)']

const LESS_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeMotion = (onChange) => {
  const query = window.matchMedia(LESS_MOTION)
  query.addEventListener('change', onChange)

  return () => query.removeEventListener('change', onChange)
}

const useLessMotion = () => useSyncExternalStore(
  subscribeMotion,
  () => window.matchMedia(LESS_MOTION).matches,
  () => false
)

// On the end screens every pet is glad, whatever its coin did today.
export const gladOf = (state) => ({
  ...state,
  mood: 'happy',
  conditions: [],
  health: 100,
  appetite: null
})

// The top of the pet wearing the look, falling into place over the bare pet. It lines up
// exactly when it lands, then the dressed pet takes its place.
const HAT_CLIP = { clipPath: 'inset(0 0 58% 0)' }

const Dropping = ({ state, look, size }) => (
  <span aria-hidden='true' className='animate-hat-drop absolute inset-0' style={HAT_CLIP}>
    <Pet state={state} size={size} wear={look} withStyles={false} />
  </span>
)

const Model = ({ state, look, stage, size = PET_SIZE }) => {
  const glad = gladOf(state)
  const dressed = stage === 'dressed'

  return (
    <span className='relative inline-block'>
      <span key={stage} className={dressed ? 'animate-bump inline-block' : 'inline-block'}>
        <Pet state={glad} size={size} wear={dressed ? look : BARE} withStyles={false} />
      </span>
      {stage === 'falling' && <Dropping state={glad} look={look} size={size} />}
    </span>
  )
}

const PICK_CLASS = [
  'flex w-full flex-col items-center gap-1 rounded-2xl border-[2.5px] px-2 py-2',
  'text-sm font-extrabold active:translate-y-[2px]'
].join(' ')

const PICK_STYLE = { borderColor: 'var(--edge)', background: 'var(--paper)' }

const PICKS_CLASS = 'grid w-full grid-cols-3 gap-2'

const Pickable = ({ state, look, stage, onPick }) => (
  <li>
    <button
      type='button'
      className={PICK_CLASS}
      style={PICK_STYLE}
      aria-label={`${ state.symbol } wears it`}
      onClick={() => onPick(state.address)}
    >
      <span className='pointer-events-none'>
        <Model state={state} look={look} stage={stage} size={PICK_SIZE} />
      </span>
      {state.symbol}
    </button>
  </li>
)

// A fixed spread, so the confetti looks the same on every render and needs no random numbers.
const confettiOf = (count) => Array.from({ length: count }, (_, index) => ({
  left: (index * 37) % 100,
  delay: (index * 53) % 400,
  drift: ((index * 29) % 120) - 60,
  spin: (index * 71) % 360,
  colour: CONFETTI_COLOURS[index % CONFETTI_COLOURS.length]
}))

const CONFETTI = confettiOf(CONFETTI_COUNT)

const Confetti = () => (
  <span aria-hidden='true' className='pointer-events-none absolute inset-x-0 -top-6 h-0'>
    {CONFETTI.map((bit, index) => (
      <span
        key={index}
        className='animate-confetti absolute top-0 block h-2.5 w-1.5 rounded-sm'
        style={{
          left: `${ bit.left }%`,
          background: bit.colour,
          animationDelay: `${ bit.delay }ms`,
          '--drift': `${ bit.drift }px`,
          '--spin': `${ bit.spin }deg`
        }}
      />
    ))}
  </span>
)

// Each pet goes bare, then falling, then dressed. `dropped` counts pets whose look has landed.
const stageOf = ({ index, dropped, falling }) => {
  if (index < dropped) return 'dressed'

  return index === falling ? 'falling' : 'bare'
}

const useDrops = (count, still) => {
  const [step, setStep] = useState({ dropped: still ? count : 0, falling: -1 })

  useEffect(() => {
    if (still) return

    const timers = Array.from({ length: count }, (_, index) => {
      const start = FIRST_DROP_MS + index * DROP_GAP_MS

      return [
        window.setTimeout(() => setStep({ dropped: index, falling: index }), start),
        window.setTimeout(() => {
          play('land')
          setStep({ dropped: index + 1, falling: -1 })
        }, start + FALL_MS)
      ]
    })

    return () => timers.flat().forEach((timer) => window.clearTimeout(timer))
  }, [count, still])

  return step
}

// The pets past the first six wait behind "More", already wearing the look.
const MorePets = ({ states, look, onPick }) => {
  const [open, setOpen] = useState(false)
  if (states.length === 0) return null

  if (!open) {
    return (
      <button type='button' className='toy-link text-base' onClick={() => setOpen(true)}>
        {`More pets (${ states.length })`}
      </button>
    )
  }

  return (
    <ul className={PICKS_CLASS}>
      {states.map((state) => (
        <Pickable key={state.address} state={state} look={look} stage='dressed' onPick={onPick} />
      ))}
    </ul>
  )
}

/**
 * @param {{ unit: number, look: string, models: Object[], pick?: { states: Object[],
 *   onPick: (mint: string) => void }|null, children: React.ReactNode }} props models: up to
 *   three pets to show the look on. pick: the pets that can wear it first, best bond first;
 *   they take the models' place. children: the lines and buttons under the title
 */
export const UnitReveal = ({ unit, look, models, pick = null, children }) => {
  const shown = pick ? pick.states.slice(0, PICK_SHOWN) : models
  const still = useLessMotion()
  const { dropped, falling } = useDrops(shown.length, still)
  const done = dropped >= shown.length

  useEffect(() => {
    if (done) play('reveal')
  }, [done])

  const stageAt = (index) => stageOf({ index, dropped, falling })

  return (
    <div className='relative flex w-full flex-col items-center gap-5 text-center'>
      {done && !still && <Confetti />}
      {pick
        ? (
          <div className='flex w-full flex-col items-center gap-2'>
            <ul className={PICKS_CLASS}>
              {shown.map((state, index) => (
                <Pickable
                  key={state.address}
                  state={state}
                  look={look}
                  stage={stageAt(index)}
                  onPick={pick.onPick}
                />
              ))}
            </ul>
            <MorePets states={pick.states.slice(PICK_SHOWN)} look={look} onPick={pick.onPick} />
          </div>
        )
        : (
          <div className='-mx-3 flex items-end justify-center'>
            {shown.map((state, index) => (
              <Model key={state.address} state={state} look={look} stage={stageAt(index)} />
            ))}
          </div>
        )}
      <div className='flex min-h-40 w-full flex-col items-center gap-4'>
        <p className='animate-arrive font-display text-3xl font-bold leading-tight'>
          {unitDoneTextOf({ unit, look })}
        </p>
        {children}
      </div>
    </div>
  )
}
