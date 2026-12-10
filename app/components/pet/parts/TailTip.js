import { starPoints } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// Every tip is drawn pointing up from (0, 0), where the tail ends.

const TEARDROP = 'M 0 0 C -6 -5 -6 -15 0 -21 C 6 -15 6 -5 0 0 Z'

const Tuft = (paint) => (
  <g {...paint}>
    <path d={TEARDROP} transform='rotate(-32)' />
    <path d={TEARDROP} transform='rotate(32)' />
    <path d={TEARDROP} transform='scale(1.15)' />
  </g>
)

const Heart = (paint) => (
  <path
    {...paint}
    d='M 0 1 C -5 -3 -13 -7 -13 -14 C -13 -21 -4 -22 0 -15 C 4 -22 13 -21 13 -14 C 13 -7 5 -3 0 1 Z'
  />
)

const Star = (paint) => <polygon {...paint} points={starPoints(13, 6, 0, -11)} />

const Leaf = (paint) => (
  <g>
    <path {...paint} d='M 0 1 C -10 -6 -9 -19 0 -26 C 9 -19 10 -6 0 1 Z' />
    <path
      d='M 0 -2 L 0 -20'
      stroke={paint.stroke}
      strokeWidth={paint.strokeWidth * 0.6}
      strokeLinecap='round'
    />
  </g>
)

const Pom = (paint) => (
  <g>
    <circle {...paint} cx='0' cy='-8' r='10' />
    <circle cx='-3.5' cy='-11.5' r='3' fill='#ffffff' opacity='0.55' />
  </g>
)

const Diamond = (paint) => <path {...paint} d='M 0 2 L -9 -10 L 0 -23 L 9 -10 Z' />

// A fish's tail: two wide lobes.
const Fin = (paint) => (
  <g>
    <path {...paint} d='M 0 2 C -6 -8 -18 -18 -22 -26 C -12 -24 -4 -20 0 -12 C 4 -20 12 -24 22 -26 C 18 -18 6 -8 0 2 Z' />
    <path
      d='M 0 -4 L -10 -18 M 0 -4 L 10 -18'
      stroke={paint.stroke}
      strokeWidth={paint.strokeWidth * 0.5}
      strokeLinecap='round'
    />
  </g>
)

// The pale end of a fox's brush.
const Brush = (paint) => <path {...paint} d='M -7 2 C -12 -8 -8 -20 0 -26 C 8 -20 12 -8 7 2 Z' />

// A robot's cable ends in a plug.
const Plug = (paint) => (
  <g>
    <rect {...paint} x='-8' y='-14' width='16' height='15' rx='3' />
    <path
      d='M -3.5 -14 L -3.5 -21 M 3.5 -14 L 3.5 -21'
      stroke={paint.stroke}
      strokeWidth={paint.strokeWidth * 1.1}
      strokeLinecap='round'
    />
  </g>
)

const TIPS = {
  tuft: Tuft,
  heart: Heart,
  star: Star,
  leaf: Leaf,
  pom: Pom,
  diamond: Diamond,
  fin: Fin,
  brush: Brush,
  plug: Plug
}

export const TailTip = ({ kind, x, y, angle, size, fill, stroke, strokeWidth }) => {
  const Shape = TIPS[kind] || Tuft

  const paint = {
    fill,
    stroke,
    strokeWidth: strokeWidth / size,
    strokeLinejoin: 'round'
  }

  return (
    <Place x={x} y={y} angle={angle} scale={size}>
      <Shape {...paint} />
    </Place>
  )
}
