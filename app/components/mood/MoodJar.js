'use client'

import { WeatherFrog, moodOf } from '@/app/components/mood/WeatherFrog'
import { MOOD_WORDS } from '@/app/lib/mood/words'

// The weather frog standing in the habitat's sky, top left, opposite the sun: the whole market's
// mood, apart from the pets' own weather. A tap opens the market mood sheet.

const JAR_SIZE = 64

// Grid pixels of sky from the top to the jar's lid, and under its foot.
const TOP = 2
const FOOT = 2

/**
 * How many grid pixels of sky the jar needs, so it never stands on the first row of pets.
 * @param {number} px One grid pixel of the scene
 */
export const jarRowsOf = (px) => TOP + FOOT + Math.ceil(JAR_SIZE / px)

const CHIP_CLASS = [
  'absolute -bottom-1 -right-3 rounded-full border-2 px-1.5 py-0.5 text-xs font-black',
  'leading-none tabular-nums'
].join(' ')

/**
 * @param {{ value: number, px: number, onOpen: () => void }} props value: the index, 0 to 100
 */
export const MoodJar = ({ value, px, onOpen }) => {
  const label = MOOD_WORDS[moodOf(value)]?.label.toLowerCase() ?? 'not known'

  return (
    <button
      type='button'
      aria-label={`Market mood: ${ label }, ${ value } of 100`}
      className='mood-gauge absolute z-10 block leading-[0] transition-transform active:translate-y-[2px]'
      style={{ left: px * 3, top: px * TOP }}
      onClick={onOpen}
    >
      <WeatherFrog value={value} size={JAR_SIZE} />
      <span
        aria-hidden='true'
        className={CHIP_CLASS}
        style={{ background: 'var(--paper)', borderColor: 'var(--edge)', color: 'var(--ink)' }}
      >
        {value}
      </span>
    </button>
  )
}
