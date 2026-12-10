import { mixHex } from '@/app/components/pet/lib/colour'
import { round } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// Things a token's name puts on its pet: dogwifhat gets a hat. Every item fits every species.
// Hats and crowns are drawn around the top of the head at (0, 0), sized for an average body.

const GOLD = '#f6c945'
const GOLD_EDGE = '#8a5a12'
const FRAME = '#2b2233'
const AVERAGE_RX = 54

const sizeOf = (anatomy) => anatomy.body.rx / AVERAGE_RX

// A frog's eyes sit on top of its head, so a hat there is smaller and sits between them.
const headSpotOf = (art, top) => {
  const { anatomy, genome } = art
  const between = (genome.look?.eyes?.lift ?? 0) > 0.3
  const size = sizeOf(anatomy) * (between ? 0.62 : 1)

  return {
    x: anatomy.body.cx,
    y: (top ?? anatomy.body.cy - anatomy.body.ry) + 12 * size,
    size
  }
}

const KNIT_LINES = [-24, -12, 0, 12, 24]
const HAT_DOME = 'M -36 -2 C -38 -30 -20 -44 0 -44 C 20 -44 38 -30 36 -2 Z'

// A soft knitted beanie with a pom-pom.
const Hat = ({ art, top }) => {
  const { colours, stroke } = art
  const spot = headSpotOf(art, top)
  const edge = { stroke: colours.outline, strokeWidth: stroke / spot.size, strokeLinejoin: 'round' }
  const knit = mixHex(colours.collar, colours.outline, 0.35)
  const band = mixHex(colours.collar, '#ffffff', 0.25)

  return (
    <Place x={spot.x} y={spot.y} scale={spot.size} angle={-6}>
      <circle {...edge} cx='0' cy='-44' r='8.5' fill={colours.collar} />
      <path {...edge} d={HAT_DOME} fill={colours.collar} />
      <g stroke={knit} strokeWidth={1.8} strokeLinecap='round'>
        {KNIT_LINES.map((x) => (
          <path key={x} d={`M ${ x } -6 Q ${ x * 0.9 } -24 ${ x * 0.6 } -38`} fill='none' />
        ))}
      </g>
      <rect {...edge} x='-39' y='-10' width='78' height='14' rx='7' fill={band} />
    </Place>
  )
}

// A small gold crown with three gems.
const Crown = ({ art, top }) => {
  const { colours, stroke } = art
  const spot = headSpotOf(art, top)
  const edge = { stroke: colours.outline, strokeWidth: stroke / spot.size, strokeLinejoin: 'round' }

  return (
    <Place x={spot.x + 3 * spot.size} y={spot.y - 4 * spot.size} scale={spot.size} angle={7}>
      <path {...edge} d='M -26 2 L -30 -30 L -14 -15 L 0 -36 L 14 -15 L 30 -30 L 26 2 Z' fill={GOLD} />
      <path d='M -24 -6 L 24 -6' stroke={GOLD_EDGE} strokeWidth={1.6} strokeLinecap='round' />
      <circle cx='-30' cy='-31' r='3.6' fill={GOLD} {...edge} />
      <circle cx='0' cy='-37' r='3.6' fill={GOLD} {...edge} />
      <circle cx='30' cy='-31' r='3.6' fill={GOLD} {...edge} />
      <circle cx='-13' cy='-2' r='3.4' fill={colours.accent} stroke={GOLD_EDGE} strokeWidth={1.2} />
      <circle cx='0' cy='-2' r='3.8' fill='#e5484d' stroke={GOLD_EDGE} strokeWidth={1.2} />
      <circle cx='13' cy='-2' r='3.4' fill={colours.accent} stroke={GOLD_EDGE} strokeWidth={1.2} />
    </Place>
  )
}

// Round dark frames over both eyes.
const Specs = ({ art }) => {
  const { anatomy, stroke } = art
  const { body, eyeGap, eyeY, eyeR } = anatomy
  const r = eyeR * 1.34
  const width = stroke * 1.15
  const bridge = [
    `M ${ round(body.cx - eyeGap + r) } ${ round(eyeY - 1) }`,
    `Q ${ body.cx } ${ round(eyeY - r * 0.45) } ${ round(body.cx + eyeGap - r) } ${ round(eyeY - 1) }`
  ].join(' ')

  return (
    <g fill='none' stroke={FRAME} strokeWidth={width} strokeLinecap='round'>
      <circle cx={body.cx - eyeGap} cy={eyeY} r={r} fill='#ffffff' fillOpacity='0.18' />
      <circle cx={body.cx + eyeGap} cy={eyeY} r={r} fill='#ffffff' fillOpacity='0.18' />
      <path d={bridge} />
      <path d={`M ${ round(body.cx - eyeGap - r) } ${ round(eyeY - 2) } l ${ round(-r * 0.5) } -3`} />
      <path d={`M ${ round(body.cx + eyeGap + r) } ${ round(eyeY - 2) } l ${ round(r * 0.5) } -3`} />
    </g>
  )
}

/**
 * The items on the head (hat, crown). `top` is the top of the head when it is not the body's,
 * like the egg's lifted shell cap.
 */
export const HeadItems = ({ art, top }) => {
  const { items } = art.genome

  return (
    <g>
      {items.includes('hat') && <Hat art={art} top={top} />}
      {items.includes('crown') && !items.includes('hat') && <Crown art={art} top={top} />}
    </g>
  )
}

export const FaceItems = ({ art }) => {
  if (!art.genome.items.includes('glasses')) return null

  return <Specs art={art} />
}

// How much higher signs over the head (halo, Zzz) float when the pet wears something there.
export const headItemRoom = (genome) => {
  const items = genome.items ?? []
  const onHead = items.includes('hat') || items.includes('crown')

  return onHead ? 30 : 0
}

const WING = 'M 0 0 C 6 -16 20 -30 38 -32 C 33 -24 35 -16 40 -10 C 32 -12 26 -8 24 -1 C 18 -6 11 -4 6 4 Z'

// A dragon's small wings, behind its shoulders.
export const Wings = ({ art }) => {
  if (!art.genome.look?.wings) return null

  const { anatomy, colours, stroke } = art
  const { body, scale } = anatomy
  const y = body.cy - body.ry * 0.18
  const x = body.rx * 0.66
  const paint = {
    fill: colours.accent,
    stroke: colours.outline,
    strokeWidth: stroke / scale,
    strokeLinejoin: 'round'
  }

  return (
    <g className='lt-wings'>
      <Place x={body.cx - x} y={y} scale={scale} flip>
        <path {...paint} d={WING} />
      </Place>
      <Place x={body.cx + x} y={y} scale={scale}>
        <path {...paint} d={WING} />
      </Place>
    </g>
  )
}
