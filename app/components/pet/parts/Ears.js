import { mixHex } from '@/app/components/pet/lib/colour'
import { halfWidthAt } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// Each ear is drawn for the right side, pointing up from its base at (0, 0).
// The left ear is the mirror image. `inner` is left out when the pet shows its back.

const METAL = '#c9cdd8'
const PIG_PINK = '#ff9fb2'

const Cat = ({ skin, inner }) => (
  <g>
    <path {...skin} d='M -13 7 L -4 -20 Q 0 -27 4 -20 L 13 7 Z' />
    {inner && <path {...inner} d='M -6.5 3 L -1.8 -13 Q 0 -16 1.8 -13 L 6.5 3 Z' />}
  </g>
)

const Bear = ({ skin, inner }) => (
  <g>
    <circle {...skin} cx='0' cy='-6' r='12.5' />
    {inner && <circle {...inner} cx='0' cy='-6' r='6.5' />}
  </g>
)

const Panda = ({ skin, dark }) => <circle {...skin} fill={dark} cx='0' cy='-7' r='13' />

const Bunny = ({ skin, inner }) => (
  <g>
    <ellipse {...skin} cx='0' cy='-19' rx='8.5' ry='24' />
    {inner && <ellipse {...inner} cx='0' cy='-18' rx='4.2' ry='16' />}
  </g>
)

const HORN = 'M -7 6 C -8 -6 -5 -16 5 -25 C 2 -16 4 -6 7 6 Z'

const Horns = ({ skin, horn }) => (
  <g>
    <path {...skin} {...horn} d={HORN} />
    <path
      d='M -6.5 -2 Q 0 0 6 -3 M -5 -10 Q 0 -8 4.5 -11'
      fill='none'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth * 0.55}
      strokeLinecap='round'
    />
  </g>
)

const Antenna = ({ skin, inner, accent }) => (
  <g>
    <path
      d='M 0 6 Q -5 -8 3 -20'
      fill='none'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth * 1.1}
      strokeLinecap='round'
    />
    <circle {...skin} fill={accent} cx='3.5' cy='-24' r='6.5' />
    {inner && <circle cx='1.5' cy='-26' r='2' fill='#ffffff' opacity='0.7' />}
  </g>
)

const Floppy = ({ skin, shade }) => (
  <ellipse {...skin} fill={shade} cx='0' cy='-14' rx='9.5' ry='19' />
)

// A long soft ear that hangs down the side of the head.
const Dog = ({ skin, shade }) => (
  <path {...skin} fill={shade} d='M -9 4 C -12 -10 -10 -26 0 -30 C 10 -26 13 -10 9 4 Z' />
)

const Sprout = ({ skin, accent }) => (
  <g>
    <path
      d='M 0 6 Q 1 -4 0 -12'
      fill='none'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth}
      strokeLinecap='round'
    />
    <path {...skin} fill={accent} d='M 0 -12 C -3 -22 -15 -24 -20 -17 C -13 -11 -5 -10 0 -12 Z' />
    <path {...skin} fill={accent} d='M 0 -12 C 3 -19 12 -21 16 -15 C 11 -10 4 -10 0 -12 Z' />
  </g>
)

const FEATHER = 'M 0 4 C -6 -2 -6 -14 0 -22 C 6 -14 6 -2 0 4 Z'

const Crest = ({ skin, shade }) => (
  <g>
    <path {...skin} fill={shade} d={FEATHER} transform='rotate(-28) scale(0.8)' />
    <path {...skin} fill={shade} d={FEATHER} transform='rotate(28) scale(0.8)' />
    <path {...skin} d={FEATHER} />
  </g>
)

// Tall and pointed, with a dark tip and a pale inside.
const Fox = ({ skin, inner, dark, pale }) => (
  <g>
    <path {...skin} d='M -12 7 L -3 -28 Q 0 -33 3 -28 L 12 7 Z' />
    {inner && <path fill={pale} d='M -6 3 L -1.5 -17 L 1.5 -17 L 6 3 Z' />}
    <path
      {...skin}
      fill={dark}
      d='M -5.4 -17 L -3 -28 Q 0 -33 3 -28 L 5.4 -17 Q 0 -14 -5.4 -17 Z'
    />
  </g>
)

// A wide ear whose tip flops forward.
const Pig = ({ skin, inner }) => (
  <g>
    <path {...skin} d='M -12 6 C -12 -6 -6 -17 5 -19 C 11 -18 12 -9 12 6 Z' />
    {inner && <path fill={PIG_PINK} d='M -6 3 C -6 -4 -2 -10 4 -12 C 7 -10 7 -4 6 3 Z' />}
  </g>
)

// Big round ears low on the side of the head.
const Monkey = ({ skin, inner, pale }) => (
  <g>
    <circle {...skin} cx='0' cy='-9' r='12' />
    {inner && <circle fill={pale} cx='0' cy='-9' r='6.5' />}
  </g>
)

// A fin along the top of the head, with a few ribs.
const Fin = ({ skin, shade }) => (
  <g>
    <path {...skin} fill={shade} d='M -20 8 C -16 -12 -4 -26 16 -28 C 9 -16 10 -4 16 8 Z' />
    <path
      d='M -8 4 Q -5 -10 3 -19 M 3 5 Q 3 -8 9 -17'
      fill='none'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth * 0.5}
      strokeLinecap='round'
    />
  </g>
)

// A horn that sweeps out and up, with a small ear tucked under it.
const BullHorn = ({ skin, horn, shade }) => (
  <g>
    <ellipse {...skin} fill={shade} cx='12' cy='12' rx='9' ry='5' transform='rotate(24 12 12)' />
    <path {...skin} {...horn} d='M -7 6 C -6 -6 6 -9 18 -11 C 24 -12 27 -17 27 -25 C 32 -14 30 -3 21 1 C 12 4 6 5 6 9 Z' />
  </g>
)

// A bolt on the side of the head.
const Bolt = ({ skin }) => (
  <g>
    <rect {...skin} fill={METAL} x='-5' y='-9' width='10' height='14' rx='2' />
    <circle {...skin} fill={METAL} cx='0' cy='-13' r='7' />
    <path
      d='M -3.5 -13 L 3.5 -13 M 0 -16.5 L 0 -9.5'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth * 0.55}
      strokeLinecap='round'
    />
  </g>
)

// One straight aerial on top, with a light.
const Aerial = ({ skin, inner, accent }) => (
  <g>
    <rect {...skin} fill={METAL} x='-6' y='-3' width='12' height='9' rx='2' />
    <path
      d='M 0 -3 L 0 -19'
      stroke={skin.stroke}
      strokeWidth={skin.strokeWidth * 1.1}
      strokeLinecap='round'
    />
    <circle {...skin} fill={accent} cx='0' cy='-23' r='6' />
    {inner && <circle cx='-2' cy='-25' r='2' fill='#ffffff' opacity='0.75' />}
  </g>
)

// A frog's eyes sit on top of its head: this is the bump each eye sits in.
const FrogEye = ({ skin, r }) => <circle {...skin} cx='0' cy='0' r={r * 1.42} />

const LOCK = 'M 0 6 C -3 -6 4 -16 11 -13 C 16 -10 13 -2 7 -4 C 3 -5 4 -10 7 -10'

// A single curly lock of hair on top.
const Curl = ({ skin }) => (
  <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
    <path d={LOCK} stroke={skin.stroke} strokeWidth={skin.strokeWidth * 3.2} />
    <path d={LOCK} stroke={skin.fill} strokeWidth={skin.strokeWidth * 1.2} />
  </g>
)

// tilt: how far the ear leans out. droop: how much of the mood's droop it takes. front: drawn
// over the head instead of behind it, like a dog's floppy ears.
// anchor: top (a pair on the head), single (one in the middle of the head), side (a pair
// at eye height) or eyes (a pair right behind the eyes).
const EAR_SHAPES = {
  cat: { Shape: Cat, tilt: 20, droop: 0.8, anchor: 'top' },
  bear: { Shape: Bear, tilt: 24, droop: 0.4, anchor: 'top' },
  panda: { Shape: Panda, tilt: 26, droop: 0.4, anchor: 'top' },
  bunny: { Shape: Bunny, tilt: 12, droop: 1.6, anchor: 'top' },
  horns: { Shape: Horns, tilt: 26, droop: 0.15, anchor: 'top' },
  dragonHorn: { Shape: Horns, tilt: 30, droop: 0.1, anchor: 'top' },
  antenna: { Shape: Antenna, tilt: 22, droop: 1.4, anchor: 'top' },
  floppy: { Shape: Floppy, tilt: 118, droop: 0.4, anchor: 'top' },
  dog: { Shape: Dog, tilt: 122, droop: 0.3, anchor: 'top', front: true },
  fox: { Shape: Fox, tilt: 16, droop: 0.8, anchor: 'top' },
  pig: { Shape: Pig, tilt: 54, droop: 0.7, anchor: 'top' },
  bullHorn: { Shape: BullHorn, tilt: 4, droop: 0.1, anchor: 'top' },
  monkey: { Shape: Monkey, tilt: 82, droop: 0.3, anchor: 'side' },
  bolt: { Shape: Bolt, tilt: 90, droop: 0, anchor: 'side' },
  sprout: { Shape: Sprout, tilt: 0, droop: 1.2, anchor: 'single' },
  curl: { Shape: Curl, tilt: 0, droop: 0.8, anchor: 'single' },
  crest: { Shape: Crest, tilt: 0, droop: 0.8, anchor: 'single' },
  fin: { Shape: Fin, tilt: 0, droop: 0.3, anchor: 'single' },
  aerial: { Shape: Aerial, tilt: 0, droop: 0.6, anchor: 'single' },
  frogEye: { Shape: FrogEye, tilt: 0, droop: 0, anchor: 'eyes' }
}

const paintOf = ({ colours, stroke, scale, back, r }) => ({
  skin: {
    fill: colours.body,
    stroke: colours.outline,
    strokeWidth: stroke / scale,
    strokeLinejoin: 'round'
  },
  inner: back ? null : { fill: colours.accent, opacity: 0.85 },
  horn: { fill: colours.horn },
  accent: colours.accent,
  shade: colours.shade,
  dark: mixHex(colours.outline, colours.body, 0.12),
  pale: colours.belly,
  r
})

const sidesOf = (anatomy) => {
  const { body, eyeY, eyeR } = anatomy
  const y = eyeY + eyeR * 0.3
  const half = halfWidthAt(body, y) - 3

  return {
    left: { x: body.cx - half, y },
    right: { x: body.cx + half, y }
  }
}

const eyeSpotsOf = ({ body, eyeGap, eyeY }) => ({
  left: { x: body.cx - eyeGap, y: eyeY },
  right: { x: body.cx + eyeGap, y: eyeY }
})

const PAIR_ANCHORS = {
  top: (anatomy) => anatomy.ears,
  side: sidesOf,
  eyes: eyeSpotsOf
}

const Ear = ({ kind, art, droop, back }) => {
  const { anatomy, colours, stroke } = art
  const { Shape, tilt, droop: droopShare, anchor } = EAR_SHAPES[kind] || EAR_SHAPES.cat
  const eyeBumps = anchor === 'eyes'
  const scale = eyeBumps ? 1 : anatomy.earScale
  const paint = paintOf({ colours, stroke, scale, back, r: anatomy.eyeR })
  const angle = tilt + droop * droopShare

  if (anchor === 'single') {
    return (
      <Place
        {...anatomy.ears.top}
        angle={droop * droopShare * 0.5}
        scale={scale}
        className='lt-ear'
      >
        <Shape {...paint} />
      </Place>
    )
  }

  const spots = PAIR_ANCHORS[anchor](anatomy)

  return (
    <g>
      <Place {...spots.left} angle={angle} scale={scale} flip>
        <Shape {...paint} />
      </Place>
      <Place {...spots.right} angle={angle} scale={scale}>
        <Shape {...paint} />
      </Place>
    </g>
  )
}

const isFront = (kind) => Boolean(EAR_SHAPES[kind]?.front)

// The ears behind the head, or with `front` the ones that hang over it. From the back every
// ear is behind the head.
export const Ears = ({ art, droop = 0, back = false, front = false }) => {
  if (art.anatomy.earScale <= 0) return null
  if (front && back) return null

  const isInLayer = (kind) => back || isFront(kind) === front
  const kinds = art.genome.ears.filter(isInLayer)

  return (
    <g>
      {kinds.map((kind) => (
        <Ear key={kind} kind={kind} art={art} droop={droop} back={back} />
      ))}
    </g>
  )
}
