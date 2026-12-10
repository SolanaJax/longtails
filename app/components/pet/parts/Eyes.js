import { round } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'

// Eyes are drawn around (0, 0). `out` is -1 for the left eye and 1 for the right eye, so
// shapes that lean (squeezed eyes, sad lids) can mirror. Highlights stay top left on both.

const WATER = '#9ad8ff'

// A symmetric curve from (-halfWidth, y) to (halfWidth, y), bent through controlY.
const arcOf = (halfWidth, y, controlY) => [
  `M ${ round(-halfWidth) } ${ round(y) }`,
  `Q 0 ${ round(controlY) } ${ round(halfWidth) } ${ round(y) }`
].join(' ')

// Straight lines through [x, y] pairs, optionally continuing an existing path.
const pathOf = (points, start = '') => {
  const commandAt = (index) => (index === 0 && !start ? 'M' : 'L')
  const stepOf = ([x, y], index) => `${ commandAt(index) } ${ round(x) } ${ round(y) }`
  const steps = points.map(stepOf)

  return [start, ...steps].filter(Boolean).join(' ')
}

// A four point star highlight, for eyes fixed on something they want.
const sparkleOf = (r) => {
  const big = round(r * 0.36)
  const small = round(r * 0.07)

  return [
    `M 0 ${ -big }`,
    `Q ${ small } ${ -small } ${ big } 0`,
    `Q ${ small } ${ small } 0 ${ big }`,
    `Q ${ -small } ${ small } ${ -big } 0`,
    `Q ${ -small } ${ -small } 0 ${ -big }`,
    'Z'
  ].join(' ')
}

// `gaze` moves the pupil towards something, in eye radii.
const OpenEye = ({ r, colours, stroke, pupil, gaze, sparkle }) => (
  <g>
    <ellipse
      rx={r}
      ry={r * 1.12}
      fill='#ffffff'
      stroke={colours.outline}
      strokeWidth={stroke * 0.85}
    />
    <g transform={gaze ? `translate(${ round(gaze.x * r) } ${ round(gaze.y * r) })` : undefined}>
      <g className='lt-look'>
        <ellipse cy={r * 0.1} rx={r * 0.76 * pupil} ry={r * 0.86 * pupil} fill={colours.iris} />
        <ellipse
          cy={r * 0.1 + r * 0.42 * pupil}
          rx={r * 0.46 * pupil}
          ry={r * 0.25 * pupil}
          fill={colours.accent}
          opacity={0.6}
        />
        <circle cx={-r * 0.24 * pupil} cy={-r * 0.22 * pupil} r={r * 0.3 * pupil} fill='#ffffff' />
        <circle cx={r * 0.3 * pupil} cy={r * 0.38 * pupil} r={r * 0.12} fill='#ffffff' />
        {sparkle && (
          <path
            d={sparkleOf(r)}
            transform={`translate(${ round(r * 0.3) } ${ round(-r * 0.3) })`}
            fill='#ffffff'
          />
        )}
      </g>
    </g>
  </g>
)

const strokeLine = (colours, width) => ({
  fill: 'none',
  stroke: colours.outline,
  strokeWidth: width,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
})

const JoyEye = ({ r, colours, stroke }) => (
  <path
    d={arcOf(r * 0.85, r * 0.3, -r * 1.05)}
    {...strokeLine(colours, stroke * 1.6)}
  />
)

const SqueezeEye = ({ r, colours, stroke, out }) => {
  const outer = out * r * 0.8
  const inner = -out * r * 0.45

  return (
    <path
      d={pathOf([[outer, -r * 0.6], [inner, 0], [outer, r * 0.6]])}
      {...strokeLine(colours, stroke * 1.6)}
    />
  )
}

const ClosedEye = ({ r, colours, stroke, out }) => (
  <g {...strokeLine(colours, stroke * 1.4)}>
    <path d={`M ${ round(-r * 0.8) } 0 Q 0 ${ round(r * 0.75) } ${ round(r * 0.8) } 0`} />
    <path d={`M ${ round(out * r * 0.8) } 0 l ${ round(out * r * 0.28) } ${ round(-r * 0.22) }`} />
  </g>
)

// A lid edge goes from the inner corner to the outer corner of the eye.
const LIDS = {
  droopy: { inner: -0.9, outer: -0.2 },
  tired: { inner: -0.22, outer: -0.22 },
  heavy: { inner: -0.45, outer: 0.08 },
  relaxed: { inner: -0.48, outer: -0.48 }
}

const Lid = ({ r, out, kind, colours, stroke, clipId }) => {
  const { inner, outer } = LIDS[kind]
  const innerX = -out * r * 1.3
  const outerX = out * r * 1.3
  const edge = pathOf([[innerX, inner * r], [outerX, outer * r]])
  const cover = `${ pathOf([[outerX, -r * 1.4], [innerX, -r * 1.4]], edge) } Z`

  return (
    <g clipPath={`url(#${ clipId })`}>
      <path d={cover} fill={colours.body} />
      <path d={edge} {...strokeLine(colours, stroke)} />
    </g>
  )
}

const Water = ({ r, clipId }) => (
  <g clipPath={`url(#${ clipId })`}>
    <ellipse cy={r * 0.92} rx={r * 0.9} ry={r * 0.42} fill={WATER} opacity={0.9} />
  </g>
)

const Bags = ({ r, colours, stroke }) => (
  <path
    d={arcOf(r * 0.6, r * 1.32, r * 1.62)}
    fill='none'
    stroke={colours.shade}
    strokeWidth={stroke * 0.8}
    strokeLinecap='round'
  />
)

export const EyeClip = ({ id, r }) => (
  <clipPath id={id}>
    <ellipse rx={r} ry={r * 1.12} />
  </clipPath>
)

const SHUT_EYES = {
  joy: JoyEye,
  squeeze: SqueezeEye,
  closed: ClosedEye
}

const Eye = ({ x, y, out, look, art, clipId }) => {
  const { anatomy, colours, stroke } = art
  const r = anatomy.eyeR
  const Shut = SHUT_EYES[look.eyes]
  const pupil = look.eyes === 'small' ? 0.62 : 1

  return (
    <Place x={x} y={y}>
      {look.bags && <Bags r={r} colours={colours} stroke={stroke} />}
      {Shut
        ? <Shut r={r} colours={colours} stroke={stroke} out={out} />
        : (
          <g className='lt-blink'>
            <OpenEye
              r={r}
              colours={colours}
              stroke={stroke}
              pupil={pupil}
              gaze={look.gaze}
              sparkle={look.sparkle}
            />
            {look.watery && <Water r={r} clipId={clipId} />}
            {look.lid && (
              <Lid
                r={r}
                out={out}
                kind={look.lid}
                colours={colours}
                stroke={stroke}
                clipId={clipId}
              />
            )}
          </g>
        )}
    </Place>
  )
}

// `single` draws one eye in the middle, for an alien's third eye.
export const Eyes = ({ art, look, clipId, single = false }) => {
  const { body, eyeGap, eyeY } = art.anatomy

  if (single) return <Eye x={body.cx} y={eyeY} out={1} look={look} art={art} clipId={clipId} />

  return (
    <g>
      <Eye x={body.cx - eyeGap} y={eyeY} out={-1} look={look} art={art} clipId={clipId} />
      <Eye x={body.cx + eyeGap} y={eyeY} out={1} look={look} art={art} clipId={clipId} />
    </g>
  )
}
