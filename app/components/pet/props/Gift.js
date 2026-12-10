import { INK, mixHex } from '@/app/components/pet/lib/colour'
import { Place } from '@/app/components/pet/parts/Pivot'

// A small wrapped present on the floor: the pet pumped and brought something back. The box takes
// the pet's accent colour and the ribbon is gold, so it always reads as a gift.

const RIBBON = '#ffc93c'
const RIBBON_DARK = '#c98d12'

const TWINKLES = [
  { x: -17, y: -30, size: 1 },
  { x: 16, y: -25, size: 0.7 }
]

const BOW = [
  'M 0 -24 C -4 -33 -14 -31 -10 -26 Q -6 -23 0 -24 Z',
  'M 0 -24 C 4 -33 14 -31 10 -26 Q 6 -23 0 -24 Z'
].join(' ')

const STAR = 'M 0 -5 Q 0.8 -0.8 5 0 Q 0.8 0.8 0 5 Q -0.8 0.8 -5 0 Q -0.8 -0.8 0 -5 Z'

/**
 * Drawn with its bottom centre at (0, 0), about 30 units wide.
 * @param {Object} props
 * @param {string} props.colour The box colour
 * @param {number} [props.stroke]
 */
export const GiftShape = ({ colour, stroke = 2.4 }) => {
  const lid = mixHex(colour, '#ffffff', 0.18)

  return (
    <g strokeLinejoin='round'>
      <ellipse cx='0' cy='0.5' rx='15' ry='2.6' fill='#000000' opacity='0.12' />
      <rect
        x='-12'
        y='-19'
        width='24'
        height='19'
        rx='2'
        fill={colour}
        stroke={INK}
        strokeWidth={stroke}
      />
      <rect x='-3' y='-19' width='6' height='19' fill={RIBBON} />
      <rect
        x='-14'
        y='-24'
        width='28'
        height='7'
        rx='2'
        fill={lid}
        stroke={INK}
        strokeWidth={stroke}
      />
      <rect x='-3' y='-24' width='6' height='7' fill={RIBBON} />
      <path
        d={BOW}
        fill={RIBBON}
        stroke={RIBBON_DARK}
        strokeWidth={stroke * 0.7}
      />
      <circle
        cx='0'
        cy='-24'
        r='2.6'
        fill={RIBBON}
        stroke={RIBBON_DARK}
        strokeWidth={stroke * 0.6}
      />
      <path
        d='M -9 -15 v 10'
        stroke='#ffffff'
        strokeWidth='1.6'
        opacity='0.4'
        strokeLinecap='round'
      />
      {TWINKLES.map((twinkle, index) => (
        <Place key={twinkle.x} x={twinkle.x} y={twinkle.y} scale={twinkle.size}>
          <path className={`lt-gift-twinkle lt-gift-twinkle-${ index }`} d={STAR} fill={RIBBON} />
        </Place>
      ))}
    </g>
  )
}
