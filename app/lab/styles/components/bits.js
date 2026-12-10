// Small pieces the vector styles (A, C and D) share: the logo disc, a thought bubble with food,
// sleep letters, a tear, sweat, drool and a thermometer. All in a 100 by 100 box.

export const ROUND_CLIP = 'lab-round'

// One clip for every round logo: it takes the size of whatever it clips.
export const RoundClip = () => (
  <clipPath id={ROUND_CLIP} clipPathUnits='objectBoundingBox'>
    <circle cx='0.5' cy='0.5' r='0.5' />
  </clipPath>
)

/**
 * The token's logo in a round frame.
 * @param {Object} props
 * @param {number} props.x
 * @param {number} props.y
 * @param {number} props.r
 * @param {string} props.href
 * @param {string} props.ring Frame colour
 * @param {number} [props.ringWidth]
 * @param {string} [props.edge] An outline round the frame
 * @param {number} [props.edgeWidth]
 */
export const LogoDisc = ({ x, y, r, href, ring, ringWidth = 1.6, edge, edgeWidth = 1.4 }) => (
  <g>
    <circle
      cx={x}
      cy={y}
      r={r + ringWidth}
      fill={ring}
      stroke={edge ?? 'none'}
      strokeWidth={edge ? edgeWidth : 0}
    />
    <image
      href={href}
      x={x - r}
      y={y - r}
      width={r * 2}
      height={r * 2}
      clipPath={`url(#${ ROUND_CLIP })`}
      preserveAspectRatio='xMidYMid slice'
    />
  </g>
)

const FOOD_DRAWINGS = {
  dog: ({ line }) => (
    <g transform='rotate(-20)' fill='#fbf3e2' stroke={line} strokeWidth='1.2'>
      <path d='M -6 -1.8 h 12 v 3.6 h -12 Z' />
      <circle cx='-6.5' cy='-2' r='2.4' />
      <circle cx='-6.5' cy='2' r='2.4' />
      <circle cx='6.5' cy='-2' r='2.4' />
      <circle cx='6.5' cy='2' r='2.4' />
      <path d='M -6 -1.8 h 12 v 3.6 h -12 Z' stroke='none' />
    </g>
  ),
  cat: ({ line }) => (
    <g fill='#9fd3f2' stroke={line} strokeWidth='1.2' strokeLinejoin='round'>
      <path d='M 4 0 L 9 -4 L 9 4 Z' />
      <ellipse cx='-1' cy='0' rx='6.5' ry='4' />
      <circle cx='-4' cy='-0.8' r='0.9' fill={line} stroke='none' />
    </g>
  ),
  frog: ({ line }) => (
    <g stroke={line} strokeWidth='1.1'>
      <ellipse cx='-3' cy='-3' rx='3' ry='4.2' fill='#ffffff' transform='rotate(-30 -3 -3)' />
      <ellipse cx='3' cy='-3' rx='3' ry='4.2' fill='#ffffff' transform='rotate(30 3 -3)' />
      <ellipse cx='0' cy='1.5' rx='3.4' ry='4.4' fill='#4a4458' />
    </g>
  ),
  bear: ({ line }) => (
    <g stroke={line} strokeWidth='1.2' strokeLinejoin='round'>
      <path d='M -6 -3 Q -7 6 0 6.5 Q 7 6 6 -3 Z' fill='#e9a443' />
      <rect x='-5' y='-6' width='10' height='3.5' rx='1.2' fill='#e9a443' />
      <path d='M -5.6 -2.4 h 11.2 q -1 3 -2.6 1 q -2 3 -3.4 0 q -2 2.6 -3.4 0 Z' fill='#ffd15c' />
    </g>
  ),
  plain: ({ line }) => (
    <g stroke={line} strokeWidth='1.2'>
      <circle r='7' fill='#f2bd55' />
      <circle r='4.6' fill='none' stroke='#fff1c4' strokeDasharray='1.6 1.6' />
      <circle cx='-2' cy='-1.6' r='1' fill='#6a4424' stroke='none' />
      <circle cx='2.4' cy='1.4' r='1' fill='#6a4424' stroke='none' />
    </g>
  )
}

/**
 * A treat for each species, drawn around (0, 0) about 18 units wide.
 * @param {{ species: string|null, line: string }} props
 */
export const FoodIcon = ({ species, line }) => {
  const Drawing = FOOD_DRAWINGS[species] ?? FOOD_DRAWINGS.plain

  return <Drawing line={line} />
}

/**
 * Hungry: a thought bubble with its favourite food, up and to the right of the head.
 * @param {Object} props
 * @param {string|null} props.species
 * @param {string} props.line
 * @param {number} [props.width] Outline width
 * @param {number} [props.x]
 * @param {number} [props.y]
 */
export const ThoughtBubble = ({ species, line, width = 1.6, x = 80, y = 20 }) => (
  <g className='lab-thought'>
    <circle cx={x - 13} cy={y + 19} r='2' fill='#ffffff' stroke={line} strokeWidth={width} />
    <circle cx={x - 8.5} cy={y + 13} r='3.2' fill='#ffffff' stroke={line} strokeWidth={width} />
    <circle cx={x} cy={y} r='11.5' fill='#ffffff' stroke={line} strokeWidth={width} />
    <g transform={`translate(${ x } ${ y })`}>
      <FoodIcon species={species} line={line} />
    </g>
  </g>
)

/**
 * Asleep: a small and a big z, drifting up.
 * @param {{ colour: string, x?: number, y?: number }} props
 */
export const Zzz = ({ colour, x = 74, y = 26 }) => (
  <g className='lab-zzz' fill={colour} fontFamily='ui-rounded, system-ui, sans-serif'>
    <text x={x} y={y} fontSize='11' fontWeight='800'>z</text>
    <text x={x + 8} y={y - 9} fontSize='15' fontWeight='800'>z</text>
  </g>
)

const DROP = 'M 0 -4.5 C 2 -1.8 3.4 0 3.4 1.8 A 3.4 3.4 0 0 1 -3.4 1.8 C -3.4 0 -2 -1.8 0 -4.5 Z'

/**
 * A blue drop: a tear, or sweat.
 * @param {{ x: number, y: number, size?: number, edge?: string, className?: string }} props
 */
export const Drop = ({ x, y, size = 1, edge = '#3f86c6', className }) => (
  <g transform={`translate(${ x } ${ y }) scale(${ size })`} className={className}>
    <path d={DROP} fill='#a9dcff' stroke={edge} strokeWidth={1.1 / size} />
    <circle cx='-1' cy='1.2' r='0.9' fill='#ffffff' />
  </g>
)

/**
 * Sick: a thermometer sticking out of the corner of the mouth.
 * @param {{ x: number, y: number, line: string, width?: number }} props
 */
export const Thermometer = ({ x, y, line, width = 1.2 }) => (
  <g transform={`translate(${ x } ${ y }) rotate(-28)`}>
    <rect
      x='-1'
      y='-1.9'
      width='16'
      height='3.8'
      rx='1.9'
      fill='#ffffff'
      stroke={line}
      strokeWidth={width}
    />
    <rect x='0' y='-0.7' width='8' height='1.4' rx='0.7' fill='#e5484d' />
    <circle cx='0.6' cy='0' r='1.9' fill='#e5484d' />
  </g>
)
