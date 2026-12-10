import { PixelArt } from '@/app/components/world/PixelArt'

// The three guess calls drawn so they read at a glance: an arrow up, a flat line, an arrow
// down. Up and down take the price colours, flat the soft ink.

const UP = [
  '.....k.....',
  '....kck....',
  '...kccck...',
  '..kccccck..',
  '.kccccccck.',
  'kkkkccckkkk',
  '...kccck...',
  '...kccck...',
  '...kccck...',
  '...kkkkk...'
]

const DOWN = [...UP].reverse()

const FLAT = [
  '...........',
  '...........',
  '...........',
  '...........',
  'kkkkkkkkkkk',
  'kccccccccck',
  'kkkkkkkkkkk',
  '...........',
  '...........',
  '...........'
]

const ARROWS = {
  up: { rows: UP, tone: 'var(--good)' },
  flat: { rows: FLAT, tone: 'var(--ink-soft)' },
  down: { rows: DOWN, tone: 'var(--bad)' }
}

/**
 * @param {{ choice: 'up'|'flat'|'down', px?: number }} props
 */
export const GuessArrow = ({ choice, px = 3 }) => {
  const arrow = ARROWS[choice]
  if (!arrow) return null

  return <PixelArt rows={arrow.rows} legend={{ k: 'var(--edge)', c: arrow.tone }} px={px} />
}
