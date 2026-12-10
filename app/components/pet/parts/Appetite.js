import { grow, round } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// The bits of a face and body that show how hungry a pet is: drool and a rumbling tummy when it
// is hungry, a thermometer, an ice pack and a green forehead when it is too sick to eat, and a
// shiny round belly when it is full.

const DROOL = '#e3f5ff'
const DROOL_EDGE = '#6fa9d2'
const THERMOMETER_RED = '#e5484d'
const ICE = '#a9dcff'
const ICE_EDGE = '#2f74b5'
const QUEASY = '#79b84f'

// The mouth's own units: a mouth is about 20 wide around (0, 0).
const mouthSizeOf = (anatomy) => grow(anatomy.scale, 0.6) * anatomy.face

const AtMouth = ({ anatomy, flip = false, children }) => (
  <Place x={anatomy.body.cx} y={anatomy.mouthY} scale={mouthSizeOf(anatomy)} flip={flip}>
    {children}
  </Place>
)

const DROOL_STRING = 'M 6.5 1.5 Q 7.4 3.6 7 5.6'
const DROOL_DROP = 'M 7 4.4 C 9.8 7.4 9.8 10.8 7 10.8 C 4.2 10.8 4.2 7.4 7 4.4 Z'

// Hungry: a drip of drool from the corner of the mouth nearest the bowl.
export const Drool = ({ art, side }) => {
  const width = art.stroke / mouthSizeOf(art.anatomy)

  return (
    <AtMouth anatomy={art.anatomy} flip={side === 'left'}>
      <g className='lt-drool'>
        <path
          d={DROOL_STRING}
          fill='none'
          stroke={DROOL_EDGE}
          strokeWidth={width * 1.9}
          strokeLinecap='round'
        />
        <path
          d={DROOL_STRING}
          fill='none'
          stroke={DROOL}
          strokeWidth={width * 0.9}
          strokeLinecap='round'
        />
        <path d={DROOL_DROP} fill={DROOL} stroke={DROOL_EDGE} strokeWidth={width * 0.7} />
        <circle cx='6' cy='8.4' r='0.9' fill='#ffffff' />
      </g>
    </AtMouth>
  )
}

const RUMBLE_LINES = [
  { dy: -4, size: 0.6 },
  { dy: 0, size: 0.85 },
  { dy: 4, size: 0.6 }
]

const rumbleArc = (size) => [
  `M 0 ${ round(-4 * size) }`,
  `Q ${ round(3.4 * size) } 0 0 ${ round(4 * size) }`
].join(' ')

// Hungry: little rumble marks low on the tummy, on both sides of the middle.
export const Rumble = ({ art }) => {
  const { anatomy, colours, stroke } = art
  const { body, scale } = anatomy
  const y = body.cy + body.ry * 0.62
  const gap = body.rx * 0.36

  return (
    <g
      className='lt-rumble'
      fill='none'
      stroke={colours.outline}
      strokeWidth={stroke * 0.8}
      strokeLinecap='round'
      opacity='0.7'
    >
      {[-1, 1].map((out) => (
        <Place key={out} x={body.cx + out * gap} y={y} scale={scale} flip={out < 0}>
          {RUMBLE_LINES.map((line) => (
            <path
              key={line.dy}
              d={rumbleArc(line.size)}
              transform={`translate(${ round(Math.abs(line.dy) * -0.25) } ${ line.dy })`}
            />
          ))}
        </Place>
      ))}
    </g>
  )
}

// Too sick to eat: a thermometer sticking out of a tight little mouth, tipped away from the bowl.
export const Thermometer = ({ art, side, beak = false }) => {
  const width = art.stroke / mouthSizeOf(art.anatomy)
  const start = beak ? { x: 4, y: 1 } : { x: 0, y: 1 }

  return (
    <AtMouth anatomy={art.anatomy} flip={side === 'right'}>
      {!beak && <ellipse cx='0' cy='1.5' rx='3.2' ry='2.6' fill='#4a1d2e' />}
      <g transform={`translate(${ start.x } ${ start.y }) rotate(-24)`} strokeLinejoin='round'>
        <rect
          x='-2'
          y='-2.6'
          width='24'
          height='5.2'
          rx='2.6'
          fill='#ffffff'
          stroke={art.colours.outline}
          strokeWidth={width * 0.8}
        />
        <rect x='0' y='-0.9' width='13' height='1.8' rx='0.9' fill={THERMOMETER_RED} />
        <circle cx='0.6' cy='0' r='2.4' fill={THERMOMETER_RED} />
        <path
          d='M 8 -2.6 v 1.6 M 12 -2.6 v 1.6 M 16 -2.6 v 1.6'
          stroke='#9aa3b5'
          strokeWidth={width * 0.5}
        />
      </g>
      {!beak && (
        <path
          d='M -3.4 0.6 Q 0 -1.2 3.4 0.6'
          fill='none'
          stroke={art.colours.outline}
          strokeWidth={width}
          strokeLinecap='round'
        />
      )}
    </AtMouth>
  )
}

const ICE_CUBES = [[-6, -1.5, 14], [1, -2.5, -10], [7, -0.5, 24]]

// Too sick to eat: an ice pack on the head, where a plaster would go. It replaces the plaster.
// Eyes on top of the head (a frog's) leave room only in the middle, between them.
const icePackSpotOf = ({ anatomy, genome }) => {
  const { body } = anatomy
  const middle = (genome.look?.eyes?.lift ?? 0) > 0.3

  return middle
    ? { x: body.cx, y: body.cy - body.ry * 0.9, angle: -6 }
    : { x: body.cx + body.rx * 0.36, y: body.cy - body.ry * 0.8, angle: 24 }
}

export const IcePack = ({ art }) => {
  const spot = icePackSpotOf(art)

  return (
    <Place x={spot.x} y={spot.y} angle={spot.angle} scale={art.anatomy.scale}>
      <g strokeLinejoin='round'>
        <path
          d='M -14 -3 Q -15 -9 -8 -9 L 8 -9 Q 15 -9 14 -3 L 13 4 Q 12 8 6 8 L -6 8 Q -12 8 -13 4 Z'
          fill={ICE}
          stroke={ICE_EDGE}
          strokeWidth='1.9'
        />
        {ICE_CUBES.map(([x, y, angle]) => (
          <rect
            key={x}
            x={x - 2.6}
            y={y - 2.6}
            width='5.2'
            height='5.2'
            rx='1'
            fill='#e9f7ff'
            stroke='#7cc0ee'
            strokeWidth='0.9'
            transform={`rotate(${ angle } ${ x } ${ y })`}
          />
        ))}
        <path
          d='M -2 -9 Q -6 -15 -9 -13 M 2 -9 Q 6 -15 9 -13'
          fill='none'
          stroke={ICE_EDGE}
          strokeWidth='1.9'
          strokeLinecap='round'
        />
        <circle cx='0' cy='-9.5' r='2.2' fill={ICE} stroke={ICE_EDGE} strokeWidth='1.6' />
        <path
          d='M -10 -5 Q -10 2 -7 5'
          fill='none'
          stroke='#ffffff'
          strokeWidth='1.6'
          strokeLinecap='round'
          opacity='0.8'
        />
      </g>
    </Place>
  )
}

/**
 * The gradient behind the green forehead. Put it in <defs> once per SVG.
 * @param {{ id: string }} props
 */
export const QueasyFade = ({ id }) => (
  <linearGradient id={id} x1='0' y1='0' x2='0' y2='1'>
    <stop offset='0' stopColor={QUEASY} stopOpacity='0.7' />
    <stop offset='0.55' stopColor={QUEASY} stopOpacity='0.35' />
    <stop offset='1' stopColor={QUEASY} stopOpacity='0' />
  </linearGradient>
)

// Too sick to eat: the top of the head goes green, fading out by the eyes. Clip it to the body.
export const Queasy = ({ art, fadeId }) => {
  const { body, eyeY, eyeR } = art.anatomy
  const top = body.cy - body.ry
  const bottom = eyeY + eyeR * 0.8

  return (
    <rect
      x={round(body.cx - body.rx)}
      y={round(top)}
      width={round(body.rx * 2)}
      height={round(bottom - top)}
      fill={`url(#${ fadeId })`}
    />
  )
}

// Full: a curved shine low on the round belly, following its edge, so it looks stretched tight.
const SHINE_ARC = { from: 160, to: 122, inset: 0.8 }

export const FullShine = ({ art }) => {
  const { body } = art.anatomy
  const { from, to, inset } = SHINE_ARC

  const at = (degrees) => {
    const angle = degrees * Math.PI / 180

    return {
      x: round(body.cx + body.rx * inset * Math.cos(angle)),
      y: round(body.cy + body.ry * inset * Math.sin(angle))
    }
  }

  const start = at(from)
  const end = at(to)
  const bend = at((from + to) / 2)

  // The control point that makes the curve pass through `bend` halfway.
  const control = {
    x: round(2 * bend.x - (start.x + end.x) / 2),
    y: round(2 * bend.y - (start.y + end.y) / 2)
  }

  return (
    <path
      d={`M ${ start.x } ${ start.y } Q ${ control.x } ${ control.y } ${ end.x } ${ end.y }`}
      fill='none'
      stroke='#ffffff'
      strokeWidth={art.stroke * 1.3}
      strokeLinecap='round'
      opacity='0.5'
    />
  )
}
