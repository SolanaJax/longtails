import { FIXED } from '@/app/components/pet/hero/ramp'
import { cellsOf } from '@/app/components/pet/hero/sprite'
import { BONE } from '@/app/components/pet/hero/things'
import { INK } from '@/app/components/pet/lib/colour'
import { foodOf } from '@/app/components/pet/pixel/props'
import { PIXEL_SPECIES } from '@/app/components/pet/pixel/species'
import { Sprite } from '@/app/components/pet/pixel/Sprite'

// One treat per kind of pet, drawn around (0, 0) in about 30 by 30 units. Every shape is drawn
// twice: once thick in ink for the outline, then filled on top, so overlapping parts of one
// treat share a single clean outline.

const OUTLINE = 2.2

// Draws `shapes` (functions that take paint props) as one outlined piece.
const Piece = ({ shapes, fill, width }) => (
  <g strokeLinejoin='round' strokeLinecap='round'>
    {shapes.map((shape, index) => (
      <g key={`edge-${ index }`}>{shape({ fill: INK, stroke: INK, strokeWidth: width * 2 })}</g>
    ))}
    {shapes.map((shape, index) => (
      <g key={`fill-${ index }`}>{shape({ fill, stroke: 'none' })}</g>
    ))}
  </g>
)

const Shine = ({ x, y, rx = 2.4, ry = 1.3, angle = -30 }) => (
  <ellipse
    cx={x}
    cy={y}
    rx={rx}
    ry={ry}
    fill='#ffffff'
    opacity='0.6'
    transform={`rotate(${ angle } ${ x } ${ y })`}
  />
)

const Bone = ({ width }) => (
  <g transform='rotate(-20)'>
    <Piece
      width={width}
      fill='#f6ecd6'
      shapes={[
        (paint) => <rect {...paint} x='-10' y='-3.6' width='20' height='7.2' rx='2' />,
        (paint) => <circle {...paint} cx='-11' cy='-3.8' r='4.4' />,
        (paint) => <circle {...paint} cx='-11' cy='3.8' r='4.4' />,
        (paint) => <circle {...paint} cx='11' cy='-3.8' r='4.4' />,
        (paint) => <circle {...paint} cx='11' cy='3.8' r='4.4' />
      ]}
    />
    <Shine x={-4} y={-1.4} rx={4} ry={1} angle={0} />
  </g>
)

const Fish = ({ width }) => (
  <g transform='rotate(-12)'>
    <Piece
      width={width}
      fill='#8ec9ef'
      shapes={[
        (paint) => <path {...paint} d='M 8 0 L 16 -7 L 15 7 Z' />,
        (paint) => <ellipse {...paint} cx='-2' cy='0' rx='12' ry='7.5' />
      ]}
    />
    <path d='M 2 -6 Q 5 0 2 6' fill='none' stroke='#4d8fbf' strokeWidth={width} />
    <circle cx='-8' cy='-1.6' r='1.8' fill={INK} />
    <Shine x={-4} y={-4} />
  </g>
)

const FLY_WINGS = {
  left: { cx: -5, cy: -8, rx: 5.5, ry: 8, transform: 'rotate(-30 -5 -8)' },
  right: { cx: 5, cy: -8, rx: 5.5, ry: 8, transform: 'rotate(30 5 -8)' }
}

const Fly = ({ width }) => (
  <g>
    <Piece
      width={width * 0.8}
      fill='#e8f6ff'
      shapes={[
        (paint) => <ellipse {...paint} {...FLY_WINGS.left} />,
        (paint) => <ellipse {...paint} {...FLY_WINGS.right} />
      ]}
    />
    <Piece
      width={width}
      fill='#3d3a4a'
      shapes={[(paint) => <ellipse {...paint} cx='0' cy='2' rx='6' ry='8' />]}
    />
    <circle cx='-2.6' cy='-3.4' r='2.2' fill='#e5484d' />
    <circle cx='2.6' cy='-3.4' r='2.2' fill='#e5484d' />
    <path d='M -4 3 h 8 M -4 7 h 8' stroke='#6d6880' strokeWidth={width * 0.7} />
  </g>
)

const HoneyPot = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#d9893b'
      shapes={[
        (paint) => <path {...paint} d='M -11 -6 Q -14 10 0 12 Q 14 10 11 -6 Z' />,
        (paint) => <rect {...paint} x='-9' y='-11' width='18' height='6' rx='2' />
      ]}
    />
    <path
      d='M -9 -7 h 18 v 3 q -2 4 -4 0 q -3 6 -5 0 q -3 3 -5 0 q -2 3 -4 0 Z'
      fill='#ffc93c'
    />
    <rect x='-6' y='0' width='12' height='7' rx='2' fill='#fff3d6' />
    <Shine x={-7} y={2} rx={1.4} ry={3} angle={10} />
  </g>
)

const Bamboo = ({ width }) => (
  <g transform='rotate(18)'>
    <Piece
      width={width}
      fill='#7fc35a'
      shapes={[
        (paint) => <rect {...paint} x='-3.5' y='-14' width='7' height='28' rx='3' />,
        (paint) => <path {...paint} d='M 3 -6 Q 14 -12 16 -4 Q 8 -2 3 -4 Z' />
      ]}
    />
    <path d='M -3.5 -4 h 7 M -3.5 6 h 7' stroke='#4c8a33' strokeWidth={width} />
    <Shine x={-1.6} y={-9} rx={0.8} ry={2.6} angle={0} />
  </g>
)

const Banana = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#ffd84a'
      shapes={[
        (paint) => <path {...paint} d='M -13 -6 Q -6 12 13 4 Q 15 2 13 0 Q -2 6 -10 -8 Z' />
      ]}
    />
    <path d='M -13 -6 l -2 -3 M 13 2 l 2 1' stroke='#6b4a1f' strokeWidth={width * 1.6} />
    <path d='M -8 -2 Q -2 6 9 3' fill='none' stroke='#e0b52c' strokeWidth={width * 0.8} />
  </g>
)

const SHRIMP = 'M -10 -6 Q 4 -14 11 -2 Q 13 8 4 11 Q 6 4 2 1 Q -4 -4 -10 -1 Z'

const Shrimp = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#ff9a7a'
      shapes={[
        (paint) => <path {...paint} d={SHRIMP} />,
        (paint) => <path {...paint} d='M 4 11 L -2 15 L 2 9 Z' />
      ]}
    />
    <path
      d='M -1 -8 q 3 4 0 8 M 5 -6 q 3 4 0 8'
      fill='none'
      stroke='#e0664a'
      strokeWidth={width * 0.8}
    />
    <circle cx='-7' cy='-4' r='1.3' fill={INK} />
    <path d='M -10 -5 q -6 -6 -2 -12' fill='none' stroke={INK} strokeWidth={width * 0.7} />
  </g>
)

const SEED = 'M 0 -8 C 5 -4 5 5 0 8 C -5 5 -5 -4 0 -8 Z'

const Seeds = ({ width }) => (
  <g>
    {[[-5, 2, -24], [6, 0, 20]].map(([x, y, angle]) => (
      <g key={x} transform={`translate(${ x } ${ y }) rotate(${ angle })`}>
        <Piece width={width} fill='#5b5148' shapes={[(paint) => <path {...paint} d={SEED} />]} />
        <path
          d='M 0 -6 V 6 M -2.4 -4 V 4 M 2.4 -4 V 4'
          stroke='#e9e1d4'
          strokeWidth={width * 0.6}
        />
      </g>
    ))}
  </g>
)

const WORM = 'M -12 4 Q -8 -6 -3 2 Q 2 10 6 0 Q 9 -6 12 -2'

const Worm = ({ width }) => (
  <g strokeLinecap='round' fill='none'>
    <path d={WORM} stroke={INK} strokeWidth={7 + width * 2} />
    <path d={WORM} stroke='#ff8fa8' strokeWidth='7' />
    <circle cx='12' cy='-2' r='1.2' fill={INK} />
    <path d='M -6 -2 v 3 M 0 3 v 3' stroke='#e26a86' strokeWidth={width * 0.7} />
  </g>
)

const APPLE = [
  'M 0 -7 C 8 -12 15 -4 12 4 C 10 11 4 13 0 10',
  'C -4 13 -10 11 -12 4 C -15 -4 -8 -12 0 -7 Z'
].join(' ')

const Apple = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#ef5350'
      shapes={[
        (paint) => <path {...paint} d={APPLE} />
      ]}
    />
    <path d='M 0 -7 q 0 -4 2 -6' fill='none' stroke='#6b4a1f' strokeWidth={width * 1.4} />
    <Piece
      width={width * 0.8}
      fill='#6cc04a'
      shapes={[(paint) => <path {...paint} d='M 2 -11 q 6 -5 9 -1 q -5 3 -9 1 Z' />]}
    />
    <Shine x={-6} y={-2} rx={1.6} ry={3} angle={20} />
  </g>
)

const Carrot = ({ width }) => (
  <g transform='rotate(-30)'>
    <Piece
      width={width * 0.8}
      fill='#5fbf4a'
      shapes={[
        (paint) => <path {...paint} d='M 0 -9 Q -6 -17 -4 -20 Q 0 -15 0 -9 Z' />,
        (paint) => <path {...paint} d='M 0 -9 Q 6 -17 4 -20 Q 0 -15 0 -9 Z' />,
        (paint) => <path {...paint} d='M 0 -9 Q 1 -19 0 -21 Q -1 -17 0 -9 Z' />
      ]}
    />
    <Piece
      width={width}
      fill='#ff8a2a'
      shapes={[(paint) => <path {...paint} d='M -6 -9 Q 0 -12 6 -9 Q 3 4 0 15 Q -3 4 -6 -9 Z' />]}
    />
    <path d='M -4 -3 h 3 M 1 2 h 3 M -2 7 h 2' stroke='#d9661a' strokeWidth={width * 0.8} />
  </g>
)

const GRAPES = [[-5, -3], [5, -3], [0, 0], [-4, 5], [4, 5], [0, 10], [0, -6]]

const grapeKey = ([x, y]) => `${ x }${ y }`

const bunchOf = (paint) => (
  <g>
    {GRAPES.map(([x, y]) => <circle key={grapeKey([x, y])} {...paint} cx={x} cy={y} r='4.4' />)}
  </g>
)

const GrapeShine = ([x, y]) => (
  <circle key={grapeKey([x, y])} cx={x - 1.4} cy={y - 1.4} r='1.1' fill='#ffffff' opacity='0.5' />
)

const Grapes = ({ width }) => (
  <g>
    <Piece width={width} fill='#8e5bd6' shapes={[bunchOf]} />
    {GRAPES.map(GrapeShine)}
    <path d='M 0 -10 q 1 -4 4 -5' fill='none' stroke='#6b4a1f' strokeWidth={width * 1.4} />
    <Piece
      width={width * 0.8}
      fill='#6cc04a'
      shapes={[(paint) => <path {...paint} d='M 2 -12 q 7 -4 9 1 q -5 2 -9 -1 Z' />]}
    />
  </g>
)

const CHILI = 'M -12 -2 Q -4 -6 8 -4 Q 14 -3 12 2 Q 4 6 -4 4 Q -10 8 -14 4 Q -10 2 -12 -2 Z'
const CHILI_STEM = 'M 8 -5 Q 13 -7 14 -2 Q 13 2 10 2 Z M 13 -4 q 3 -3 5 -4'

const Chili = ({ width }) => (
  <g transform='rotate(-24)'>
    <Piece
      width={width}
      fill='#e8352f'
      shapes={[(paint) => <path {...paint} d={CHILI} />]}
    />
    <Piece
      width={width}
      fill='#5fbf4a'
      shapes={[(paint) => <path {...paint} d={CHILI_STEM} />]}
    />
    <Shine x={-2} y={-2.4} rx={4} ry={0.9} angle={-6} />
  </g>
)

const SHEAF = [
  'M -13 -12 Q 0 -16 13 -12 Q 4 -4 5 0 Q 4 4 13 12',
  'Q 0 15 -13 12 Q -4 4 -5 0 Q -4 -4 -13 -12 Z'
].join(' ')

const STRAWS = 'M -2 -2 L -8 -12 M 2 -2 L 8 -12 M 0 -2 V -13 M -2 2 L -8 12 M 2 2 L 8 12 M 0 2 V 13'

// A sheaf of hay, tied in the middle.
const Hay = ({ width }) => (
  <g>
    <Piece width={width} fill='#f2cf62' shapes={[(paint) => <path {...paint} d={SHEAF} />]} />
    <path d={STRAWS} stroke='#c99a2e' strokeWidth={width * 0.7} strokeLinecap='round' />
    <rect
      x='-6.5'
      y='-2.4'
      width='13'
      height='4.8'
      rx='1.6'
      fill='#d9473f'
      stroke={INK}
      strokeWidth={width * 0.8}
    />
  </g>
)

const Battery = ({ width }) => (
  <g transform='rotate(-16)'>
    <Piece
      width={width}
      fill='#3d3a4a'
      shapes={[(paint) => <rect {...paint} x='-3.5' y='-15' width='7' height='5' rx='1.4' />]}
    />
    <Piece
      width={width}
      fill='#49c27a'
      shapes={[(paint) => <rect {...paint} x='-8' y='-11' width='16' height='24' rx='3' />]}
    />
    <rect x='-8' y='-11' width='16' height='7' fill='#3d3a4a' />
    <path d='M 1.5 -1 L -3 5 H 0.5 L -1.5 11 L 3.5 3.5 H 0 L 2 -1 Z' fill='#ffe066' />
    <Shine x={-5} y={0} rx={0.9} ry={4} angle={0} />
  </g>
)

const SPRINKLES = [[-7, -4, 30], [-1, -8, -20], [6, -5, 60], [8, 2, 0], [-8, 3, -50]]

const Donut = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#e7a05a'
      shapes={[(paint) => <circle {...paint} cx='0' cy='0' r='13' />]}
    />
    <path
      d='M -11 -2 Q -12 -12 0 -12 Q 12 -12 11 -1 Q 9 4 6 1 Q 3 6 0 2 Q -3 6 -6 1 Q -9 4 -11 -2 Z'
      fill='#b98cf5'
    />
    {SPRINKLES.map(([x, y, angle], index) => (
      <rect
        key={x}
        x={x - 1.6}
        y={y - 0.6}
        width='3.2'
        height='1.2'
        rx='0.6'
        fill={['#5ee0c2', '#ffe066', '#ff7aa8'][index % 3]}
        transform={`rotate(${ angle } ${ x } ${ y })`}
      />
    ))}
    <circle cx='0' cy='0' r='4' fill='#e7a05a' stroke={INK} strokeWidth={width} />
  </g>
)

const CHIPS = [[-5, -4], [4, -6], [6, 3], [-3, 5], [0, -1]]

// The default treat: a round cookie with a gold rim, like a coin.
const Cookie = ({ width }) => (
  <g>
    <Piece
      width={width}
      fill='#f2b94a'
      shapes={[(paint) => <circle {...paint} cx='0' cy='0' r='13' />]}
    />
    <circle cx='0' cy='0' r='9.6' fill='#e3a43a' />
    <circle
      cx='0'
      cy='0'
      r='9.6'
      fill='none'
      stroke='#fff0b8'
      strokeWidth={width * 0.7}
      strokeDasharray='2 2.4'
    />
    {CHIPS.map(([x, y]) => <circle key={`${ x }${ y }`} cx={x} cy={y} r='1.9' fill='#5a3820' />)}
    <Shine x={-6} y={-8} rx={3} ry={1.2} />
  </g>
)

// Each species' treat, with the colour of its crumbs. A plain pet gets the coin cookie.
export const FOODS = {
  dog: { Shape: Bone, name: 'bone', crumb: '#e8d6ae' },
  cat: { Shape: Fish, name: 'fish', crumb: '#8ec9ef' },
  frog: { Shape: Fly, name: 'fly', crumb: '#6d6880' },
  bear: { Shape: HoneyPot, name: 'pot of honey', crumb: '#ffc93c' },
  panda: { Shape: Bamboo, name: 'bamboo shoot', crumb: '#7fc35a' },
  monkey: { Shape: Banana, name: 'banana', crumb: '#ffe9a8' },
  penguin: { Shape: Shrimp, name: 'shrimp', crumb: '#ff9a7a' },
  bird: { Shape: Seeds, name: 'handful of seeds', crumb: '#8a7d70' },
  fish: { Shape: Worm, name: 'worm', crumb: '#ff8fa8' },
  pig: { Shape: Apple, name: 'apple', crumb: '#fff1c9' },
  bunny: { Shape: Carrot, name: 'carrot', crumb: '#ff8a2a' },
  fox: { Shape: Grapes, name: 'bunch of grapes', crumb: '#8e5bd6' },
  dragon: { Shape: Chili, name: 'chili', crumb: '#e8352f' },
  bull: { Shape: Hay, name: 'bundle of hay', crumb: '#f2cf62' },
  robot: { Shape: Battery, name: 'battery', crumb: '#ffe066' },
  alien: { Shape: Donut, name: 'space donut', crumb: '#b98cf5' },
  plain: { Shape: Cookie, name: 'coin cookie', crumb: '#e3a43a' }
}

const foodRowOf = (species) => FOODS[species] ?? FOODS.plain

// What the treat is called, for words like "Feed it a bone".
export const foodNameOf = (species) => foodRowOf(species).name

export const crumbColourOf = (species) => foodRowOf(species).crumb

export const FOOD_NAMES = Object.keys(FOODS)

/**
 * The treat inside a pet's SVG, around (0, 0). `scale` 1 is about 30 units across.
 * @param {Object} props
 * @param {string|null} [props.species]
 * @param {number} [props.scale]
 */
export const FoodShape = ({ species, scale = 1 }) => {
  const { Shape } = foodRowOf(species)

  return (
    <g transform={`scale(${ scale })`}>
      <Shape width={OUTLINE / Math.max(scale, 0.5)} />
    </g>
  )
}

// The pixel treat for a species; a plain pet's coin cookie for anything else.
const pixelFoodOf = (species) => (PIXEL_SPECIES[species] ?? PIXEL_SPECIES.plain).food

// The hand-drawn pets eat their own hand-drawn treat.
const HERO_FOODS = { dog: BONE }

/**
 * One treat on its own, for the feed screen: "this is what you are about to feed it".
 * @param {Object} props
 * @param {string|null} [props.species] A species from pet/kind.js. Missing or null: a cookie
 * @param {number} [props.size] Pixels. Default 48
 * @param {string} [props.className]
 */
export const Food = ({ species = null, size = 48, className }) => {
  const hero = HERO_FOODS[species]

  const cells = hero
    ? cellsOf(hero)
    : foodOf(pixelFoodOf(species), { x: 0, y: 0 })

  return (
    <Sprite
      cells={cells}
      colours={hero ? FIXED : undefined}
      width={size}
      height={size}
      label={`A ${ foodNameOf(species) }`}
      className={className}
    />
  )
}
