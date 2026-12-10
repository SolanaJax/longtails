import { INK, hexToHsl, hslToHex } from '@/app/components/pet/lib/colour'
import { Place } from '@/app/components/pet/parts/Pivot'

// Crowd: small longtail friends gathering round, one per new group of holders.

const HUE_STEPS = [75, 160, 235]

const Friend = ({ x, y, size, colour, flip, index }) => (
  <Place x={x} y={y} scale={size} flip={flip}>
    <g
      className={`lt-friend lt-friend-${ index }`}
      stroke={INK}
      strokeWidth={2 / size}
      strokeLinejoin='round'
    >
      <path d='M -9 -8 q -10 -2 -9 -12 q 4 2 3 6' fill={colour} />
      <path d='M -8 -18 l 1 -9 l 6 6 Z M 8 -18 l -1 -9 l -6 6 Z' fill={colour} />
      <ellipse cx='0' cy='-11' rx='12' ry='11' fill={colour} />
      <circle cx='-4' cy='-13' r='2' fill={INK} stroke='none' />
      <circle cx='4' cy='-13' r='2' fill={INK} stroke='none' />
      <path d='M -2.5 -8.5 q 2.5 2.5 5 0' fill='none' />
      <ellipse cx='-7.5' cy='-9' rx='2.2' ry='1.3' fill='#ff7a93' stroke='none' opacity='0.6' />
      <ellipse cx='7.5' cy='-9' rx='2.2' ry='1.3' fill='#ff7a93' stroke='none' opacity='0.6' />
    </g>
  </Place>
)

// Friends keep to the left when the suitcase takes the right side of the floor.
const PACKING_SLOTS = [
  { x: 20, size: 1.25, flip: false },
  { x: 48, size: 0.95, flip: false }
]

const OPEN_SLOTS = [
  { x: 20, size: 1.25, flip: false },
  { x: 182, size: 1.2, flip: true },
  { x: 50, size: 0.9, flip: false }
]

const slotsFor = (packing) => (packing ? PACKING_SLOTS : OPEN_SLOTS)

// A friend steps aside for the bowl or a gift standing on its spot.
const ROOM = 20

// `taken` lists the x of things already on the floor.
export const Friends = ({ art, packing, taken = [] }) => {
  const body = hexToHsl(art.colours.body)
  const isFree = (slot) => taken.every((x) => Math.abs(x - slot.x) >= ROOM)

  return (
    <g>
      {slotsFor(packing).filter(isFree).map((slot, index) => (
        <Friend
          key={slot.x}
          x={slot.x}
          y={art.anatomy.floor}
          size={slot.size}
          flip={slot.flip}
          colour={hslToHex({ h: body.h + HUE_STEPS[index], s: 0.55, l: 0.7 })}
          index={index}
        />
      ))}
    </g>
  )
}
