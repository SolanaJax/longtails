'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { Sheet } from '@/app/components/sheet/Sheet'

// Three short cards the first time this browser opens a habitat: what a pet is, what a tap
// does and what to do each day. Shown once, then never again.

const KEY = 'longtails:intro'

const listeners = new Set()

// Private mode can refuse storage. Then closing it still holds for this page load.
let closed = false

const subscribe = (listener) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const readSeen = () => {
  if (closed) return true

  try {
    return window.localStorage.getItem(KEY) !== null
  } catch {
    return true
  }
}

const seenOnServer = () => true

/**
 * @returns {{ waits: boolean, done: () => void }} waits: the intro has not been seen yet
 */
export const useIntro = () => {
  const seen = useSyncExternalStore(subscribe, readSeen, seenOnServer)

  const done = useCallback(() => {
    closed = true

    try {
      window.localStorage.setItem(KEY, String(Date.now()))
    } catch {
      // Nothing to do: `closed` keeps it away until the page reloads.
    }

    listeners.forEach((listener) => listener())
  }, [])

  return { waits: !seen, done }
}

const STEPS = [
  {
    title: 'Each coin is a pet',
    text: 'Its face shows how the coin is doing today. The numbers are live from CoinGecko.'
  },
  {
    title: 'Tap a pet to check on it',
    text: 'A check-up tells you what is going on with the coin, in plain words.'
  },
  {
    title: 'Do one small thing a day',
    text: 'Follow NEXT at the top: a quiz, a walk or a short lesson. You earn treats and ' +
      'learn to invest.'
  }
]

const DOT_CLASS = 'h-2 w-2 rounded-full'

const Dots = ({ at }) => (
  <div className='flex justify-center gap-2' aria-hidden='true'>
    {STEPS.map((step, index) => (
      <span
        key={step.title}
        className={DOT_CLASS}
        style={{ background: index === at ? 'var(--accent)' : 'var(--line)' }}
      />
    ))}
  </div>
)

/**
 * @param {{ states: Object[], onDone: () => void }} props states: the habitat's pets as it
 *   shows them, one picture per card
 */
export const Intro = ({ states, onDone }) => {
  const [at, setAt] = useState(0)
  const step = STEPS[at]
  const last = at === STEPS.length - 1
  const state = states[at % states.length]

  return (
    <Sheet label='How it works' onClose={onDone}>
      <div className='flex flex-col items-center gap-4 px-6 pb-7 pt-10 text-center'>
        <Pet state={state} size={128} withStyles={false} />
        <div className='flex min-h-28 flex-col gap-2'>
          <h2 className='font-display text-2xl font-bold'>{step.title}</h2>
          <p className='text-base' style={{ color: 'var(--ink-soft)' }}>{step.text}</p>
        </div>
        <Dots at={at} />
        <button
          type='button'
          className='toy-button toy-button-primary !min-h-[52px] w-full text-lg sm:w-56'
          onClick={() => (last ? onDone() : setAt(at + 1))}
        >
          {last ? 'Start' : 'Next'}
        </button>
        {!last && (
          <button type='button' className='toy-link text-sm' onClick={onDone}>Skip</button>
        )}
      </div>
    </Sheet>
  )
}
