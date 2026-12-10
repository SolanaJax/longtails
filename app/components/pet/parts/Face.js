import { grow, round } from '@/app/components/pet/lib/geometry'
import { Drool, IcePack, Thermometer } from '@/app/components/pet/parts/Appetite'
import { Eyes } from '@/app/components/pet/parts/Eyes'
import { Mouth } from '@/app/components/pet/parts/Mouth'
import { Place } from '@/app/components/pet/parts/Pivot'
import { SnoutOver, SnoutUnder, snoutOf } from '@/app/components/pet/parts/Snout'

const TEAR = '#8fd3ff'
const TEAR_EDGE = '#2f74b5'
const BLUSH = '#ff7a93'
const SICK = '#8dbf68'
const ELDER_BROW = '#f7f3ea'

// A brow runs from the outer end to the inner end. Negative y is up.
const BROWS = {
  worried: { outer: [0.85, -1.32], inner: [-0.55, -1.78] },
  sad: { outer: [0.95, -1.2], inner: [-0.5, -1.86] },
  elder: { outer: [1, -1.36], inner: [-0.55, -1.5] }
}

const Brow = ({ x, y, out, kind, art, elder }) => {
  const { anatomy, colours, stroke } = art
  const r = anatomy.eyeR
  const shape = BROWS[kind] || BROWS.elder
  const from = { x: out * shape.outer[0] * r, y: shape.outer[1] * r }
  const to = { x: out * shape.inner[0] * r, y: shape.inner[1] * r }
  const d = `M ${ round(from.x) } ${ round(from.y) } L ${ round(to.x) } ${ round(to.y) }`

  return (
    <Place x={x} y={y}>
      {elder && (
        <path d={d} stroke={colours.outline} strokeWidth={stroke * 3.2} strokeLinecap='round' />
      )}
      <path
        d={d}
        stroke={elder ? ELDER_BROW : colours.outline}
        strokeWidth={elder ? stroke * 1.9 : stroke * 1.3}
        strokeLinecap='round'
      />
    </Place>
  )
}

export const Brows = ({ art, kind, elder }) => {
  const { body, eyeGap, eyeY } = art.anatomy

  return (
    <g>
      <Brow x={body.cx - eyeGap} y={eyeY} out={-1} kind={kind} art={art} elder={elder} />
      <Brow x={body.cx + eyeGap} y={eyeY} out={1} kind={kind} art={art} elder={elder} />
    </g>
  )
}

export const Cheeks = ({ art, sick }) => {
  const { body, eyeGap, eyeY, eyeR } = art.anatomy
  const offset = eyeGap + eyeR * 0.7
  const y = eyeY + eyeR * 1.3

  return (
    <g fill={sick ? SICK : BLUSH} opacity={sick ? 0.7 : 0.5}>
      <ellipse cx={body.cx - offset} cy={y} rx={eyeR * 0.6} ry={eyeR * 0.34} />
      <ellipse cx={body.cx + offset} cy={y} rx={eyeR * 0.6} ry={eyeR * 0.34} />
    </g>
  )
}

const DROP = 'M 0 -6 C 2.5 -2.5 4.5 0 4.5 2.5 A 4.5 4.5 0 0 1 -4.5 2.5 C -4.5 0 -2.5 -2.5 0 -6 Z'

export const Drop = ({ x, y, size = 1, className }) => (
  <Place x={x} y={y} scale={size}>
    <g className={className}>
      <path
        d={DROP}
        fill={TEAR}
        stroke={TEAR_EDGE}
        strokeWidth={1.6 / size}
        strokeLinejoin='round'
      />
      <circle cx='-1.5' cy='1.5' r='1.3' fill='#ffffff' opacity='0.8' />
    </g>
  </Place>
)

// Nervous: sweat on the side of the head.
export const Sweat = ({ art }) => {
  const { body, scale } = art.anatomy
  const size = grow(scale, 0.5)

  return (
    <g>
      <Drop
        x={body.cx - body.rx * 0.86}
        y={body.cy - body.ry * 0.5}
        size={1.25 * size}
        className='lt-sweat'
      />
      <Drop
        x={body.cx + body.rx * 0.9}
        y={body.cy - body.ry * 0.38}
        size={0.85 * size}
        className='lt-sweat lt-sweat-late'
      />
    </g>
  )
}

const TearDrop = ({ art }) => {
  const { body, eyeGap, eyeY, eyeR } = art.anatomy

  return (
    <Drop
      x={body.cx + eyeGap + eyeR * 0.55}
      y={eyeY + eyeR * 1.35}
      size={grow(art.anatomy.scale, 0.5)}
      className='lt-tear'
    />
  )
}

const streamPath = (x, top, bottom, out) => [
  `M ${ round(x) } ${ round(top) }`,
  `Q ${ round(x + out * 4) } ${ round((top + bottom) / 2) } ${ round(x) } ${ round(bottom) }`
].join(' ')

const SPRAY = [0, 1, 2]

const Fountain = ({ art, out }) => {
  const { body, eyeGap, eyeY, eyeR, collarY } = art.anatomy
  const x = body.cx + out * (eyeGap + eyeR * 0.15)
  const stream = streamPath(x, eyeY + eyeR * 0.55, collarY - 2, out)
  const width = eyeR * 0.62
  const side = out < 0 ? 'left' : 'right'

  return (
    <g>
      <path
        d={stream}
        stroke={TEAR_EDGE}
        strokeWidth={width + 3}
        strokeLinecap='round'
        fill='none'
      />
      <path d={stream} stroke={TEAR} strokeWidth={width} strokeLinecap='round' fill='none' />
      {SPRAY.map((index) => (
        <Drop
          key={index}
          x={body.cx + out * (eyeGap + eyeR * 1.05)}
          y={eyeY - eyeR * 0.1}
          size={0.75}
          className={`lt-spray lt-spray-${ side } lt-spray-${ index }`}
        />
      ))}
    </g>
  )
}

export const Tears = ({ art, kind }) => {
  if (kind === 'drop') return <TearDrop art={art} />
  if (kind !== 'fountain') return null

  return (
    <g>
      <Fountain art={art} out={-1} />
      <Fountain art={art} out={1} />
    </g>
  )
}

const Lens = ({ x, y, r, stroke }) => {
  const d = [
    `M ${ round(x - r) } ${ round(y) }`,
    `L ${ round(x + r) } ${ round(y) }`,
    `A ${ round(r) } ${ round(r * 0.78) } 0 0 1 ${ round(x - r) } ${ round(y) }`,
    'Z'
  ].join(' ')

  return (
    <path d={d} fill='#ffffff' fillOpacity='0.28' stroke='#b8872c' strokeWidth={stroke * 0.75} />
  )
}

const bridgeOf = (cx, gap, r, y) => [
  `M ${ round(cx - gap + r) } ${ round(y) }`,
  `Q ${ round(cx) } ${ round(y - 4) } ${ round(cx + gap - r) } ${ round(y) }`
].join(' ')

// Half moon reading glasses, sitting low so the eyes stay readable.
const Glasses = ({ art }) => {
  const { body, eyeGap, eyeY, eyeR } = art.anatomy
  const y = eyeY + eyeR * 0.25
  const r = eyeR * 1.08

  return (
    <g strokeLinejoin='round'>
      <Lens x={body.cx - eyeGap} y={y} r={r} stroke={art.stroke} />
      <Lens x={body.cx + eyeGap} y={y} r={r} stroke={art.stroke} />
      <path
        d={bridgeOf(body.cx, eyeGap, r, y)}
        fill='none'
        stroke='#b8872c'
        strokeWidth={art.stroke * 0.75}
      />
    </g>
  )
}

// A sticking plaster on the head, for a pet in poor health.
const Plaster = ({ art }) => {
  const { body, scale } = art.anatomy

  return (
    <Place x={body.cx + body.rx * 0.42} y={body.cy - body.ry * 0.74} angle={32} scale={scale}>
      <rect
        x='-13'
        y='-4.5'
        width='26'
        height='9'
        rx='4.5'
        fill='#f2c79b'
        stroke='#9a6a3a'
        strokeWidth='1.6'
      />
      <rect x='-4.5' y='-3' width='9' height='6' rx='1.5' fill='#e3ad78' />
      <circle cx='-8.5' cy='0' r='0.9' fill='#9a6a3a' />
      <circle cx='8.5' cy='0' r='0.9' fill='#9a6a3a' />
    </Place>
  )
}

export const Face = ({ art, look }) => {
  const beak = snoutOf(art.genome.species)?.beak
  const ownGlasses = art.genome.items.includes('glasses')

  return (
    <g>
      <SnoutUnder art={art} look={look} />
      {look.blush && <Cheeks art={art} sick={false} />}
      {look.sick && <Cheeks art={art} sick />}
      <Eyes art={art} look={look} clipId={art.ids.eye} />
      {look.brows && <Brows art={art} kind={look.brows} elder={look.elder} />}
      {!look.brows && look.elder && <Brows art={art} kind='elder' elder />}
      {look.elder && !ownGlasses && <Glasses art={art} />}
      {!beak && <Mouth art={art} kind={look.mouth} flip={look.side === 'left'} />}
      <SnoutOver art={art} look={look} />
      {look.mouth === 'thermometer' && <Thermometer art={art} side={look.side} beak={beak} />}
      {look.drool && <Drool art={art} side={look.side} />}
      <Tears art={art} kind={look.tears} />
      {look.plaster && <Plaster art={art} />}
      {look.icePack && <IcePack art={art} />}
    </g>
  )
}
