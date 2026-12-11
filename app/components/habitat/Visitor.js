'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Pet } from '@/app/components/pet/Pet'
import { Sheet } from '@/app/components/sheet/Sheet'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { useFriends } from '@/app/components/shell/useFriends'
import { HOUR, plural } from '@/app/lib/format'
import { drawnStateOf, drawnWearOf } from '@/app/lib/share/draw'

// A friend's pet visiting (game.visitor, game/social.js visitorOf): it stands in the field with
// a "Visiting" tag and no care of its own. A tap says what it brought and when it goes home, with
// "Send one back": the thanks postcard (share/friends.js thanksCardOf) that counts for the friend.

const TAG_CLASS = [
  'pixel-box flex max-w-full flex-col items-center px-2 py-0.5',
  'text-xs font-extrabold leading-tight'
].join(' ')

const TAG_STYLE = {
  '--pb-bg': 'var(--accent-soft)',
  '--pb-edge': 'var(--accent)',
  color: 'var(--ink)'
}

const SPOT_CLASS = 'pet-spot flex min-w-0 max-w-full cursor-pointer flex-col items-center px-1 pb-2'

const nameOf = (visitor) => visitor.name ?? 'A friend\'s pet'

const broughtLineOf = (visitor) => {
  if (!(visitor.treats > 0)) return null

  return `It brought you ${ plural(visitor.treats, 'treat') }.`
}

const leavesLineOf = (visitor, now) => {
  const left = visitor.leavesAt - (now ?? visitor.seenAt)
  if (left <= HOUR) return 'It goes home soon.'

  return `It goes home in ${ plural(Math.floor(left / HOUR), 'hour') }.`
}

const VisitorCard = ({ visitor, state, wear, now, onClose }) => {
  const friends = useFriends()
  const thanks = friends ? friends.thanksCardOf(visitor, friends.myId) : null
  const brought = broughtLineOf(visitor)

  return createPortal(
    <Sheet label='Visiting' onClose={onClose}>
      <div className='flex flex-col items-center gap-3 px-5 pb-6 pt-1 text-center'>
        <Pet state={state} size={120} wear={wear} withStyles={false} />
        <h2 className='font-display text-2xl font-bold'>{nameOf(visitor)} is visiting</h2>
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          A friend sent their pet to say hello. It needs no care here.
          {brought && ` ${ brought }`}
          {` ${ leavesLineOf(visitor, now) }`}
        </p>
        <ShareButton card={thanks} label='Send one back' />
        {thanks && (
          <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
            Your friend gets a postcard when they open it.
          </p>
        )}
      </div>
    </Sheet>,
    document.body
  )
}

// After the arrival moment the pet walks in from the left, in pixel steps.
const WALK_IN = [
  { transform: 'translateX(-160px)', opacity: 0 },
  { transform: 'translateX(0)', opacity: 1 }
]

const WALK_IN_TIMING = { duration: 900, easing: 'steps(9, end)' }

const useWalkIn = (walkIn) => {
  const art = useRef(null)

  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!walkIn || still) return

    art.current?.animate?.(WALK_IN, WALK_IN_TIMING)
  }, [walkIn])

  return art
}

/**
 * A guest's spot in the field, one more grid cell after the pets: the pet, its name and a tag
 * under it ("Visiting", "Stray"). A tap calls `onOpen`, and `children` is the card it opened.
 * @param {{ label: string, name: string, tag: string, state: Object, wear?: string|string[]|null,
 *   size: number, walkIn?: boolean, onOpen: () => void, children?: React.ReactNode }} props
 *   label: the spot's name for screen readers. walkIn: it just arrived, so it walks in
 */
export const GuestSpot = ({
  label,
  name,
  tag,
  state,
  wear = null,
  size,
  walkIn = false,
  onOpen,
  children
}) => {
  const art = useWalkIn(walkIn)

  return (
    <li className='flex justify-center'>
      <button type='button' className={SPOT_CLASS} aria-label={label} onClick={onOpen}>
        <span className='h-11' />
        <span ref={art} className='pet-art pointer-events-none block'>
          <Pet state={state} size={size} wear={wear} withStyles={false} />
        </span>
        <span className={TAG_CLASS} style={TAG_STYLE}>
          <span>{name}</span>
          <span className='text-[11px]' style={{ color: 'var(--accent)' }}>{tag}</span>
        </span>
      </button>
      {children}
    </li>
  )
}

/**
 * The visitor's spot in the field.
 * @param {{ visitor: Object|null, size: number, now: number|null, walkIn?: boolean }} props
 *   visitor: game.visitor. walkIn: it just arrived, so it walks in
 */
export const VisitorSpot = ({ visitor, size, now, walkIn = false }) => {
  const [open, setOpen] = useState(false)
  if (!visitor?.pet) return null

  const state = drawnStateOf(visitor.pet)
  const wear = drawnWearOf(visitor.pet)

  return (
    <GuestSpot
      label={`${ nameOf(visitor) }, visiting from a friend`}
      name={visitor.name ?? 'Friend'}
      tag='Visiting'
      state={state}
      wear={wear}
      size={size}
      walkIn={walkIn}
      onOpen={() => setOpen(true)}
    >
      {open && (
        <VisitorCard
          visitor={visitor}
          state={state}
          wear={wear}
          now={now}
          onClose={() => setOpen(false)}
        />
      )}
    </GuestSpot>
  )
}
