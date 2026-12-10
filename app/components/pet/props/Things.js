import { INK } from '@/app/components/pet/lib/colour'
import { round } from '@/app/components/pet/lib/geometry'
import { handOf } from '@/app/components/pet/parts/Arms'
import { Place } from '@/app/components/pet/parts/Pivot'

// Props that stand next to the pet or that it holds.

// Packing: a packed suitcase on the floor, with a sock that did not quite fit.
export const Suitcase = ({ art }) => (
  <Place x={176} y={art.anatomy.floor}>
    <g className='lt-suitcase' strokeLinejoin='round'>
      <path
        d='M -7 -33 v -5 q 0 -3 3 -3 h 8 q 3 0 3 3 v 5'
        fill='none'
        stroke={INK}
        strokeWidth='3'
      />
      <path d='M 19 -14 q 7 -1 6 6 q -1 4 -5 2' fill='#ffffff' stroke={INK} strokeWidth='1.8' />
      <path d='M 21 -12 q 3 0 3 3' fill='none' stroke='#e5484d' strokeWidth='1.6' />
      <rect
        x='-21'
        y='-33'
        width='42'
        height='32'
        rx='5'
        fill='#c98446'
        stroke={INK}
        strokeWidth='2.6'
      />
      <rect x='-13' y='-33' width='5' height='32' fill='#7a4a22' />
      <rect x='8' y='-33' width='5' height='32' fill='#7a4a22' />
      <rect
        x='-21'
        y='-33'
        width='42'
        height='32'
        rx='5'
        fill='none'
        stroke={INK}
        strokeWidth='2.6'
      />
      <circle cx='0' cy='-17' r='5.5' fill={art.colours.accent} stroke={INK} strokeWidth='1.6' />
      <path
        d='M -2.5 -17 h 5 M 0 -19.5 v 5'
        stroke='#ffffff'
        strokeWidth='1.6'
        strokeLinecap='round'
      />
    </g>
  </Place>
)

const PAPER_LINES = [-1, 3.5, 8]

// News: holding today's paper, with a little chart on the front page.
export const Newspaper = ({ art, egg = false }) => {
  const { anatomy, colours } = art
  const hand = egg
    ? { x: anatomy.body.cx - anatomy.body.rx - 4, y: anatomy.floor - 14 }
    : handOf(anatomy, 'left', 62)

  return (
    <Place x={hand.x - 4} y={hand.y - 8} angle={-12}>
      <g className='lt-paper' strokeLinejoin='round'>
        <rect
          x='-18'
          y='-14'
          width='36'
          height='28'
          rx='2'
          fill='#f7f2e4'
          stroke={INK}
          strokeWidth='2.4'
        />
        <rect x='-13' y='-10' width='26' height='5' rx='1' fill={INK} />
        {PAPER_LINES.map((y) => (
          <path
            key={y}
            d={`M -13 ${ y } h 13`}
            stroke='#9a958a'
            strokeWidth='2'
            strokeLinecap='round'
          />
        ))}
        <path
          d='M 4 9 L 8 3 L 10 6 L 14 -1'
          fill='none'
          stroke={colours.accentDark}
          strokeWidth='2.2'
          strokeLinecap='round'
        />
        <path d='M 0 -14 v 28' stroke='#d8d1bd' strokeWidth='1' />
      </g>
    </Place>
  )
}

// Stuck: sitting on a weight that is far too heavy to move.
export const Weight = ({ art }) => {
  const { anatomy } = art
  const top = Math.max(54, anatomy.body.rx * 1.35)
  const bottom = top + 16
  const height = anatomy.floor - anatomy.ground

  const shape = [
    `M ${ round(-top / 2) } ${ -height }`,
    `L ${ round(top / 2) } ${ -height }`,
    `L ${ round(bottom / 2) } 0`,
    `L ${ round(-bottom / 2) } 0`,
    'Z'
  ].join(' ')

  return (
    <Place x={anatomy.body.cx} y={anatomy.floor}>
      <path d={shape} fill='#434856' stroke={INK} strokeWidth='2.8' strokeLinejoin='round' />
      <path
        d={`M ${ round(-top / 2 + 5) } ${ -height + 5 } L ${ round(top / 2 - 5) } ${ -height + 5 }`}
        stroke='#7a8091'
        strokeWidth='2.4'
        strokeLinecap='round'
      />
      <text
        x='0'
        y={round(-height / 2 + 6)}
        textAnchor='middle'
        fontSize='11'
        fontWeight='900'
        fontFamily='ui-rounded, system-ui, sans-serif'
        fill='#e3e6ee'
        letterSpacing='1'
      >
        HEAVY
      </text>
      <path
        d={`M ${ round(-bottom / 2 - 4) } -3 l -6 -4 M ${ round(bottom / 2 + 4) } -3 l 6 -4`}
        stroke={INK}
        strokeWidth='2.2'
        strokeLinecap='round'
      />
    </Place>
  )
}

// Leash: someone else still holds the other end. It runs off the right edge.
export const Leash = ({ art }) => {
  const { anatomy, stroke } = art
  const ring = { x: anatomy.body.cx + anatomy.collarHalf - 7, y: anatomy.collarY }
  const end = { x: 206, y: ring.y - 48 }

  const d = [
    `M ${ round(ring.x) } ${ round(ring.y) }`,
    `Q ${ round(ring.x + 28) } ${ round(ring.y + 22) } ${ end.x } ${ round(end.y) }`
  ].join(' ')

  return (
    <g className='lt-leash' fill='none' strokeLinecap='round'>
      <path d={d} stroke={INK} strokeWidth={4 + stroke} />
      <path d={d} stroke='#e0473e' strokeWidth='4' />
      <circle cx={ring.x} cy={ring.y} r='4' stroke={INK} strokeWidth='4.4' />
      <circle cx={ring.x} cy={ring.y} r='4' stroke='#c9ced8' strokeWidth='2.2' />
    </g>
  )
}
