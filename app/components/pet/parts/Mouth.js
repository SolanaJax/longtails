import { grow, point } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'
import { snoutOf } from '@/app/components/pet/parts/Snout'

const MOUTH_FILL = '#4a1d2e'
const TONGUE = '#ff7d8f'

// A point blended from three points by the weights a, b and c.
const blend = (p0, p1, p2, [a, b, c]) => ({
  x: a * p0.x + b * p1.x + c * p2.x,
  y: a * p0.y + b * p1.y + c * p2.y
})

const quadAt = (p0, p1, p2, t) => {
  const u = 1 - t

  return blend(p0, p1, p2, [u * u, 2 * u * t, t * t])
}

// The control point of the piece of a quadratic curve between t0 and t1.
const quadControl = (p0, p1, p2, t0, t1) => {
  const u0 = 1 - t0
  const u1 = 1 - t1

  return blend(p0, p1, p2, [u0 * u1, u0 * t1 + t0 * u1, t0 * t1])
}

// An open mouth: a straight or arched top edge and a deep round bottom, with a tongue that
// follows the bottom curve exactly.
const OpenMouth = ({ width, depth, arch = 0, colours, stroke }) => {
  const left = { x: -width, y: 0 }
  const right = { x: width, y: 0 }
  const bottom = { x: 0, y: depth * 2 }
  const top = { x: 0, y: -arch * 2 }
  const tongueFrom = quadAt(left, bottom, right, 0.28)
  const tongueTo = quadAt(left, bottom, right, 0.72)
  const tongueControl = quadControl(left, bottom, right, 0.28, 0.72)
  const tongueTop = { x: 0, y: depth * 0.55 }

  const mouth = [
    `M ${ point(left) }`,
    `Q ${ point(bottom) } ${ point(right) }`,
    `Q ${ point(top) } ${ point(left) }`,
    'Z'
  ].join(' ')

  const tongue = [
    `M ${ point(tongueFrom) }`,
    `Q ${ point(tongueControl) } ${ point(tongueTo) }`,
    `Q ${ point(tongueTop) } ${ point(tongueFrom) }`,
    'Z'
  ].join(' ')

  return (
    <g strokeLinejoin='round'>
      <path d={mouth} fill={MOUTH_FILL} />
      <path d={tongue} fill={TONGUE} />
      <path d={mouth} fill='none' stroke={colours.outline} strokeWidth={stroke * 0.9} />
    </g>
  )
}

const line = (colours, stroke) => ({
  fill: 'none',
  stroke: colours.outline,
  strokeWidth: stroke * 1.05,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
})

const Grin = (props) => <OpenMouth {...props} width={13} depth={12} />

const Smile = (props) => <OpenMouth {...props} width={10.5} depth={8.5} />

const Wail = (props) => <OpenMouth {...props} width={10.5} depth={13} arch={4.5} />

const Soft = ({ colours, stroke, cat }) => (
  cat
    ? <path d='M -8 -1 Q -4 4.5 0 0 Q 4 4.5 8 -1' {...line(colours, stroke)} />
    : <path d='M -7 0 Q 0 6 7 0' {...line(colours, stroke)} />
)

const Wobble = ({ colours, stroke }) => (
  <path d='M -9 2 Q -6.75 -1.5 -4.5 2 T 0 2 T 4.5 2 T 9 2' {...line(colours, stroke)} />
)

const Frown = ({ colours, stroke }) => (
  <path d='M -7.5 4.5 Q 0 -3.5 7.5 4.5' {...line(colours, stroke)} />
)

const Oh = ({ colours, stroke }) => (
  <ellipse
    rx={3.4}
    ry={4.2}
    cy={1.5}
    fill={MOUTH_FILL}
    stroke={colours.outline}
    strokeWidth={stroke * 0.8}
  />
)

// Hungry: a little smile with the tongue out at one corner, licking its lips.
const Lick = ({ colours, stroke }) => (
  <g>
    <path
      d='M 2.6 2.4 Q 3 8.6 7.2 8 Q 10.4 7.2 8.8 1.8 Z'
      fill={TONGUE}
      stroke={colours.outline}
      strokeWidth={stroke * 0.9}
      strokeLinejoin='round'
    />
    <path d='M 5.6 3.6 Q 6 5.6 6.6 6.4' fill='none' stroke='#e0566c' strokeWidth={stroke * 0.5} />
    <path d='M -7.5 0 Q 0 6.5 9 0' {...line(colours, stroke)} />
  </g>
)

// Just ate: a wide closed smile with the tongue curled up over the top lip.
const Yum = ({ colours, stroke }) => (
  <g>
    <path
      d='M 4.6 -0.2 Q 5 -6.4 9.4 -5.6 Q 12.4 -4.4 9.6 1.2 Z'
      fill={TONGUE}
      stroke={colours.outline}
      strokeWidth={stroke * 0.9}
      strokeLinejoin='round'
    />
    <path d='M -9 -1 Q 0 8 9.8 -0.6' {...line(colours, stroke)} />
  </g>
)

// The thermometer is drawn by parts/Appetite.js, with the tight mouth around it.
const Nothing = () => null

const MOUTHS = {
  lick: Lick,
  yum: Yum,
  thermometer: Nothing,
  grin: Grin,
  smile: Smile,
  wail: Wail,
  soft: Soft,
  wobble: Wobble,
  frown: Frown,
  oh: Oh
}

// A frog's mouth is drawn wider than the rest of the family's.
const WIDE = 1.45

// `flip` mirrors the mouth, so a hungry pet licks the side nearest its bowl.
export const Mouth = ({ art, kind, flip = false }) => {
  const { anatomy, colours, stroke, genome } = art
  const Shape = MOUTHS[kind] || Soft
  const size = grow(anatomy.scale, 0.6) * anatomy.face
  const width = snoutOf(genome.species)?.wide ? WIDE : 1

  return (
    <Place x={anatomy.body.cx} y={anatomy.mouthY} scale={size} flip={flip}>
      <g transform={width === 1 ? undefined : `scale(${ width } 1)`}>
        <Shape colours={colours} stroke={stroke / size} cat={genome.catMouth} />
      </g>
    </Place>
  )
}
