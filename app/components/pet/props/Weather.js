import { INK } from '@/app/components/pet/lib/colour'
import { round, starPoints } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// Things that float around the pet's head: mood signs, sleep, hearts.

const GOLD = '#ffd23f'
const GOLD_EDGE = '#7a5200'

const headOf = (anatomy) => ({
  x: anatomy.body.cx,
  top: anatomy.headTop,
  rx: anatomy.body.rx
})

const Sparkle = ({ x, y, size, index }) => (
  <Place x={x} y={y} scale={size}>
    <g className={`lt-sparkle lt-sparkle-${ index }`}>
      <polygon
        points={starPoints(9, 2.6, 0, 0, 4)}
        fill={GOLD}
        stroke={GOLD_EDGE}
        strokeWidth={1.6 / size}
        strokeLinejoin='round'
      />
    </g>
  </Place>
)

const Note = ({ x, y, colour, index }) => (
  <Place x={x} y={y}>
    <g className={`lt-note lt-note-${ index }`}>
      <path
        d='M 2 4 L 2 -14 Q 7 -12 10 -7'
        fill='none'
        stroke={INK}
        strokeWidth='2.6'
        strokeLinecap='round'
      />
      <ellipse
        cx='-1.5'
        cy='4.5'
        rx='4.6'
        ry='3.6'
        transform='rotate(-22 -1.5 4.5)'
        fill={colour}
        stroke={INK}
        strokeWidth='2'
      />
    </g>
  </Place>
)

const CONFETTI = [
  { dx: -0.95, dy: -6, angle: 20, colour: 0 },
  { dx: 0.05, dy: -26, angle: -30, colour: 1 },
  { dx: 0.62, dy: -20, angle: 45, colour: 2 },
  { dx: -0.4, dy: -30, angle: 70, colour: 1 },
  { dx: 1.05, dy: 4, angle: -15, colour: 0 }
]

// Ecstatic: sparkles, confetti and a music note, because it is dancing.
export const Party = ({ art }) => {
  const head = headOf(art.anatomy)
  const palette = [art.colours.accent, art.colours.collar, GOLD]

  return (
    <g>
      {CONFETTI.map((bit, index) => (
        <Place key={index} x={head.x + bit.dx * head.rx} y={head.top + bit.dy} angle={bit.angle}>
          <rect
            className={`lt-confetti lt-confetti-${ index }`}
            x='-2.5'
            y='-4.5'
            width='5'
            height='9'
            rx='1.5'
            fill={palette[bit.colour]}
            stroke={INK}
            strokeWidth='1.2'
          />
        </Place>
      ))}
      <Sparkle x={head.x - head.rx * 0.62} y={head.top - 14} size={1.15} index={0} />
      <Sparkle x={head.x + head.rx * 0.78} y={head.top - 8} size={0.95} index={1} />
      <Sparkle x={head.x + head.rx + 14} y={head.top + 34} size={0.75} index={2} />
      <Note x={head.x + head.rx + 10} y={head.top + 6} colour={art.colours.accent} index={0} />
    </g>
  )
}

const CLOUD_PUFFS = [
  { x: -18, y: 2, r: 11 },
  { x: -4, y: -6, r: 14 },
  { x: 13, y: -2, r: 12 },
  { x: 24, y: 4, r: 8 }
]

const RAIN = [-14, -1, 12]

// Devastated: its own little rain cloud.
export const Storm = ({ art }) => {
  const head = headOf(art.anatomy)
  const y = Math.max(28, head.top - 24)

  return (
    <Place x={head.x - 2} y={y}>
      <g className='lt-cloud'>
        <g stroke={INK} strokeWidth='5.5'>
          {CLOUD_PUFFS.map((puff) => <circle key={puff.x} cx={puff.x} cy={puff.y} r={puff.r} />)}
          <rect x='-26' y='0' width='52' height='12' rx='6' />
        </g>
        <g fill='#a9b2c6'>
          {CLOUD_PUFFS.map((puff) => <circle key={puff.x} cx={puff.x} cy={puff.y} r={puff.r} />)}
          <rect x='-26' y='0' width='52' height='12' rx='6' />
        </g>
        <ellipse cx='-6' cy='-10' rx='7' ry='3.5' fill='#ffffff' opacity='0.45' />
      </g>
      {RAIN.map((x, index) => (
        <path
          key={x}
          className={`lt-rain lt-rain-${ index }`}
          d={`M ${ x } 18 l -2 7`}
          stroke='#4f8fd6'
          strokeWidth='3'
          strokeLinecap='round'
        />
      ))}
    </Place>
  )
}

// Worried: a tangled thought above its head.
export const Scribble = ({ art }) => {
  const head = headOf(art.anatomy)

  return (
    <Place x={head.x + head.rx * 0.72} y={head.top - 6}>
      <path
        className='lt-scribble'
        d='M -9 2 C -6 -8 4 -9 5 -3 C 6 3 -4 4 -3 -2 C -2 -9 9 -10 11 -2 C 12 4 4 6 6 -1'
        fill='none'
        stroke='#4b5162'
        strokeWidth='2.6'
        strokeLinecap='round'
      />
    </Place>
  )
}

const zPath = (size) => [
  `M ${ -size } ${ -size }`,
  `L ${ size } ${ -size }`,
  `L ${ -size } ${ size }`,
  `L ${ size } ${ size }`
].join(' ')

const Z_SIZES = [4, 5.5, 7]

// Asleep: three Zs drifting up to the right.
export const Zzz = ({ art }) => {
  const head = headOf(art.anatomy)
  const x = head.x + head.rx * 0.6
  const y = head.top - 4

  return (
    <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
      {Z_SIZES.map((size, index) => (
        <Place key={size} x={x + 6 + index * 13} y={y - index * 14}>
          <g className={`lt-z lt-z-${ index }`}>
            <path d={zPath(size)} stroke={INK} strokeWidth='6' />
            <path d={zPath(size)} stroke='#d9e6ff' strokeWidth='3' />
          </g>
        </Place>
      ))}
    </g>
  )
}

const HEART = 'M 0 5 C -3 2 -8 -1 -8 -5 C -8 -9 -2 -10 0 -6 C 2 -10 8 -9 8 -5 C 8 -1 3 2 0 5 Z'

const HEARTS = [
  { dx: -16, dy: -4, size: 0.9 },
  { dx: 2, dy: -16, size: 1.15 },
  { dx: 18, dy: -6, size: 0.8 }
]

// The happy reaction when the owner pets it.
export const Hearts = ({ art, count = 3 }) => {
  const head = headOf(art.anatomy)

  return (
    <g>
      {HEARTS.slice(0, count).map((heart, index) => (
        <Place key={heart.dx} x={head.x + heart.dx} y={head.top + heart.dy} scale={heart.size}>
          <path
            className={`lt-heart lt-heart-${ index }`}
            d={HEART}
            fill='#ff5c8a'
            stroke='#8c1d40'
            strokeWidth={1.8 / heart.size}
            strokeLinejoin='round'
          />
        </Place>
      ))}
    </g>
  )
}

export const Halo = ({ art }) => {
  const head = headOf(art.anatomy)
  const rx = Math.max(14, head.rx * 0.42)

  return (
    <g className='lt-halo'>
      <ellipse
        cx={head.x}
        cy={head.top - 12}
        rx={rx}
        ry={rx * 0.3}
        fill='none'
        stroke='#8a6a12'
        strokeWidth='6'
      />
      <ellipse
        cx={head.x}
        cy={head.top - 12}
        rx={rx}
        ry={rx * 0.3}
        fill='none'
        stroke='#ffd85e'
        strokeWidth='3.4'
      />
    </g>
  )
}

const HUFF = [
  { x: 0, y: 0, r: 6.5 },
  { x: -8, y: -4, r: 5 },
  { x: -14, y: -11, r: 3.5 }
]

const VEIN = 'M -6 -2 Q -2 -2 -2 -6 M 2 -6 Q 2 -2 6 -2 M 6 2 Q 2 2 2 6 M -2 6 Q -2 2 -6 2'

// Sulking: a cross little vein mark and a huff of steam, on the side away from the tail.
export const Hmph = ({ art }) => {
  const head = headOf(art.anatomy)

  return (
    <g className='lt-hmph'>
      <Place x={head.x - head.rx * 0.32} y={head.top + 12} scale={1.3}>
        <path d={VEIN} fill='none' stroke='#e5484d' strokeWidth='2.4' strokeLinecap='round' />
      </Place>
      <Place x={head.x - head.rx * 0.8} y={head.top + 2}>
        <g className='lt-puff'>
          <g stroke={INK} strokeWidth='5'>
            {HUFF.map((puff) => <circle key={puff.x} cx={puff.x} cy={puff.y} r={puff.r} />)}
          </g>
          <g fill='#ffffff'>
            {HUFF.map((puff) => <circle key={puff.x} cx={puff.x} cy={puff.y} r={puff.r} />)}
          </g>
        </g>
      </Place>
    </g>
  )
}

export const Shadow = ({ art, faint = false }) => {
  const { body, floor } = art.anatomy

  return (
    <ellipse
      className='lt-shadow'
      cx={body.cx}
      cy={floor + 1}
      rx={round(body.rx * (faint ? 0.6 : 0.95))}
      ry={5}
      fill='#000000'
      opacity={faint ? 0.07 : 0.13}
    />
  )
}
