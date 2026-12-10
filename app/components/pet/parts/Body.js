import { mixHex } from '@/app/components/pet/lib/colour'
import { round } from '@/app/components/pet/lib/geometry'

// The round body. Fill first, then everything that must stay inside the body (markings, belly,
// collar) is clipped to it, then the outline goes on top so all edges stay clean.

export const BodyFill = ({ path, colour }) => <path d={path} fill={colour} />

export const BodyOutline = ({ path, colour, width }) => (
  <path d={path} fill='none' stroke={colour} strokeWidth={width} strokeLinejoin='round' />
)

export const BodyClip = ({ id, path }) => (
  <clipPath id={id}>
    <path d={path} />
  </clipPath>
)

const Spots = ({ body, scale, colour }) => (
  <g fill={colour}>
    <circle cx={body.cx + body.rx * 0.58} cy={body.cy - body.ry * 0.58} r={7.5 * scale} />
    <circle cx={body.cx + body.rx * 0.84} cy={body.cy - body.ry * 0.18} r={5 * scale} />
    <circle cx={body.cx - body.rx * 0.74} cy={body.cy - body.ry * 0.46} r={6 * scale} />
    <circle cx={body.cx - body.rx * 0.9} cy={body.cy - body.ry * 0.08} r={3.5 * scale} />
  </g>
)

const STRIPE_OFFSETS = [-13, 0, 13]

// The middle stripe runs a little further down than the two beside it.
const stripePath = (body, scale, offset) => {
  const top = body.cy - body.ry
  const length = offset === 0 ? 17 : 12

  return [
    `M ${ body.cx + offset * scale } ${ top - 4 }`,
    `L ${ body.cx + offset * scale * 0.85 } ${ top + length * scale }`
  ].join(' ')
}

const Stripes = ({ body, scale, colour }) => (
  <g stroke={colour} strokeWidth={5.5 * scale} strokeLinecap='round' fill='none'>
    {STRIPE_OFFSETS.map((offset) => (
      <path key={offset} d={stripePath(body, scale, offset)} />
    ))}
  </g>
)

const Patch = ({ anatomy, colour }) => (
  <ellipse
    cx={anatomy.body.cx + anatomy.eyeGap + 1}
    cy={anatomy.eyeY - 1}
    rx={anatomy.eyeR * 1.55}
    ry={anatomy.eyeR * 1.5}
    fill={colour}
  />
)

const Cap = ({ body, colour }) => (
  <ellipse
    cx={body.cx}
    cy={body.cy - body.ry * 1.18}
    rx={body.rx * 1.2}
    ry={body.ry * 0.62}
    fill={colour}
  />
)

const MARKING_SHAPES = {
  spots: Spots,
  stripes: Stripes,
  patch: Patch,
  cap: Cap
}

export const Markings = ({ art }) => {
  const { anatomy, genome, colours } = art
  const Shape = MARKING_SHAPES[genome.marking]

  if (!Shape) return null

  return (
    <Shape body={anatomy.body} anatomy={anatomy} scale={anatomy.scale} colour={colours.shade} />
  )
}

const PlainBelly = ({ art }) => {
  const { body } = art.anatomy

  return (
    <ellipse
      cx={body.cx}
      cy={body.cy + body.ry * 0.62}
      rx={body.rx * 0.6}
      ry={body.ry * 0.5}
      fill={art.colours.belly}
    />
  )
}

const whiteOf = (colours) => mixHex(colours.belly, '#ffffff', 0.8)

// A penguin's white front reaches up to its face.
const PenguinBelly = ({ art }) => {
  const { body } = art.anatomy

  return (
    <ellipse
      cx={body.cx}
      cy={body.cy + body.ry * 0.42}
      rx={body.rx * 0.74}
      ry={body.ry * 0.78}
      fill={whiteOf(art.colours)}
    />
  )
}

// A fox's pale chest.
const FoxBelly = ({ art }) => {
  const { body } = art.anatomy

  return (
    <ellipse
      cx={body.cx}
      cy={body.cy + body.ry * 0.7}
      rx={body.rx * 0.48}
      ry={body.ry * 0.56}
      fill={whiteOf(art.colours)}
    />
  )
}

const SCUTES = [0.42, 0.62, 0.82]

const lineStyleOf = (art) => ({
  fill: 'none',
  stroke: art.colours.shade,
  strokeWidth: art.stroke * 0.8,
  strokeLinecap: 'round'
})

// A dragon's belly plates.
const DragonBelly = ({ art }) => {
  const { body } = art.anatomy
  const half = body.rx * 0.6

  const lineOf = (share) => {
    const y = round(body.cy + body.ry * share)

    return [
      `M ${ round(body.cx - half) } ${ y }`,
      `Q ${ body.cx } ${ y + 5 } ${ round(body.cx + half) } ${ y }`
    ].join(' ')
  }

  return (
    <g>
      <PlainBelly art={art} />
      <g {...lineStyleOf(art)}>
        {SCUTES.map((share) => <path key={share} d={lineOf(share)} />)}
      </g>
    </g>
  )
}

const SCALE_ROWS = [
  [-0.62, 0.15],
  [-0.78, 0.4],
  [0.62, 0.15],
  [0.78, 0.4]
]

// Little scale arcs on a fish's sides.
const FishBelly = ({ art }) => {
  const { body, scale } = art.anatomy
  const r = 6 * scale
  const arcOf = ([side, share]) => {
    const x = round(body.cx + side * body.rx)
    const y = round(body.cy + body.ry * share)

    return `M ${ round(x - r) } ${ y } a ${ round(r) } ${ round(r) } 0 0 0 ${ round(r * 2) } 0`
  }

  return (
    <g>
      <PlainBelly art={art} />
      <g {...lineStyleOf(art)}>
        {SCALE_ROWS.map((row) => <path key={row.join()} d={arcOf(row)} />)}
      </g>
    </g>
  )
}

// Two lights, one each side of the medallion.
const LIGHTS = [-1, 1]

// A robot's chest panel with three little lights.
const RobotBelly = ({ art }) => {
  const { body, scale } = art.anatomy
  const { colours, stroke } = art
  const width = body.rx * 0.96
  const height = body.ry * 0.4
  const x = body.cx - width / 2
  const y = body.cy + body.ry * 0.52
  const lightColours = [colours.accent, '#f6c945']

  return (
    <g>
      <rect
        x={round(x)}
        y={round(y)}
        width={round(width)}
        height={round(height)}
        rx={round(5 * scale)}
        fill={colours.belly}
        stroke={colours.shade}
        strokeWidth={stroke * 0.8}
      />
      {LIGHTS.map((offset, index) => (
        <circle
          key={offset}
          cx={round(body.cx + offset * width * 0.36)}
          cy={round(y + height * 0.42)}
          r={round(3.4 * scale)}
          fill={lightColours[index]}
          stroke={colours.outline}
          strokeWidth={stroke * 0.4}
        />
      ))}
    </g>
  )
}

const BELLIES = {
  plain: PlainBelly,
  penguin: PenguinBelly,
  fox: FoxBelly,
  dragon: DragonBelly,
  scales: FishBelly,
  robot: RobotBelly
}

export const Belly = ({ art }) => {
  const Shape = BELLIES[art.genome.look?.belly] ?? PlainBelly

  return <Shape art={art} />
}

const BEAK_FEET = '#f6a33a'

const feetFillOf = ({ genome, colours }) => {
  const look = genome.look
  if (look?.feet === 'beak') return BEAK_FEET
  if (look?.limbs === 'dark') return mixHex(colours.outline, colours.body, 0.12)
  if (genome.marking === 'socks') return colours.accent

  return colours.shade
}

export const Feet = ({ art }) => {
  const { anatomy, genome, colours, stroke } = art
  const wide = genome.look?.feet === 'webbed' ? 1.3 : 1

  return (
    <g fill={feetFillOf(art)} stroke={colours.outline} strokeWidth={stroke}>
      {anatomy.feet.map((foot) => (
        <ellipse
          key={foot.x}
          cx={foot.x}
          cy={foot.y}
          rx={anatomy.footRx * wide}
          ry={anatomy.footRy}
        />
      ))}
    </g>
  )
}
