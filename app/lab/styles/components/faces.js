import { Drop, Thermometer } from '@/app/lab/styles/components/bits'

// The faces the vector styles (A, C and D) share, in a 100 by 100 box: eyes, brows, mouth, blush
// and the little extras for each mood.

const MIRROR = 'translate(100 0) scale(-1 1)'

export const Pair = ({ children }) => (
  <g>
    {children}
    <g transform={MIRROR}>{children}</g>
  </g>
)

const OpenEye = ({ palette, sparkle, look }) => (
  <g className='lab-blink'>
    <ellipse rx='4.2' ry='5.2' cy={look} fill={palette.ink} />
    <circle cx='-1.4' cy={look - 2} r='1.6' fill='#ffffff' />
    {sparkle && <circle cx='1.6' cy={look + 1.8} r='0.9' fill='#ffffff' />}
  </g>
)

const ClosedEye = ({ palette }) => (
  <path
    d='M -4.4 0 Q 0 3.6 4.4 0'
    fill='none'
    stroke={palette.ink}
    strokeWidth='2.2'
    strokeLinecap='round'
  />
)

const TiredEye = ({ palette }) => (
  <g>
    <path d='M -4.4 0 A 4.4 4.8 0 0 0 4.4 0 Z' fill={palette.ink} />
    <path d='M -5 0 H 5' stroke={palette.ink} strokeWidth='1.8' strokeLinecap='round' />
  </g>
)

const EYES = {
  happy: (props) => <OpenEye {...props} look={0} />,
  sad: (props) => <OpenEye {...props} look={1} />,
  asleep: ClosedEye,
  hungry: (props) => <OpenEye {...props} look={-0.6} sparkle />,
  sick: TiredEye
}

const SadBrows = ({ palette, face }) => (
  <Pair>
    <path
      d={`M ${ 50 - face.gap - 5 } ${ face.eyeY - 8 } L ${ 50 - face.gap + 3 } ${ face.eyeY - 10.5 }`}
      stroke={palette.ink}
      strokeWidth='1.8'
      strokeLinecap='round'
    />
  </Pair>
)

const stroke = (palette, width = 1.8) => ({
  fill: 'none',
  stroke: palette.ink,
  strokeWidth: width,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
})

const WAVY_MOUTH = 'M -5 1 q 1.25 -1.6 2.5 0 t 2.5 0 t 2.5 0 t 2.5 0'

const OPEN_MOUTH = 'M -4.2 -0.5 Q 0 6 4.2 -0.5 Z'

const MOUTHS = {
  happy: ({ palette, kind }) => (
    kind === 'cat'
      ? <path d='M -5 0 Q -2.5 3 0 0 Q 2.5 3 5 0' {...stroke(palette)} />
      : (
        <g>
          <path d={OPEN_MOUTH} fill={palette.ink} />
          <path d='M -2.4 2.6 Q 0 1 2.4 2.6 Q 0 4.6 -2.4 2.6 Z' fill='#ff8a9a' />
        </g>
      )
  ),
  sad: ({ palette }) => <path d='M -3.6 2 Q 0 -1.2 3.6 2' {...stroke(palette)} />,
  asleep: ({ palette }) => <ellipse cy='1' rx='1.6' ry='1.9' fill={palette.ink} />,
  hungry: ({ palette }) => (
    <g>
      <path d={OPEN_MOUTH} fill={palette.ink} />
      <path d='M 0.6 2 Q 1 7 3.6 6.6 Q 5.4 6 4.2 1 Z' fill='#ff8a9a' />
    </g>
  ),
  sick: ({ palette }) => <path d={WAVY_MOUTH} {...stroke(palette, 1.6)} />
}

const WIDE_MOUTHS = {
  happy: ({ palette }) => <path d='M -12 -1 Q 0 9 12 -1' {...stroke(palette, 2)} />,
  sad: ({ palette }) => <path d='M -9 3 Q 0 -2 9 3' {...stroke(palette, 2)} />
}

const Mouth = ({ palette, mood, kind }) => {
  const Shape = (kind === 'wide' && WIDE_MOUTHS[mood]) || MOUTHS[mood]

  return <Shape palette={palette} kind={kind} />
}

const BLUSHING = ['happy', 'asleep', 'hungry']

/**
 * A face in any of the study moods, for the vector styles.
 * @param {Object} props
 * @param {Object} props.look
 * @param {string} [props.mouth] 'cat' or 'wide' for those mouths
 * @param {{ eyeY: number, gap: number, mouthY: number, blushY: number, blushGap: number,
 *   eye?: number, sweat?: number[] }} props.face Where things sit; `eye` scales the eyes
 */
export const Face = ({ look, mouth, face }) => {
  const { palette, mood } = look
  const Eye = EYES[mood]
  const eye = face.eye ?? 1
  const [sweatX, sweatY] = face.sweat ?? [80, 44]

  return (
    <g>
      {BLUSHING.includes(mood) && (
        <Pair>
          <ellipse
            cx={50 - face.blushGap}
            cy={face.blushY}
            rx='5.5'
            ry='3.2'
            fill={palette.blush}
            opacity='0.55'
          />
        </Pair>
      )}
      <g transform={`translate(${ 50 - face.gap } ${ face.eyeY }) scale(${ eye })`}>
        <Eye palette={palette} />
      </g>
      <g transform={`translate(${ 50 + face.gap } ${ face.eyeY }) scale(${ eye })`}>
        <Eye palette={palette} />
      </g>
      {mood === 'sad' && <SadBrows palette={palette} face={face} />}
      <g transform={`translate(50 ${ face.mouthY })`}>
        <Mouth palette={palette} mood={mood} kind={mouth} />
      </g>
      {mood === 'sad' && <Drop x={50 - face.gap - 3} y={face.eyeY + 10} size={0.9} className='lab-tear' />}
      {mood === 'hungry' && <Drop x={54} y={face.mouthY + 7} size={0.6} className='lab-drool' />}
      {mood === 'sick' && <Thermometer x={53} y={face.mouthY + 1} line={palette.line} />}
      {mood === 'sick' && <Drop x={sweatX} y={sweatY} size={1} />}
    </g>
  )
}

