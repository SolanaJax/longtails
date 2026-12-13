import { useMemo } from 'react'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { SETS, travelOf, tripOf } from '@/app/components/pet/sprite/motion'
import { PetArt } from '@/app/components/pet/sprite/PetArt'
import { actorOf } from '@/app/components/pet/sprite/scene'

const RESIDENTS = [
  'dog', 'bird', 'cat', 'penguin', 'pig', 'monkey', 'bunny', 'plain', 'frog', 'fox',
  'panda', 'dragon', 'robot', 'alien', 'bear', 'fish', 'bull', 'dog', 'cat', 'plain'
]

const residentOf = (kind, i) => {
  const coin = COINS[(i * 7 + Math.floor(i / 5)) % 3]
  const state = { ...stateOf(kind, coin), seed: 107 + i * 19 }
  const props = { state, wear: i % 2 ? coin.wear : null }

  return {
    kind, stops: SETS[kind].stops,
    rest: actorOf(props),
    walk: actorOf({ ...props, travel: true }),
    turn: actorOf({ ...props, action: 'turn' })
  }
}

const Resident = ({ pet, index, tick, unit, span, cols, busy }) => {
  const { stops, rest, walk, turn } = pet
  const width = Math.max(span + unit * 10, (44 + stops.at(-1)) * unit)
  const { ticks, length } = tripOf(stops, width, unit)
  const wait = busy ? 0 : 13 + index % 12
  const local = (tick + 17 * index) % (2 * (ticks + wait))
  const step = local % (ticks + wait)
  const still = step >= ticks
  const t = Math.min(step, ticks - 1) + (local >= ticks + wait ? ticks : 0)
  const travel = travelOf(stops, t, width, unit)
  const actor = still ? rest : travel.turn ? turn : walk
  const row = Math.floor(index / cols)
  const center = (index % cols + 0.5) * span + 6 * unit
  const room = (22 + length / 2) * unit
  const limit = cols * span + 12 * unit - room
  const x = Math.min(limit, Math.max(room, center)) + travel.x - width / 2
  const y = row * 42 + (index * 7 % 9)

  return (
    <div style={{ left: Math.round(x) - 22 * unit, top: y * unit }}>
      <PetArt
        actor={actor}
        size={unit * 44}
        tick={still ? tick : travel.step}
        west={travel.west && !travel.turn}
      />
    </div>
  )
}

export const Field = ({ tick, unit, width, busy, onToggle }) => {
  const pets = useMemo(() => RESIDENTS.map(residentOf), [])
  const count = busy ? 20 : 15
  const cols = Math.max(2, Math.min(5, Math.floor(width / unit / 58)))
  const span = (width - 12 * unit) / cols
  const height = (Math.ceil(count / cols) * 42 + 15) * unit

  return (
    <section>
      <h2 className='font-display'>
        Pasture
        <button aria-pressed={busy} onClick={onToggle}>
          {busy ? 'Back to 15' : 'Test 20 walkers'}
        </button>
      </h2>
      <div className='pasture'>
        <div className='sky' />
        <div className='grass' style={{ height }}>
          {pets.slice(0, count).map((pet, i) => (
            <Resident
              key={i}
              pet={pet}
              index={i}
              tick={tick}
              unit={unit}
              span={span}
              busy={busy}
              cols={cols}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
