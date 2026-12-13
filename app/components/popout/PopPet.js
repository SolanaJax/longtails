'use client'

import { useEffect, useState } from 'react'
import { waitingStateOf } from '@/app/components/habitat/checkupWaits'
import { Pet } from '@/app/components/pet/Pet'
import { appetiteLevelOf, firstReasonOf, popOrder } from '@/app/lib/attention'
import { bagValueText } from '@/app/lib/bag'
import { stateOf } from '@/app/lib/care/book'
import { SLEEPY_EGG } from '@/app/lib/pet/sleepyEgg'
import { moodLabelOf } from '@/app/lib/pet/engine/mood'
import { APPETITE_WORDS } from '@/app/lib/words'

const CYCLE_MS = 8_000

const BUBBLE_STYLE = {
  background: 'var(--bubble)',
  borderColor: 'var(--accent)',
  color: 'var(--bubble-ink)'
}

const CREDIT = {
  live: 'Data by CoinGecko API. Moods worked out by Longtails.',
  sample: 'Sample pets, made-up numbers'
}

export const PopEmpty = ({ children }) => (
  <div className='flex h-full flex-col items-center justify-center gap-2 p-4 text-center'>
    <Pet state={SLEEPY_EGG} size={96} />
    <p className='text-sm font-bold'>{children}</p>
  </div>
)

// The desktop pet: the pet that most needs attention first, then the others in turn.
// Clicking it opens that pet's sheet in the main window.
export const PopPet = ({ pets, sample = false, wearOf = () => null, onPick }) => {
  const [index, setIndex] = useState(0)
  const ordered = popOrder(pets.map(stateOf))

  useEffect(() => {
    const timer = setInterval(() => setIndex((value) => value + 1), CYCLE_MS)

    return () => clearInterval(timer)
  }, [])

  if (ordered.length === 0) return <PopEmpty>No pets here yet.</PopEmpty>

  const position = index % ordered.length
  const state = ordered[position]
  const pet = pets.find((item) => item.state.address === state.address)
  const [need = null] = pet?.care.needs ?? []

  // While its check-up question waits, nothing here names what is wrong: no condition art, no
  // reason line, and the vague line in place of its headline (as on the habitat).
  const waiting = Boolean(pet?.checkupWords)
  const shown = waiting ? waitingStateOf(state, pet.checkupWords) : state
  const bubble = waiting && need?.kind === 'checkup' ? null : need
  const appetite = appetiteLevelOf(state)
  const moodLine = [moodLabelOf(state), appetite !== 'none' && APPETITE_WORDS[appetite]]
    .filter(Boolean)
    .join(' · ')

  return (
    <button
      type='button'
      onClick={() => onPick(state.address)}
      className='pet-window flex h-full w-full flex-col items-center gap-1 p-3 text-center'
      style={{ background: 'var(--bg)', color: 'var(--ink)' }}
      title='Open this pet in Longtails'
    >
      <span className='farm-view window-view pointer-events-none'>
        <Pet
          state={shown}
          size={160}
          gift={need?.kind === 'gift'}
          wear={wearOf(state.address)}
        />
      </span>
      <span className='window-name font-display text-xl font-bold leading-tight'>
        {state.symbol}
        <span className='ml-2 text-sm' style={{ color: 'var(--ink-soft)' }}>
          {state.holding && bagValueText(state.holding)}
        </span>
      </span>
      <span className='text-xs font-extrabold uppercase' style={{ color: 'var(--muted)' }}>
        {moodLine}
      </span>
      {bubble && (
        <span
          className='rounded-2xl border-2 px-2.5 py-1 text-xs font-extrabold leading-tight'
          style={BUBBLE_STYLE}
        >
          {bubble.prompt}
        </span>
      )}
      {position === 0 && !waiting && (
        <span className='text-xs font-bold' style={{ color: 'var(--accent)' }}>
          {firstReasonOf(state)}
        </span>
      )}
      <span className='line-clamp-3 text-sm font-bold leading-snug'>{shown.headline}</span>
      <span className='mt-auto text-[11px]' style={{ color: 'var(--muted)' }}>
        {position + 1} of {ordered.length} · {sample ? CREDIT.sample : CREDIT.live}
      </span>
    </button>
  )
}
