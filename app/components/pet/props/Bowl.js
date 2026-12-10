import { INK } from '@/app/components/pet/lib/colour'
import { round } from '@/app/components/pet/lib/geometry'
import { bowlOf } from '@/app/components/pet/pixel/props'
import { Sprite } from '@/app/components/pet/pixel/Sprite'

// The food bowl is the wallet's USDC: a blue bowl with a coin on the front, filled with little
// coin kibble. Drawn with the bottom centre at (0, 0), about 42 units wide.

const BLUE = '#2775ca'
const BLUE_DARK = '#1a4f8f'
const BLUE_LIGHT = '#6aa8ea'
const INSIDE = '#163e70'
const KIBBLE = '#eef5ff'
const KIBBLE_EDGE = '#3d6fae'

const NAMED_LEVELS = {
  empty: 0,
  some: 0.45,
  full: 1
}

// The kibble, in the order it fills the bowl: first the bottom of the bowl, then a heap.
const KIBBLE_SPOTS = [
  [-8, -13.4, -10],
  [3, -13.8, 14],
  [11, -13.2, -4],
  [-2, -14.6, 30],
  [-13, -13.4, 8],
  [7, -16, -22],
  [-6, -16.4, 12],
  [1, -18.2, -8],
  [12, -15.6, 20],
  [-11, -15.8, -26],
  [-3, -20, 16],
  [5, -20.4, -12]
]

/**
 * How full a bowl is, from 0 to 1.
 * @param {'empty'|'some'|'full'|number} level
 */
export const bowlLevelOf = (level) => {
  if (typeof level === 'number') return Math.min(1, Math.max(0, level))

  return NAMED_LEVELS[level] ?? 0
}

const kibbleCountOf = (level) => Math.round(bowlLevelOf(level) * KIBBLE_SPOTS.length)

const Kibble = ({ x, y, angle }) => (
  <g transform={`translate(${ x } ${ y }) rotate(${ angle })`}>
    <ellipse rx='3.4' ry='2.3' fill={KIBBLE} stroke={KIBBLE_EDGE} strokeWidth='1.1' />
    <ellipse rx='1.4' ry='0.8' fill={BLUE_LIGHT} />
  </g>
)

const BOWL_BODY = 'M -20 -13 Q -18 0 -11 0 L 11 0 Q 18 0 20 -13 Z'

/**
 * The bowl inside a pet's SVG. `level` is 'empty', 'some', 'full' or a number from 0 to 1.
 * @param {Object} props
 * @param {'empty'|'some'|'full'|number} [props.level]
 * @param {number} [props.stroke] Outline width
 */
export const BowlShape = ({ level = 'empty', stroke = 2.4 }) => {
  const count = kibbleCountOf(level)

  return (
    <g strokeLinejoin='round'>
      <ellipse cx='0' cy='0.5' rx='19' ry='3' fill='#000000' opacity='0.12' />
      <path d={BOWL_BODY} fill={BLUE} stroke={INK} strokeWidth={stroke} />
      <path d='M -17.6 -6 Q 0 -3 17.6 -6' fill='none' stroke={BLUE_DARK} strokeWidth='2.4' />
      <ellipse
        cx='0'
        cy='-13'
        rx='20.5'
        ry='4.6'
        fill={BLUE_LIGHT}
        stroke={INK}
        strokeWidth={stroke}
      />
      <ellipse cx='0' cy='-13.2' rx='16.4' ry='3.1' fill={INSIDE} />
      {KIBBLE_SPOTS.slice(0, count).map(([x, y, angle]) => (
        <Kibble key={`${ x }${ y }`} x={x} y={y} angle={angle} />
      ))}
      <circle cx='0' cy='-5.6' r='4.2' fill='#ffffff' stroke={BLUE_DARK} strokeWidth='1.2' />
      <path
        d='M 1.6 -7.4 Q 0 -8.4 -1.4 -7.4 Q -2 -6.2 0 -5.6 Q 2 -5 1.4 -3.8 Q 0 -2.8 -1.6 -3.8'
        fill='none'
        stroke={BLUE}
        strokeWidth='1.2'
        strokeLinecap='round'
      />
      <path d='M 0 -9 V -2.2' stroke={BLUE} strokeWidth='0.9' strokeLinecap='round' />
      <path
        d='M -15 -10 Q -14 -4 -10 -2'
        fill='none'
        stroke='#ffffff'
        strokeWidth='1.6'
        opacity='0.45'
        strokeLinecap='round'
      />
    </g>
  )
}

// The pixel bowl shows four levels: empty, a few bits, some kibble, heaped.
const PIXEL_LEVELS = [
  { below: 0.1, level: 'empty' },
  { below: 0.4, level: 'low' },
  { below: 0.8, level: 'some' },
  { below: Infinity, level: 'full' }
]

const pixelLevelOf = (level) => {
  const amount = bowlLevelOf(level)

  return PIXEL_LEVELS.find((row) => amount < row.below).level
}

/**
 * The food bowl on its own, for the feed screen. Its level can come straight from the USDC
 * balance (a number from 0 to 1) or from a word.
 * @param {Object} props
 * @param {'empty'|'some'|'full'|number} [props.level] Default 'some'
 * @param {number} [props.size] Pixels wide. Default 64
 * @param {string} [props.className]
 */
export const Bowl = ({ level = 'some', size = 64, className }) => {
  const filled = round(bowlLevelOf(level) * 100)

  return (
    <Sprite
      cells={bowlOf({ level: pixelLevelOf(level) })}
      width={size}
      height={round(size * 30 / 48)}
      label={`Food bowl, ${ filled }% full`}
      className={className}
    />
  )
}
