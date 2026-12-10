'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Pet } from '@/app/components/pet/Pet'
import { levelNameOf, unlockLineOf } from '@/app/components/sheet/playWords'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { sharePetOf } from '@/app/lib/share/pet'
import { play } from '@/app/lib/sound'

// The level-up moment. Sparks rise on both sides of the pet, and a banner with the level, its
// name and the look it can wear now drops in under the pet, over its name. The pet itself stays
// in full view: its new look is the reward. Then it is over.

const SHOW_MS = 2600

// Kept clear of the middle, where the pet stands.
const SPARKS = [
  { left: '6%', delay: '0ms', mark: '★' },
  { left: '16%', delay: '140ms', mark: '♥' },
  { left: '26%', delay: '60ms', mark: '★' },
  { left: '68%', delay: '200ms', mark: '♥' },
  { left: '78%', delay: '20ms', mark: '★' },
  { left: '88%', delay: '160ms', mark: '♥' }
]

const BANNER_CLASS = [
  'animate-banner pixel-box absolute inset-x-4 top-2 z-20 flex flex-col items-center px-3 py-2',
  'text-center'
].join(' ')

const BANNER_STYLE = {
  '--px': '3px',
  '--pb-bg': 'var(--accent)',
  '--pb-edge': 'var(--pixel-edge)',
  color: 'var(--on-accent)'
}

const sparkColour = (mark) => (mark === '★' ? 'var(--watch)' : 'var(--heart)')

// Goes in the pet's scene.
export const LevelSparks = () => (
  <span aria-hidden='true' className='pointer-events-none absolute inset-0 z-20'>
    {SPARKS.map((spark) => (
      <span
        key={spark.left}
        className='animate-rise absolute bottom-6 text-3xl leading-none'
        style={{ left: spark.left, animationDelay: spark.delay, color: sparkColour(spark.mark) }}
      >
        {spark.mark}
      </span>
    ))}
  </span>
)

/**
 * The banner, its sound and its timer. Goes just under the scene, in a box that is `relative`.
 * @param {{ levelUp: { to: number, look: string|null }, onDone: () => void }} props
 */
export const LevelUp = ({ levelUp, onDone }) => {
  const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  })

  useEffect(() => {
    play('levelUp')
    const timer = setTimeout(() => doneRef.current?.(), SHOW_MS)

    return () => clearTimeout(timer)
  }, [])

  const lookLine = unlockLineOf(levelUp.look)

  return (
    <span role='status' className={BANNER_CLASS} style={BANNER_STYLE}>
      <span className='font-display text-2xl font-bold leading-tight'>
        Level {levelUp.to}: {levelNameOf(levelUp.to)}
      </span>
      {lookLine && <span className='text-sm font-extrabold'>{lookLine}</span>}
    </span>
  )
}

const MOMENT_SCRIM = 'animate-fade fixed inset-0 z-[75] flex items-center justify-center p-5'

const MOMENT_BOX = [
  'animate-arrive relative flex w-full max-w-sm flex-col items-center gap-3 overflow-hidden',
  'rounded-[28px] border-[2.5px] px-5 pb-5 pt-6 text-center outline-none'
].join(' ')

const MOMENT_PET_SIZE = 168

const MOMENT_HEAD_STYLE = { color: 'var(--accent)' }

const PUT_ON_LINE = 'Put it on?'

// Shared from level 2 up, never for an egg, with the pet as the moment draws it.
const levelCardOf = ({ levelUp, state, wear }) => {
  if (levelUp.to < 2 || state.stage === 'egg') return null

  const pet = sharePetOf(state, { level: levelUp.to, wear: levelUp.look ?? wear })

  return pet ? { kind: 'level', pet } : null
}

/**
 * A new level, and the look it brings, as its own moment over the sheet: wherever the player is
 * scrolled, they see it. The pet shows the new look, sparks rise, the sound plays, one tap goes
 * on. Escape and the back button go on too. When the pet wears a look the player picked
 * (`lookWorn` false), the new look is only offered: "Put it on" wears it, "Keep this one" goes
 * on without.
 * @param {{ levelUp: { to: number, look: string|null, lookWorn?: boolean }, state: Object,
 *   wear: string|null, onWear: (look: string) => void, onDone: () => void }} props
 */
export const LevelMoment = ({ levelUp, state, wear, onWear, onDone }) => {
  const box = useRef(null)

  useOwnKeys(box, onDone)

  useEffect(() => {
    play('levelUp')
  }, [])

  const lookLine = unlockLineOf(levelUp.look)
  const offers = Boolean(levelUp.look) && levelUp.lookWorn === false

  const putOn = () => {
    onWear(levelUp.look)
    onDone()
  }

  return createPortal(
    <div className={MOMENT_SCRIM} style={{ background: 'var(--scrim)' }} onClick={onDone}>
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={`Level ${ levelUp.to }`}
        tabIndex={-1}
        className={MOMENT_BOX}
        style={{ background: 'var(--bg)', borderColor: 'var(--edge)' }}
        onClick={(event) => event.stopPropagation()}
      >
        <p className='font-display text-3xl font-bold leading-tight' style={MOMENT_HEAD_STYLE}>
          Level {levelUp.to}: {levelNameOf(levelUp.to)}
        </p>
        <div className='relative flex w-full justify-center'>
          <LevelSparks />
          <span className='animate-level-hop flex'>
            <Pet
              state={state}
              size={MOMENT_PET_SIZE}
              wear={levelUp.look ?? wear}
              withStyles={false}
            />
          </span>
        </div>
        {lookLine && <p className='text-sm font-extrabold'>{lookLine}</p>}
        {offers
          ? (
            <>
              <p className='font-display text-xl font-bold'>{PUT_ON_LINE}</p>
              <div className='flex w-full gap-2'>
                <button type='button' className='toy-button flex-1' onClick={onDone}>
                  Keep this one
                </button>
                <button
                  type='button'
                  autoFocus
                  className='toy-button toy-button-primary flex-1'
                  onClick={putOn}
                >
                  Put it on
                </button>
              </div>
            </>
          )
          : (
            <button
              type='button'
              autoFocus
              className='toy-button toy-button-primary w-full'
              onClick={onDone}
            >
              Nice
            </button>
          )}
        <ShareButton card={levelCardOf({ levelUp, state, wear })} />
      </div>
    </div>,
    document.body
  )
}
