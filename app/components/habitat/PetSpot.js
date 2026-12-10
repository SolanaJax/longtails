'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import {
  GuessIcon,
  LearnIcon,
  MiniSnack,
  PlanIcon,
  WalkIcon
} from '@/app/components/sheet/DockIcons'
import { PixelBubble } from '@/app/components/world/PixelBubble'
import { bagValueText } from '@/app/lib/bag'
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
const NameTag = ({ state, waiting, dot, planned, twin }) => (
  <span data-stays-home='' className={TAG_CLASS} style={TAG_STYLE}>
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

// How much empty room the art leaves above the pet's head (or its hat), in screen pixels. A small
// pet in a big box has a lot, and its bubble would float up to the row above and look like that
// pet's. Read off the drawn picture, so it is right for every species, stage and look.
const MOST_AIR = 0.6

const airAboveOf = (svg) => {
  const box = svg.getBBox()
  const view = svg.viewBox.baseVal
  if (!view || view.height === 0 || box.height === 0) return 0

  const scale = svg.getBoundingClientRect().height / view.height

  return Math.max(0, Math.round((box.y - view.y) * scale))
}

const bubbleShiftOf = (art) => {
  const svg = art?.querySelector('svg')
  if (!svg) return ''

  const height = svg.getBoundingClientRect().height
  const air = Math.min(airAboveOf(svg), Math.round(height * MOST_AIR))

  return air > 0 ? `translateY(${ air }px)` : ''
}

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
  const grown = useGrowth(state.stage)
  const art = useRef(null)
  const slot = useRef(null)
  const drawn = `${ state.address }|${ state.stage }|${ size }|${ wear }|${ grown }`

  // The bubble comes down into that room, so it sits right over its own pet. Set on the slot
  // after layout: the drawn picture is only known once it is on screen.
  useLayoutEffect(() => {
    if (slot.current) slot.current.style.transform = bubbleShiftOf(art.current)
  }, [drawn])

  return (
    <li className='flex justify-center'>
      <button
        type='button'
        onClick={() => onOpen(state.address)}
        className={SPOT_CLASS}
        aria-label={spotLabelOf(state, bubble)}
      >
        <span ref={slot} data-stays-home='' className='relative z-10 flex h-11 items-end'>
          {bubble && <Bubble bubble={bubble} px={px} />}
        </span>
        <span
          ref={art}
          key={grown}
          className={grown > 0 ? `animate-grow ${ PET_CLASS }` : PET_CLASS}
        >
          <Pet
            state={state}
            size={size}
            wear={wear}
            withStyles={false}
          />
        </span>
        <NameTag
          state={state}
          waiting={isWaiting(card)}
          dot={dot}
          planned={planned}
          twin={twin}
        />
      </button>
    </li>
  )
}
