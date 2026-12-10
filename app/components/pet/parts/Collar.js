import { grow, round } from '@/app/components/pet/lib/geometry'

const GOLD = '#f6c945'
const GOLD_EDGE = '#8a5a12'

// The collar band curves with the body. It is clipped to the body by the caller.
export const CollarBand = ({ art, back = false }) => {
  const { anatomy, colours, stroke } = art
  const { body, collarY, collarHalf, scale } = anatomy
  const sag = back ? -5 : 6
  const width = 4.6 * grow(scale, 0.7)

  const d = [
    `M ${ round(body.cx - collarHalf - 4) } ${ round(collarY - 2) }`,
    `Q ${ round(body.cx) } ${ round(collarY + sag) }`,
    `${ round(body.cx + collarHalf + 4) } ${ round(collarY - 2) }`
  ].join(' ')

  return (
    <g fill='none'>
      <path d={d} stroke={colours.outline} strokeWidth={width + stroke * 2} />
      <path d={d} stroke={colours.collar} strokeWidth={width} />
    </g>
  )
}

// How much of the medallion is logo. A big badge has a thinner gold rim.
const innerShareOf = (anatomy) => anatomy.tagInner ?? 0.74

export const tagCentreOf = (anatomy) => ({
  x: anatomy.body.cx,
  y: anatomy.tagY ?? anatomy.collarY + 4 + anatomy.tagR
})

// Font size for one, two or three letters, as a share of the tag's radius.
const INITIALS_SIZES = [1.15, 1.15, 0.86, 0.66]

const initialsOf = (symbol) => String(symbol || '').replace(/[^a-z0-9]/gi, '').slice(0, 3)

const Initials = ({ x, y, r, symbol }) => {
  const text = initialsOf(symbol).toUpperCase()

  if (!text) return null

  const fontSize = r * INITIALS_SIZES[text.length]

  return (
    <text
      x={round(x)}
      y={round(y + fontSize * 0.36)}
      textAnchor='middle'
      fontSize={round(fontSize)}
      fontWeight='800'
      fontFamily='ui-rounded, system-ui, sans-serif'
      fill='#ffffff'
    >
      {text}
    </text>
  )
}

const shineOf = (x, y, r) => [
  `M ${ round(x - r * 0.55) } ${ round(y - r * 0.5) }`,
  `a ${ round(r * 0.7) } ${ round(r * 0.7) } 0 0 1 ${ round(r * 0.5) } ${ round(-r * 0.28) }`
].join(' ')

// A gold medallion with the token's logo, or its symbol when there is no logo.
export const Tag = ({ art, clipId, imageUrl, symbol, faded = false, loop = true }) => {
  const { anatomy, colours, stroke } = art
  const { x, y } = tagCentreOf(anatomy)
  const r = anatomy.tagR
  const inner = r * innerShareOf(anatomy)

  return (
    <g opacity={faded ? 0.55 : 1}>
      {loop && (
        <circle
          cx={x}
          cy={anatomy.collarY + 3}
          r={2.6}
          fill='none'
          stroke={GOLD_EDGE}
          strokeWidth={1.6}
        />
      )}
      <circle cx={x} cy={y} r={r} fill={GOLD} stroke={colours.outline} strokeWidth={stroke * 0.8} />
      <circle cx={x} cy={y} r={inner} fill={colours.accentDark} />
      {imageUrl
        ? (
          <image
            href={imageUrl}
            x={round(x - inner)}
            y={round(y - inner)}
            width={round(inner * 2)}
            height={round(inner * 2)}
            clipPath={`url(#${ clipId })`}
            preserveAspectRatio='xMidYMid slice'
            style={faded ? { filter: 'grayscale(1)' } : undefined}
          />
        )
        : <Initials x={x} y={y} r={inner} symbol={symbol} />}
      <circle
        cx={x}
        cy={y}
        r={inner}
        fill='none'
        stroke={GOLD_EDGE}
        strokeWidth={0.9}
        opacity={0.6}
      />
      <path
        d={shineOf(x, y, r)}
        fill='none'
        stroke='#fff6cf'
        strokeWidth={1.4}
        strokeLinecap='round'
      />
    </g>
  )
}

export const TagClip = ({ id, anatomy }) => {
  const { x, y } = tagCentreOf(anatomy)

  return (
    <clipPath id={id}>
      <circle cx={x} cy={y} r={anatomy.tagR * innerShareOf(anatomy)} />
    </clipPath>
  )
}

// Seen from behind, the collar ends in a little bow.
export const Bow = ({ art }) => {
  const { anatomy, colours, stroke } = art
  const x = anatomy.body.cx
  const y = anatomy.collarY - 4
  const s = grow(anatomy.scale, 0.7)

  return (
    <g
      fill={colours.collar}
      stroke={colours.outline}
      strokeWidth={stroke * 0.8}
      strokeLinejoin='round'
    >
      <path d={`M ${ x } ${ y } l ${ -12 * s } ${ -7 * s } l 0 ${ 14 * s } Z`} />
      <path d={`M ${ x } ${ y } l ${ 12 * s } ${ -7 * s } l 0 ${ 14 * s } Z`} />
      <circle cx={x} cy={y} r={3.6 * s} />
    </g>
  )
}
