import {
  degrees,
  grow,
  round,
  tailBand,
  tailOutline,
  tailSpine
} from '@/app/components/pet/lib/geometry'
import { mixHex } from '@/app/components/pet/lib/colour'
import { Pivot, Place } from '@/app/components/pet/parts/Pivot'
import { TailTip } from '@/app/components/pet/parts/TailTip'

const ELBOW_TURN = 1
const FRONT_HEADING = 182 * Math.PI / 180
const BACK_HEADING = -12 * Math.PI / 180

const LONG_TAIL = { kind: 'long', length: 1, width: 1, curl: 1 }

const bandIndexes = (spine) => {
  const last = spine.length - 1
  const every = Math.max(4, Math.round(last / 5))
  const isBand = (index) => index > 2 && index < last - 1 && index % every === 0

  return Array.from({ length: last }, (_, index) => index).filter(isBand)
}

const spineOf = ({ anatomy, genome, stageLook, back, shape }) => {
  const { body, tailBase, scale } = anatomy
  const base = back
    ? { x: body.cx + 2, y: anatomy.bodyBottom - 18 * scale }
    : tailBase

  return tailSpine({
    x: base.x,
    y: base.y,
    heading: back ? BACK_HEADING : FRONT_HEADING,
    length: stageLook.tail * (shape.length ?? 1),
    elbowTurn: ELBOW_TURN,
    tipTurn: stageLook.tipTurn * genome.curl * (shape.curl ?? 1),
    turn: back ? -1 : 1
  })
}

const Bands = ({ spine, baseWidth, tipWidth, colour, width }) => bandIndexes(spine).map((index) => {
  const { from, to } = tailBand(spine, index, baseWidth * 0.8, tipWidth * 0.8)

  return (
    <line
      key={index}
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={colour}
      strokeWidth={width}
      strokeLinecap='round'
    />
  )
})

// Where a short tail sits: peeking out on the left, or in the middle when seen from behind.
const rumpOf = (anatomy, back) => {
  const { body, bodyBottom, scale } = anatomy

  return back
    ? { x: body.cx, y: bodyBottom - 16 * scale }
    : { x: body.cx - body.rx * 0.97, y: bodyBottom - 14 * scale }
}

const tipFillOf = (tip, colours, ghost) => {
  if (ghost) return colours.body
  if (tip === 'brush') return mixHex(colours.belly, '#ffffff', 0.6)
  if (tip === 'plug') return '#c9cdd8'

  return colours.accent
}

const LongTail = ({ art, back, ghost, shape }) => {
  const { anatomy, genome, colours, stageLook, stroke } = art
  const spine = spineOf({ anatomy, genome, stageLook, back, shape })
  const limb = grow(anatomy.scale, 0.6)
  const baseWidth = 12.5 * limb * (shape.width ?? 1)
  const tipWidth = shape.even ? baseWidth : 5.5 * limb * (shape.width ?? 1)
  const end = spine[spine.length - 1]
  const tip = shape.tip ?? genome.tailTip
  const showBands = genome.tailBands && !ghost && spine.length > 8

  return (
    <g>
      <path
        d={tailOutline(spine, baseWidth, tipWidth)}
        fill={shape.even ? colours.outline : colours.body}
        stroke={colours.outline}
        strokeWidth={stroke}
        strokeLinejoin='round'
      />
      {showBands && (
        <Bands
          spine={spine}
          baseWidth={baseWidth}
          tipWidth={tipWidth}
          colour={colours.shade}
          width={3.2 * limb}
        />
      )}
      {tip !== 'none' && (
        <TailTip
          kind={tip}
          x={end.x}
          y={end.y}
          angle={degrees(end.angle) + 90}
          size={stageLook.tip * 0.85 * (shape.tipSize ?? 1)}
          fill={tipFillOf(tip, colours, ghost)}
          stroke={colours.outline}
          strokeWidth={stroke}
        />
      )}
    </g>
  )
}

// A round puff: a bear's or a panda's little tail, or a bunny's white one.
const Stub = ({ art, back, ghost, shape }) => {
  const { anatomy, colours, stroke } = art
  const { x, y } = rumpOf(anatomy, back)
  const r = 9 * grow(anatomy.scale, 0.6) * (shape.puff ? 1.2 : 1)
  const dark = mixHex(colours.outline, colours.body, 0.12)
  const puff = mixHex(colours.belly, '#ffffff', 0.6)
  const fill = shape.dark && !ghost ? dark : shape.puff ? puff : colours.body

  return <circle cx={x} cy={y} r={r} fill={fill} stroke={colours.outline} strokeWidth={stroke} />
}

const CURL = 'M 0 0 C -6 -2 -12 -1 -12 -7 C -12 -12 -5 -12 -5 -8 C -5 -4 -11 -3 -16 -6'

// A pig's corkscrew tail.
const Curly = ({ art, back }) => {
  const { anatomy, colours, stroke } = art
  const { x, y } = rumpOf(anatomy, back)
  const scale = grow(anatomy.scale, 0.6)

  return (
    <Place x={x + (back ? 0 : 4)} y={y} scale={scale} flip={back} angle={back ? -70 : 0}>
      <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
        <path d={CURL} stroke={colours.outline} strokeWidth={(stroke * 2 + 4) / scale} />
        <path d={CURL} stroke={colours.body} strokeWidth={4 / scale} />
      </g>
    </Place>
  )
}

const TAIL_FEATHER = 'M 0 0 C -6 -4 -6 -16 0 -24 C 6 -16 6 -4 0 0 Z'

// A bird's short fan of tail feathers.
const Fan = ({ art, back }) => {
  const { anatomy, colours, stroke } = art
  const { x, y } = rumpOf(anatomy, back)
  const scale = grow(anatomy.scale, 0.6)

  const paint = {
    stroke: colours.outline,
    strokeWidth: stroke / scale,
    strokeLinejoin: 'round'
  }

  return (
    <Place x={x + (back ? 0 : 6)} y={y} scale={scale} angle={back ? 180 : -64}>
      <path {...paint} fill={colours.shade} d={TAIL_FEATHER} transform='rotate(-30)' />
      <path {...paint} fill={colours.shade} d={TAIL_FEATHER} transform='rotate(30)' />
      <path {...paint} fill={colours.accent} d={TAIL_FEATHER} />
    </Place>
  )
}

// A fish's tail fin, straight out behind it.
const FinTail = ({ art, back }) => {
  const { anatomy, colours, stroke } = art
  const { x, y } = rumpOf(anatomy, back)
  const size = grow(anatomy.scale, 0.6) * 1.25

  return (
    <TailTip
      kind='fin'
      x={x + (back ? 0 : 8 * size)}
      y={y - (back ? 4 : 10) * size}
      angle={back ? 0 : -78}
      size={size}
      fill={colours.shade}
      stroke={colours.outline}
      strokeWidth={stroke}
    />
  )
}

const TAILS = {
  long: LongTail,
  stub: Stub,
  curly: Curly,
  fan: Fan,
  fin: FinTail
}

export const Tail = ({ art, back = false, ghost = false }) => {
  const shape = art.genome.look?.tail ?? LONG_TAIL
  const Shape = TAILS[shape.kind]
  if (!Shape) return null

  const start = back
    ? rumpOf(art.anatomy, true)
    : art.anatomy.tailBase

  return (
    <Pivot x={round(start.x)} y={round(start.y)} className='lt-tail'>
      <g opacity={ghost ? 0.75 : 1}>
        <Shape art={art} back={back} ghost={ghost} shape={shape} />
      </g>
    </Pivot>
  )
}
