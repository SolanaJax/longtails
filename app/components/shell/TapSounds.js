'use client'

import { useEffect } from 'react'
import { play, playedWithin, warmUp } from '@/app/lib/sound'

// Everything a person can press. A key marked data-quiet, or inside something marked so, stays
// silent.
const KEYS = [
  'button',
  'a[href]',
  'summary',
  '[role="button"]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  'select'
].join(', ')

const CLOSE_KEYS = '[aria-label^="Close"]'
const SLIDERS = 'input[type="range"]'

// A key that makes its own sound does it during the click, or as its panel opens right after.
const OWN_SOUND_MS = 120

// A pet purrs and a game jumps as the finger goes down, and the click only comes as it lifts.
// So a sound made during the press counts as the key's own too, for a press up to this long.
const LONGEST_PRESS_MS = 1500

const pressLengthOf = (event, pressedAt) => {
  const byPointer = event.detail > 0
  if (!byPointer) return 0

  return Math.min(Date.now() - pressedAt, LONGEST_PRESS_MS)
}

const soundOf = (key) => (key.matches(CLOSE_KEYS) ? 'close' : 'tap')

/**
 * A soft tap for every key in the app, so no press is silent. It listens on the whole page and
 * waits one turn, and a key that already made a sound of its own (a pat, a right answer, a sheet
 * opening) keeps just that one.
 */
export const TapSounds = () => {
  useEffect(() => {
    let pressedAt = 0

    const onPress = () => {
      pressedAt = Date.now()
    }

    const onClick = (event) => {
      const key = event.target.closest?.(KEYS)
      if (!key || key.closest('[data-quiet]')) return

      const quietFor = pressLengthOf(event, pressedAt) + OWN_SOUND_MS

      // Audio has to be switched on inside the tap itself, the sound can follow a moment later.
      warmUp()

      setTimeout(() => {
        if (!playedWithin(quietFor)) play(soundOf(key))
      }, 0)
    }

    const onInput = (event) => {
      if (event.target.matches?.(SLIDERS)) play('tick')
    }

    document.addEventListener('pointerdown', onPress, true)
    document.addEventListener('click', onClick)
    document.addEventListener('input', onInput)

    return () => {
      document.removeEventListener('pointerdown', onPress, true)
      document.removeEventListener('click', onClick)
      document.removeEventListener('input', onInput)
    }
  }, [])

  return null
}
