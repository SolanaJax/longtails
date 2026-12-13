'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Pet } from '@/app/components/pet/Pet'
import { StampIcon } from '@/app/components/pet/Icons'
import { SendVisit } from '@/app/components/sheet/SendVisit'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import { useOpenSound } from '@/app/components/shell/useSoundWhen'
import { momentOf, visitLineOf } from '@/app/components/habitat/friendWords'
import { drawnStateOf, drawnWearOf } from '@/app/lib/share/draw'

// The two friend moments, one at a time and once each: a visitor arriving (game.visitor, "POND
// came to visit and brought 3 treats."), then the pet walks into the field; and a postcard just
// collected (game.friends), with its stamp, the rules' line and "Send your pet to visit", since
// that is when a player most wants to send one back. What was already shown is kept in this
// screen's own note in the browser, apart from the game's book.

const SEEN_KEY = 'longtails:ui:friends'

const CHANGED = 'longtails:friends-seen'

const subscribe = (onChange) => {
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', onChange)

  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', onChange)
  }
}

const keyOf = (scope) => `${ SEEN_KEY }:${ scope }`

const readSeen = (scope) => {
  try {
    return localStorage.getItem(keyOf(scope)) ?? '{}'
  } catch {
    return '{}'
  }
}

const parsed = (text) => {
  try {
    return JSON.parse(text) ?? {}
  } catch {
    return {}
  }
}

const markSeen = (scope, change) => {
  const seen = { ...parsed(readSeen(scope)), ...change }

  try {
    localStorage.setItem(keyOf(scope), JSON.stringify(seen))
  } catch {
    // Private mode: the moment shows again next time, nothing worse.
  }

  window.dispatchEvent(new Event(CHANGED))
}

const SEEN_OF = {
  visit: (moment) => ({ visit: moment.visitor.code }),
  postcard: (moment) => ({ postcards: moment.friends.count })
}

/**
 * The moment waiting, or null. `showIf(free)`, called while rendering, says whether to show it
 * now. Once shown it stays until `seen()` closes it, and it counts as shown at once: opening the
 * same link again, without a new postcard or visit, does not play it a second time.
 * @param {{ game: Object, scope: string }} input
 */
export const useFriendMoment = ({ game, scope }) => {
  const text = useSyncExternalStore(subscribe, () => readSeen(scope), () => null)
  const [held, setHeld] = useState(null)

  useEffect(() => {
    if (held) markSeen(scope, SEEN_OF[held.kind](held))
  }, [held, scope])

  const ready = text !== null && game.ready
  const waiting = ready ? momentOf({ game, seen: parsed(text) }) : null
  const moment = held ?? waiting

  const showIf = (free) => {
    if (free && waiting && !held) setHeld(waiting)

    return free && Boolean(moment)
  }

  return { moment, showIf, seen: () => setHeld(null) }
}

const BOX_CLASS = [
  'toy-card flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center',
  'focus:outline-none'
].join(' ')

const Frame = ({ label, onClose, children }) => {
  const box = useRef(null)

  useOwnKeys(box, onClose)
  useOpenSound('hello')

  return createPortal(
    <div
      className='animate-fade fixed inset-0 z-[80] grid place-items-center p-6'
      style={{ background: 'var(--scrim)' }}
    >
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={label}
        tabIndex={-1}
        className={BOX_CLASS}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

const OkButton = ({ text, onClose }) => (
  <button
    type='button'
    className='toy-button toy-button-primary !min-h-12 w-full'
    onClick={onClose}
  >
    {text}
  </button>
)

const VisitMoment = ({ visitor, onClose }) => {
  const line = visitLineOf(visitor)

  return (
    <Frame label={line} onClose={onClose}>
      <span className='animate-arrive'>
        <Pet
          state={drawnStateOf(visitor.pet)}
          wear={drawnWearOf(visitor.pet)}
          size={112}
        />
      </span>
      <p className='font-display text-2xl font-bold'>{line}</p>
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
        A friend sent it to say hello. It needs no care here.
      </p>
      <OkButton text='Say hi' onClose={onClose} />
    </Frame>
  )
}

const PostcardMoment = ({ friends, game, petState, onClose }) => (
  <Frame label='A postcard from a friend' onClose={onClose}>
    <span className='animate-arrive'>
      <StampIcon month='postcard' cleared size={72} title={null} />
    </span>
    <p className='font-display text-2xl font-bold'>A postcard from a friend!</p>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{friends.line}</p>
    <OkButton text='Nice' onClose={onClose} />
    {petState && (
      <div className='flex justify-center'>
        <SendVisit game={game} state={petState} />
      </div>
    )}
  </Frame>
)

/**
 * @param {{ moment: Object|null, game: Object, petState: Object|null, onClose: () => void }}
 *   props moment: from useFriendMoment. petState: the pet "Send your pet to visit" sends
 */
export const FriendMoment = ({ moment, game, petState, onClose }) => {
  if (moment?.kind === 'visit') return <VisitMoment visitor={moment.visitor} onClose={onClose} />
  if (moment?.kind !== 'postcard') return null

  return (
    <PostcardMoment friends={moment.friends} game={game} petState={petState} onClose={onClose} />
  )
}
