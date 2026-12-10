import { INK } from '@/app/components/pet/lib/colour'
import { grow, round } from '@/app/components/pet/lib/geometry'
import { Place } from '@/app/components/pet/parts/Pivot'
import { BowlShape } from '@/app/components/pet/props/Bowl'
import { crumbColourOf, FoodShape } from '@/app/components/pet/props/Food'
import { GiftShape } from '@/app/components/pet/props/Gift'

// The things on the floor next to a pet (its bowl and a gift), and the eating animation.

const BOWL_LEVELS = {
  hungry: 'empty',
  sick: 'full'
}

const BowlAt = ({ art, slot, appetite }) => (
  <Place x={slot.x} y={art.anatomy.floor}>
    <BowlShape level={BOWL_LEVELS[appetite] ?? 'some'} stroke={art.stroke} />
  </Place>
)

// The bowl stands at its feet, in front, so we can see how full it is.
export const FloorBowl = ({ art, pose }) => {
  const { bowl } = pose.floor
  if (!bowl) return null

  return <BowlAt art={art} slot={bowl} appetite={pose.appetite} />
}

const GIFT_SIZE = 1.15

// The gift stands in front, where we can see it.
export const FloorGift = ({ art, pose }) => {
  const { gift } = pose.floor
  if (!gift) return null

  return (
    <Place x={gift.x} y={art.anatomy.floor} scale={GIFT_SIZE}>
      <GiftShape colour={art.colours.accent} stroke={art.stroke / GIFT_SIZE} />
    </Place>
  )
}

// Where each piece of food flies in from, relative to the mouth.
const BITES_FROM = [
  { x: 74, y: -46 },
  { x: -74, y: -40 },
  { x: 66, y: -78 }
]

// The start of a piece's flight, read by the lt-bite keyframes.
const flightOf = ({ x, y }) => ({ '--lt-from-x': `${ x }px`, '--lt-from-y': `${ y }px` })

// Crumbs fly off to these spots while it chews. A few more stay on its chin afterwards.
const CRUMBS = [
  { x: 13, y: 7 },
  { x: -12, y: 9 },
  { x: 22, y: -4 },
  { x: -21, y: -2 },
  { x: 17, y: 16 },
  { x: -16, y: 18 }
]

const CHIN_CRUMBS = [
  { x: 10, y: 9, r: 2.2 },
  { x: -8, y: 11, r: 1.8 },
  { x: 2, y: 14, r: 1.5 }
]

const Crumb = ({ x, y, r, colour, className, hidden }) => (
  <circle
    cx={x}
    cy={y}
    r={r}
    fill={colour}
    stroke={INK}
    strokeWidth='0.7'
    className={className}
    opacity={hidden ? 0 : undefined}
  />
)

const YUMS = [
  { x: -0.95, y: -0.2, size: 1.4 },
  { x: 0.95, y: -0.4, size: 1.1 },
  { x: 0.78, y: 0.4, size: 0.9 }
]

const YUM_STAR = 'M 0 -7 Q 1.2 -1.2 7 0 Q 1.2 1.2 0 7 Q -1.2 1.2 -7 0 Q -1.2 -1.2 0 -7 Z'

/**
 * The meal: food flies into the mouth, crumbs fly off, then sparkles. Drawn over the pet and
 * keyed by the meal's key so it plays again on every feed. Parts that only exist in the moving
 * version start hidden, so a still image (or reduced motion) shows the "just ate" pose: crumbs on
 * the chin and sparkles round the head.
 */
export const Eating = ({ art, meal }) => {
  const { anatomy, genome } = art
  const { body, mouthY, eyeY, scale } = anatomy
  const mouthSize = grow(scale, 0.6) * anatomy.face
  const crumb = crumbColourOf(genome.species)
  const foodScale = round(meal.scale * 0.85 * grow(scale, 0.8) * 100) / 100
  const chin = CHIN_CRUMBS.slice(0, meal.pieces === 1 ? 2 : 3)

  return (
    <g className='lt-eating-layer'>
      <Place x={body.cx} y={mouthY} scale={mouthSize}>
        {chin.map((spot) => (
          <Crumb key={spot.x} {...spot} colour={crumb} className='lt-chin-crumb' />
        ))}
        {CRUMBS.slice(0, meal.crumbs).map((spot, index) => (
          <g key={spot.x} style={{ '--lt-to-x': `${ spot.x }px`, '--lt-to-y': `${ spot.y }px` }}>
            <Crumb
              x={0}
              y={0}
              r={1.5}
              colour={crumb}
              className={`lt-crumb lt-crumb-${ index }`}
              hidden
            />
          </g>
        ))}
      </Place>
      {meal.timeline.bites.map((_, index) => (
        <Place key={index} x={body.cx} y={mouthY}>
          <g
            className={`lt-bite lt-bite-${ index }`}
            opacity='0'
            style={flightOf(BITES_FROM[index])}
          >
            <FoodShape species={genome.species} scale={foodScale} />
          </g>
        </Place>
      ))}
      {YUMS.slice(0, meal.pieces).map((yum, index) => (
        <Place
          key={yum.x}
          x={body.cx + yum.x * body.rx}
          y={eyeY + yum.y * body.ry}
          scale={yum.size * grow(scale, 0.5)}
        >
          <path
            className={`lt-yum lt-yum-${ index }`}
            d={YUM_STAR}
            fill='#ffd84a'
            stroke='#b7860b'
            strokeWidth='1.2'
            strokeLinejoin='round'
          />
        </Place>
      ))}
    </g>
  )
}
