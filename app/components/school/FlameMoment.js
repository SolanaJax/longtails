'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { FlameIcon } from '@/app/components/pet/Icons'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { prizeLine } from '@/app/lib/game/flame'
import { play } from '@/app/lib/sound'

// A day flame milestone ("7 day flame!") from any action: a guess, a walk. It shows after that
// action's own card, one at a time, from the one host the habitat mounts.

const waiting = { list: [], listeners: new Set() }

const subscribe = (listener) => {
  waiting.listeners.add(listener)

  return () => waiting.listeners.delete(listener)
}

const firstWaiting = () => waiting.list[0] ?? null

const noneOnServer = () => null

const changed = () => waiting.listeners.forEach((listener) => listener())

/**
 * @param {number} days The milestone just reached: 3, 7, 14, 30, 60 or 100
 */
export const showFlameMoment = (days) => {
  if (!(days > 0)) return

  waiting.list = [...waiting.list, days]
  changed()
}

const done = () => {
  waiting.list = waiting.list.slice(1)
  changed()
}

/**
 * The flame moment itself, also used inside the school's lesson end.
 * @param {{ days: number, children?: React.ReactNode }} props children: the buttons
 */
export const FlameCard = ({ days, children }) => (
  <div className='flex flex-col items-center gap-3 text-center'>
    <span className='animate-arrive'>
      <FlameIcon state='lit' size={96} title={null} />
    </span>
    <p className='font-display text-3xl font-bold'>{days} day flame!</p>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      {prizeLine(days)} for {days} days of play.
    </p>
    {children}
  </div>
)

const Moment = ({ days, pet }) => {
  const box = useRef(null)

  useEffect(() => {
    play('levelUp')
  }, [days])

  useOwnKeys(box, done)

  return createPortal(
    <div
      className='animate-fade fixed inset-0 z-[80] grid place-items-center p-6'
      style={{ background: 'var(--scrim)' }}
    >
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={`${ days } day flame`}
        tabIndex={-1}
        className='toy-card w-full max-w-sm p-6'
      >
        <FlameCard days={days}>
          <button
            type='button'
            className='toy-button toy-button-primary !min-h-12 w-full'
            onClick={done}
          >
            Nice
          </button>
          <ShareButton card={pet ? { kind: 'flame', days, pet } : null} />
        </FlameCard>
      </div>
    </div>,
    document.body
  )
}

/**
 * Whether a flame moment waits to show, so another popup (a new badge) can wait its turn.
 * @returns {boolean}
 */
export const useFlameWaiting = () => {
  return useSyncExternalStore(subscribe, firstWaiting, noneOnServer) !== null
}

/**
 * Mount once. It waits until `quiet` is true (no other card on screen), then shows the next
 * milestone. `pet` is the share-card pet, the one with the most bond.
 * @param {{ quiet?: boolean, pet?: Object|null }} props
 */
export const FlameMoments = ({ quiet = true, pet = null }) => {
  const days = useSyncExternalStore(subscribe, firstWaiting, noneOnServer)
  if (!quiet || days === null) return null

  return <Moment days={days} pet={pet} />
}
