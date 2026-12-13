'use client'

import { memo, useLayoutEffect, useRef, useState } from 'react'
import { showPose } from '@/app/components/pet/sprite/drive'
import { play } from '@/app/lib/sound'
import { LivePet } from '@/app/components/pet/sprite/LivePet'
import {
  GuessIcon,
  LearnIcon,
  MiniSnack,
  PlanIcon,
  WalkIcon
} from '@/app/components/sheet/DockIcons'
import { PixelBubble } from '@/app/components/world/PixelBubble'
import { bagValueText } from '@/app/lib/bag'
import { formatChange } from '@/app/lib/format'
import { isWaiting } from '@/app/lib/care/book'

// Small art in the bubble, so meal time and play read at a glance on small pets.
const MiniPaw = ({ px }) => <WalkIcon px={Math.max(1, px - 1)} />

const MiniGuess = ({ px }) => <GuessIcon px={Math.max(1, px - 1)} />

const MiniBook = ({ px }) => <LearnIcon px={Math.max(1, px - 1)} />

const MiniPlan = ({ px }) => <PlanIcon px={Math.max(1, px - 1.5)} />

const BUBBLE_ART = {
  meal: MiniSnack,
  walk: MiniPaw,
  guess: MiniGuess,
  quiz: MiniBook,
  plan: MiniPlan
}

const BUBBLE_CLASS = [
  'z-10 flex max-w-[9.5rem] items-center gap-1 px-2 py-0.5',
  'text-center text-xs font-extrabold leading-tight'
].join(' ')

// The bubble's bottom margin leaves room for its three-row tail plus one grid pixel of air, so
// the tail never touches a flag, crown or hat on the pet below.
const BUBBLE_STYLE = { color: 'var(--bubble-ink)', marginBottom: 'calc(var(--px) * 4)' }

// Symbol and value side by side on wide screens, stacked on phones so long symbols still fit.
const TAG_CLASS = [
  'pet-tag pixel-box flex max-w-full flex-col items-center px-2 py-0.5',
  'text-xs font-extrabold leading-tight sm:flex-row sm:gap-1'
].join(' ')

const TAG_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

// Hover lifts the pet one grid pixel, a press sinks it, and a pet picked with the keyboard lights
// up its name tag (see .pet-spot in globals.css).
const SPOT_CLASS = 'pet-spot flex min-w-0 max-w-full cursor-pointer flex-col items-center px-1 pb-2'

// Pointer events off: the pet's own tap reaction re-renders the art under the finger, and the
// browser then drops the click, so the sheet would never open.
const PET_CLASS = 'pet-art pointer-events-none block'

const MARK_CLASS = 'grid h-4 w-4 shrink-0 place-items-center rounded-full text-[11px] font-black'

const NewsMark = () => (
  <span className={MARK_CLASS} style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}>
    !
  </span>
)

const Bubble = ({ bubble, px }) => {
  const Art = BUBBLE_ART[bubble.art]

  return (
    <PixelBubble
      px={px}
      edge={bubble.trouble ? 'var(--bubble-trouble)' : 'var(--bubble-calm)'}
      bg='var(--bubble)'
      className={BUBBLE_CLASS}
      style={BUBBLE_STYLE}
    >
      {Art && <span className='flex shrink-0'><Art px={px} /></span>}
      {bubble.words}
      {bubble.mark && <NewsMark />}
    </PixelBubble>
  )
}

// A pet that wants something but is not one of the few that speak: a dot on its name tag.
const WantsDot = () => (
  <span
    aria-hidden='true'
    className='inline-block h-2 w-2 shrink-0 rounded-full'
    style={{ background: 'var(--bubble-trouble)' }}
  />
)

// A pet on a meal plan.
const PlanMark = () => (
  <span role='img' aria-label='On a meal plan' className='flex shrink-0'>
    <PlanIcon px={1.25} />
  </span>
)

// Two pets with one ticker each show the start of their address too: "SOL 7xKX".
export const NameTag = ({ state, waiting, dot, planned, twin }) => (
  <span className={TAG_CLASS} style={TAG_STYLE}>
    <span className='flex max-w-full items-center gap-1'>
      {dot && <WantsDot />}
      {planned && <PlanMark />}
      <span className='truncate'>{state.symbol}</span>
      {twin && (
        <span className='font-mono text-[10px]' style={{ color: 'var(--ink-soft)' }}>
          {state.address.slice(0, 4)}
        </span>
      )}
      {waiting && (
        <span
          role='img'
          aria-label='Still loading details'
          className='inline-block h-1.5 w-1.5 shrink-0 motion-safe:animate-pulse'
          style={{ background: 'var(--accent)' }}
        />
      )}
    </span>
    {state.holding && (
      <span className='font-bold' style={{ color: 'var(--ink-soft)' }}>
        {bagValueText(state.holding)}
      </span>
    )}
  </span>
)

// Bubble words keep their own "?" or "!", and are not said twice when the headline is them.
const saysOf = (state, bubble) => {
  if (!bubble || bubble.words === state.headline) return ''

  return /[.!?]$/.test(bubble.words) ? `${ bubble.words } ` : `${ bubble.words }. `
}

// What a screen reader says for the pet's spot.
export const spotLabelOf = (state, bubble) => {
  const says = saysOf(state, bubble)

  return `${ state.name }. ${ says }${ state.headline } Open its sheet.`
}

// Counts how often the stage changed after the first paint, for example when the purchase
// date lands and an egg turns out to be an adult. Each change plays a short grow animation
// instead of a sudden jump.
const useGrowth = (stage) => {
  const [seen, setSeen] = useState({ stage, times: 0 })

  if (seen.stage !== stage) setSeen({ stage, times: seen.times + 1 })

  return seen.times
}

const pulseOf = (state) => {
  if (state.conditions?.includes('asleep')) return { kind: 'sleep', words: 'Zzz' }

  const value = state.vitals?.find((vital) => vital.key === 'change24h')?.value
  if (!Number.isFinite(value)) return null

  const words = formatChange(value)
  if (words === '0%') return { kind: 'calm', words }

  return { kind: value > 0 ? 'gain' : 'loss', words }
}

const Pulse = ({ pulse, mood }) => {
  if (!pulse) return null

  return (
    <span aria-hidden='true' className='field-pulse' data-kind={pulse.kind} data-feel={mood}>
      {pulse.words}
    </span>
  )
}

// The spot owns the button. Field art needs no stroke, meal or combo handlers.
const FieldArt = memo(LivePet)

export const PetSpot = ({
  card,
  state,
  size,
  px = 3,
  wear = null,
  bubble = null,
  dot = false,
  planned = false,
  twin = false,
  onOpen
}) => {
  const stroke = useRef(null)
  const grown = useGrowth(state.stage)
  const hearts = useRef(null)
  const hold = useRef(null)

  useLayoutEffect(() => () => {
    clearTimeout(hearts.current)
    clearTimeout(hold.current)
  }, [])

  const pat = (button) => {
    clearTimeout(hearts.current)
    button.dataset.patted = ''
    play('pat')
    showPose(button, 'pat')
    hearts.current = setTimeout(() => {
      delete button.dataset.patted
      showPose(button, null)
    }, 1150)
  }

  const cancel = () => {
    clearTimeout(hold.current)
    stroke.current = null
  }

  const press = (event) => {
    if (event.button !== 0 || !event.isPrimary) return

    cancel()
    const button = event.currentTarget
    const touch = { x: event.clientX, rubbed: false }
    stroke.current = touch

    // Mobile browsers can swallow the click after a long press.
    hold.current = setTimeout(() => {
      touch.rubbed = true
      pat(button)
    }, 380)
  }

  const rub = (event) => {
    const touch = stroke.current
    if (!touch || touch.rubbed || !event.buttons) return
    if (Math.abs(event.clientX - touch.x) < 22) return

    clearTimeout(hold.current)
    touch.rubbed = true
    pat(event.currentTarget)
  }

  const tap = (event) => {
    const patted = stroke.current?.rubbed
    cancel()
    if (!event.detail || !patted) onOpen(state.address)
  }

  const pulse = pulseOf(state)
  const asleep = pulse?.kind === 'sleep'
  const context = asleep ? 'Asleep.' : pulse ? `24 hour change ${ pulse.words }.` : ''

  return (
    <button
      type='button'
      onPointerDown={press}
      onPointerMove={rub}
      onPointerUp={() => clearTimeout(hold.current)}
      onPointerLeave={() => clearTimeout(hold.current)}
      onPointerCancel={cancel}
      onContextMenu={(event) => {
        if (event.nativeEvent.pointerType === 'touch') event.preventDefault()
      }}
      onClick={tap}
      onKeyDown={(event) => {
        if (event.key === 'p' && !event.repeat) pat(event.currentTarget)
      }}
      aria-keyshortcuts='p'
      title='Tap to open. Stroke or hold to pat.'
      className={SPOT_CLASS}
      aria-label={`${ spotLabelOf(state, bubble) } ${ context }`.trim()}
    >
      <span className='ranch-talk'>
        {bubble && <Bubble bubble={bubble} px={px} />}
      </span>
      <span key={grown} className={PET_CLASS}>
        <FieldArt
          state={state}
          size={size}
          wear={wear}
        />
      </span>
      <Pulse pulse={pulse} mood={state.mood} />
      <NameTag
        state={state}
        waiting={isWaiting(card)}
        dot={dot}
        planned={planned}
        twin={twin}
      />
    </button>
  )
}
