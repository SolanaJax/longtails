import { mixHex } from '@/app/components/pet/lib/colour'
import { grow, round } from '@/app/components/pet/lib/geometry'
import { Eyes } from '@/app/components/pet/parts/Eyes'
import { Place } from '@/app/components/pet/parts/Pivot'

// The part of the face that says which animal this is: a dog's muzzle and nose, a pig's snout,
// a bird's beak. `Under` is drawn before the eyes, `Over` after the mouth. Shapes near the mouth
// are drawn around the mouth at (0, 0) in the mouth's own units, so they grow with it.

const PINK_NOSE = '#ff8fa3'
const PIG_SNOUT = '#ffb3c1'
const BEAK = '#f6a33a'
const BEAK_EDGE = '#b2600f'
const GOLD = '#f6c945'
const GOLD_EDGE = '#8a5a12'
const MOUTH_FILL = '#4a1d2e'
const METAL = '#c9cdd8'

// How far an open mouth opens a beak.
const BEAK_OPEN = { grin: 7, smile: 4.5, wail: 8, oh: 5, lick: 3, yum: 3.5 }

export const darkOf = (colours) => mixHex(colours.outline, colours.body, 0.12)

const paleOf = (colours) => mixHex(colours.belly, '#ffffff', 0.55)

const mouthSizeOf = (anatomy) => grow(anatomy.scale, 0.6) * anatomy.face

const AtMouth = ({ art, children }) => {
  const { anatomy } = art

  return (
    <Place x={anatomy.body.cx} y={anatomy.mouthY} scale={mouthSizeOf(anatomy)}>
      {children}
    </Place>
  )
}

const lineOf = (art, width = 0.9) => ({
  fill: 'none',
  stroke: art.colours.outline,
  strokeWidth: art.stroke * width / mouthSizeOf(art.anatomy),
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
})

const edgeOf = (art, width = 0.8) => ({
  stroke: art.colours.outline,
  strokeWidth: art.stroke * width / mouthSizeOf(art.anatomy),
  strokeLinejoin: 'round'
})

const Muzzle = ({ art, rx, ry, y }) => (
  <AtMouth art={art}>
    <ellipse cx='0' cy={y} rx={rx} ry={ry} fill={paleOf(art.colours)} />
  </AtMouth>
)

const DogNose = ({ art }) => (
  <AtMouth art={art}>
    <path d='M 0 -5 L 0 -1' {...lineOf(art)} />
    <path
      d='M -6.5 -12 Q 0 -14.5 6.5 -12 Q 5.5 -6.5 0 -5 Q -5.5 -6.5 -6.5 -12 Z'
      fill={art.colours.outline}
    />
    <ellipse cx='-2.2' cy='-11.2' rx='1.8' ry='1' fill='#ffffff' opacity='0.6' />
  </AtMouth>
)

const BearNose = ({ art }) => (
  <AtMouth art={art}>
    <path d='M 0 -5.5 L 0 -1' {...lineOf(art)} />
    <ellipse cx='0' cy='-8.5' rx='5.6' ry='3.8' fill={art.colours.outline} />
    <ellipse cx='-1.8' cy='-9.6' rx='1.6' ry='0.9' fill='#ffffff' opacity='0.6' />
  </AtMouth>
)

const Whiskers = ({ art, x, rows }) => (
  <AtMouth art={art}>
    {rows.map(([fromY, toY]) => (
      <g key={fromY} {...lineOf(art, 0.55)}>
        <path d={`M ${ -x } ${ fromY } L ${ -x - 14 } ${ toY }`} />
        <path d={`M ${ x } ${ fromY } L ${ x + 14 } ${ toY }`} />
      </g>
    ))}
  </AtMouth>
)

const CatNose = ({ art }) => (
  <g>
    <Whiskers art={art} x={19} rows={[[-7, -10], [-3, -2]]} />
    <AtMouth art={art}>
      <path d='M -4.2 -8 Q 0 -9.2 4.2 -8 L 0 -3.4 Z' fill={PINK_NOSE} {...edgeOf(art, 0.6)} />
    </AtMouth>
  </g>
)

const BunnyNose = ({ art, look }) => (
  <g>
    <Whiskers art={art} x={17} rows={[[-6, -8], [-3, -1]]} />
    <AtMouth art={art}>
      <ellipse cx='0' cy='-6.5' rx='3.6' ry='2.6' fill={PINK_NOSE} {...edgeOf(art, 0.6)} />
      {look.mouth === 'soft' && (
        <g fill='#ffffff' {...edgeOf(art, 0.5)}>
          <rect x='-3.6' y='2.6' width='3.4' height='5' rx='1' />
          <rect x='0.2' y='2.6' width='3.4' height='5' rx='1' />
        </g>
      )}
    </AtMouth>
  </g>
)

// Dark patches round the eyes, drooping outwards.
const PandaPatches = ({ art }) => {
  const { body, eyeGap, eyeY, eyeR } = art.anatomy
  const dark = darkOf(art.colours)

  return (
    <g fill={dark}>
      {[-1, 1].map((side) => {
        const x = body.cx + side * eyeGap
        const y = eyeY + eyeR * 0.15

        return (
          <ellipse
            key={side}
            cx={round(x)}
            cy={round(y)}
            rx={round(eyeR * 1.32)}
            ry={round(eyeR * 1.62)}
            transform={`rotate(${ side * -28 } ${ round(x) } ${ round(y) })`}
          />
        )
      })}
    </g>
  )
}

// A pale heart-shaped face round the eyes and the mouth.
const FaceMask = ({ art, colour, chin = 1 }) => {
  const { body, eyeGap, eyeY, eyeR, mouthY } = art.anatomy
  const size = mouthSizeOf(art.anatomy)

  return (
    <g fill={colour}>
      <circle cx={body.cx - eyeGap} cy={eyeY} r={eyeR * 1.5} />
      <circle cx={body.cx + eyeGap} cy={eyeY} r={eyeR * 1.5} />
      <ellipse
        cx={body.cx}
        cy={mouthY + 1 * size}
        rx={(eyeGap + eyeR * 0.6) * chin}
        ry={15 * size * chin}
      />
    </g>
  )
}

// A penguin's white face: the dark cap comes down to the middle of the eyes, and the white runs
// on down into its white front.
const PenguinFace = ({ art }) => {
  const { body, eyeGap, eyeY, eyeR, mouthY } = art.anatomy
  const white = mixHex(art.colours.belly, '#ffffff', 0.8)
  const top = eyeY - eyeR * 0.35
  const ry = mouthY - top + eyeR

  return (
    <g fill={white}>
      <ellipse cx={body.cx - eyeGap * 0.55} cy={top + ry} rx={eyeGap * 0.95} ry={ry} />
      <ellipse cx={body.cx + eyeGap * 0.55} cy={top + ry} rx={eyeGap * 0.95} ry={ry} />
    </g>
  )
}

const Nostrils = ({ art, y, gap, rx = 1.6, ry = 2 }) => (
  <AtMouth art={art}>
    <ellipse cx={-gap} cy={y} rx={rx} ry={ry} fill={art.colours.outline} />
    <ellipse cx={gap} cy={y} rx={rx} ry={ry} fill={art.colours.outline} />
  </AtMouth>
)

const PigSnout = ({ art }) => (
  <AtMouth art={art}>
    <ellipse
      cx='0'
      cy='-9'
      rx='10.5'
      ry='7'
      fill={mixHex(art.colours.body, PIG_SNOUT, 0.55)}
      {...edgeOf(art, 0.85)}
    />
    <ellipse cx='-3.6' cy='-9' rx='1.9' ry='2.8' fill={art.colours.outline} />
    <ellipse cx='3.6' cy='-9' rx='1.9' ry='2.8' fill={art.colours.outline} />
  </AtMouth>
)

const BullMuzzle = ({ art }) => (
  <AtMouth art={art}>
    <ellipse
      cx='0'
      cy='-8'
      rx='23'
      ry='12.5'
      fill={paleOf(art.colours)}
      {...edgeOf(art, 0.85)}
    />
  </AtMouth>
)

// Nostrils and a gold ring, drawn over the eyes' edge so they always show.
// Nostrils and a gold ring, drawn after the eyes so the eyes never cover them.
const NoseRing = ({ art }) => (
  <AtMouth art={art}>
    <ellipse cx='-8.5' cy='-12' rx='2.4' ry='3.2' fill={art.colours.outline} />
    <ellipse cx='8.5' cy='-12' rx='2.4' ry='3.2' fill={art.colours.outline} />
    <circle cx='0' cy='-9' r='4.6' fill='none' stroke={GOLD_EDGE} strokeWidth='2.8' />
    <circle cx='0' cy='-9' r='4.6' fill='none' stroke={GOLD} strokeWidth='1.4' />
  </AtMouth>
)

// A pale bib across the lower face, pointed at the cheeks.
const FoxCheeks = ({ art }) => (
  <AtMouth art={art}>
    <path
      d='M -34 -12 C -26 6 -10 14 0 13 C 10 14 26 6 34 -12 C 22 -5 10 -7 0 -9 C -10 -7 -22 -5 -34 -12 Z'
      fill={mixHex(art.colours.belly, '#ffffff', 0.8)}
    />
  </AtMouth>
)

const FOX_NOSE = 'M -4.5 -9.5 Q 0 -11 4.5 -9.5 Q 3.5 -5.5 0 -4.5 Q -3.5 -5.5 -4.5 -9.5 Z'

const FoxNose = ({ art }) => (
  <AtMouth art={art}>
    <path d='M 0 -4.5 L 0 -1' {...lineOf(art)} />
    <path d={FOX_NOSE} fill={art.colours.outline} />
  </AtMouth>
)

const lowerBeakOf = (open) => [
  `M -7.5 ${ open - 1 }`,
  `Q 0 ${ open - 2.5 } 7.5 ${ open - 1 }`,
  `Q 3 ${ open + 5 } 0 ${ open + 6 }`,
  `Q -3 ${ open + 5 } -7.5 ${ open - 1 } Z`
].join(' ')

// A beak instead of a mouth. It opens as wide as the mood's mouth would.
const Beak = ({ art, look }) => {
  const open = BEAK_OPEN[look.mouth] ?? 0
  const edge = { stroke: BEAK_EDGE, strokeWidth: edgeOf(art).strokeWidth, strokeLinejoin: 'round' }

  return (
    <AtMouth art={art}>
      {open > 0 && <ellipse cx='0' cy={open / 2} rx='7' ry={open / 2 + 2.5} fill={MOUTH_FILL} />}
      <path d={lowerBeakOf(open)} fill={mixHex(BEAK, BEAK_EDGE, 0.2)} {...edge} />
      <path d='M -10 -6 Q 0 -11 10 -6 Q 5 0 0 2.5 Q -5 0 -10 -6 Z' fill={BEAK} {...edge} />
      <ellipse cx='-3.5' cy='-6.5' rx='2.4' ry='1.1' fill='#ffffff' opacity='0.55' />
    </AtMouth>
  )
}

const BUBBLES = [
  { x: 0, y: 0, r: 4.2 },
  { x: 6, y: -11, r: 2.8 },
  { x: 2, y: -20, r: 2 }
]

// Gill lines behind the eyes, and bubbles rising past the head.
const Gills = ({ art }) => {
  const { body, eyeGap, eyeY, eyeR, scale } = art.anatomy
  const x = eyeGap + eyeR * 1.4
  const y = eyeY + eyeR * 0.9
  const line = { ...lineOf(art), strokeWidth: art.stroke }
  const bubbleX = body.cx + body.rx * 0.95
  const bubbleY = body.cy - body.ry * 0.85

  return (
    <g>
      <g {...line}>
        <path d={`M ${ round(body.cx - x) } ${ round(y - 8) } q 4 8 0 16`} />
        <path d={`M ${ round(body.cx + x) } ${ round(y - 8) } q -4 8 0 16`} />
      </g>
      <g fill='#e6f6ff' stroke='#5aa9d6' strokeWidth={art.stroke * 0.5}>
        {BUBBLES.map((bubble) => (
          <circle
            key={bubble.r}
            cx={round(bubbleX + bubble.x * scale)}
            cy={round(bubbleY + bubble.y * scale)}
            r={round(bubble.r * scale)}
          />
        ))}
      </g>
    </g>
  )
}

// A seam across the forehead with rivets, and a little light on each cheek.
const RobotPlates = ({ art }) => {
  const { body, eyeY, eyeR, scale } = art.anatomy
  const y = eyeY - eyeR * 1.75
  const half = body.rx * 0.82
  const rivets = [-0.55, 0, 0.55]

  return (
    <g>
      <path
        d={`M ${ round(body.cx - half) } ${ round(y + 4) } Q ${ body.cx } ${ round(y - 3) } ${ round(body.cx + half) } ${ round(y + 4) }`}
        fill='none'
        stroke={art.colours.shade}
        strokeWidth={art.stroke * 0.9}
        strokeLinecap='round'
      />
      {rivets.map((share) => (
        <circle
          key={share}
          cx={round(body.cx + share * half)}
          cy={round(y - 4 * scale)}
          r={2.2 * scale}
          fill={METAL}
          stroke={art.colours.outline}
          strokeWidth={art.stroke * 0.4}
        />
      ))}
    </g>
  )
}

// A third, smaller eye in the middle of the forehead.
export const THIRD_EYE = 0.62

const ThirdEye = ({ art, look }) => {
  const { anatomy } = art
  const r = anatomy.eyeR * THIRD_EYE

  const forehead = {
    ...art,
    anatomy: {
      ...anatomy,
      eyeR: r,
      eyeGap: 0,
      eyeY: anatomy.eyeY - anatomy.eyeR * 1.75
    }
  }

  return (
    <Eyes
      art={forehead}
      look={{ ...look, bags: false, watery: false }}
      clipId={art.ids.thirdEye}
      single
    />
  )
}

// Each species: Under (before the eyes), Over (after the mouth), drop (how far the mouth moves
// down to make room, in mouth units), beak (no mouth, the beak shows the mood) and wide (a
// wider mouth).
const SNOUTS = {
  dog: {
    Under: (props) => <Muzzle {...props} rx={17} ry={12.5} y={-4} />,
    Over: DogNose,
    drop: 5
  },
  cat: { Over: CatNose, drop: 2 },
  bear: {
    Under: (props) => <Muzzle {...props} rx={15} ry={11.5} y={-4} />,
    Over: BearNose,
    drop: 4
  },
  panda: {
    Under: (props) => (
      <g>
        <PandaPatches {...props} />
        <Muzzle {...props} rx={14} ry={11} y={-4} />
      </g>
    ),
    Over: BearNose,
    drop: 4
  },
  monkey: {
    Under: (props) => <FaceMask {...props} colour={paleOf(props.art.colours)} />,
    Over: (props) => <Nostrils {...props} y={-7} gap={2.6} rx={1.4} ry={1.8} />,
    drop: 3
  },
  penguin: {
    Under: PenguinFace,
    Over: Beak,
    beak: true
  },
  bird: { Over: Beak, beak: true },
  fish: { Over: Gills },
  frog: { Over: (props) => <Nostrils {...props} y={-8} gap={4} rx={1.4} ry={1.4} />, wide: true },
  pig: { Over: PigSnout, drop: 8 },
  bunny: { Over: BunnyNose, drop: 3 },
  fox: { Under: FoxCheeks, Over: FoxNose, drop: 3 },
  dragon: { Over: (props) => <Nostrils {...props} y={-7} gap={4} rx={1.6} ry={1.6} /> },
  bull: { Under: BullMuzzle, Over: NoseRing, drop: 7 },
  robot: { Under: RobotPlates },
  alien: { Over: ThirdEye }
}

export const snoutOf = (species) => SNOUTS[species] ?? null

export const SnoutUnder = ({ art, look }) => {
  const Under = snoutOf(art.genome.species)?.Under
  if (!Under) return null

  return <Under art={art} look={look} />
}

export const SnoutOver = ({ art, look }) => {
  const Over = snoutOf(art.genome.species)?.Over
  if (!Over) return null

  return <Over art={art} look={look} />
}
