'use client'

import { Ground } from '@/app/components/habitat/Ground'
import { Pet } from '@/app/components/pet/Pet'
import { PixelPattern } from '@/app/components/world/PixelArt'
import { tightSizeOf } from '@/app/components/world/pixels'
import { plural } from '@/app/lib/format'

const SHOWN = 8

// A pixel picket fence: pale stone posts with pointed tops on two rails.
const FENCE = [
  '..e.....',
  '.ese....',
  '.ese....',
  'eeeeeeee',
  '.ese....',
  '.ese....',
  'eeeeeeee',
  '.ese....',
  '.ese....'
]

const FENCE_LEGEND = { e: 'var(--grave-deep)', s: 'var(--stone)' }

const Fence = ({ px }) => (
  <PixelPattern
    rows={FENCE}
    legend={FENCE_LEGEND}
    px={px}
    className='block w-full'
    style={{ height: FENCE.length * px }}
  />
)

const TAG_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--grave-line)' }

const SIGN_STYLE = { '--pb-bg': 'var(--grave)', '--pb-edge': 'var(--grave-line)' }

const BUTTON_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

// Ghosts float in step, all at one height, and move in whole grid pixels.
const Ghost = ({ state, px, onOpen }) => (
  <li>
    <button
      type='button'
      onClick={() => onOpen(state.address)}
      className='pet-spot animate-pixel-bob flex cursor-pointer flex-col items-center gap-1'
      aria-label={`${ state.name } is a ghost. Open its sheet.`}
    >
      <span className='pet-art pointer-events-none block'>
        <Pet state={state} size={tightSizeOf(px)} withStyles={false} />
      </span>
      <span
        className='pet-tag pixel-box max-w-20 truncate px-1.5 text-center text-[11px] font-extrabold'
        style={TAG_STYLE}
      >
        {state.symbol}
      </span>
    </button>
  </li>
)

// Matches the ghost rule in app/lib/pet/engine/death.js.
const GRAVE_NOTE = 'These coins have almost no pool and no trades.'

// `total` can be more than the ghost cards sent, for wallets with very many dead tokens. `px` is
// the habitat's grid pixel, so the ghosts and the fence match the pets above them. `counting`
// while the wallet still loads: the count says so instead of jumping.
export const Graveyard = ({
  ghosts,
  px = 3,
  total = ghosts.length,
  counting = false,
  isOwner,
  demo,
  onOpen,
  onLayToRest
}) => {
  if (ghosts.length === 0) return null

  const shown = ghosts.slice(0, SHOWN)
  const more = Math.max(total, ghosts.length) - shown.length
  const canLayToRest = isOwner && !demo

  return (
    <Ground grave px={px} className='px-3 pb-4 pt-3 sm:px-5'>
      <Fence px={px} />
      <div className='mt-3 flex flex-wrap items-center justify-between gap-2'>
        <div className='pixel-box px-2 py-1' style={SIGN_STYLE}>
          <h2 className='font-display text-lg font-bold'>
            Graveyard
            <span className='ml-2 text-sm' style={{ color: 'var(--ink-soft)' }}>
              {counting ? 'counting…' : plural(Math.max(total, ghosts.length), 'ghost')}
            </span>
          </h2>
          <p className='text-xs' style={{ color: 'var(--ink-soft)' }}>{GRAVE_NOTE}</p>
        </div>
        <button
          type='button'
          className='pixel-box min-h-11 px-4 font-extrabold'
          style={BUTTON_STYLE}
          onClick={onLayToRest}
        >
          {canLayToRest ? 'Lay to rest' : 'See them all'}
        </button>
      </div>
      <ul className='mt-2 flex flex-wrap items-end justify-center gap-2 sm:justify-start'>
        {shown.map((card) => (
          <Ghost key={card.state.address} state={card.state} px={px} onOpen={onOpen} />
        ))}
        {more > 0 && (
          <li className='flex items-center'>
            <button
              type='button'
              className='pixel-box px-2 py-1 text-sm font-extrabold'
              style={TAG_STYLE}
              onClick={onLayToRest}
            >
              {counting ? 'and more' : `and ${ more } more`}
            </button>
          </li>
        )}
      </ul>
    </Ground>
  )
}
