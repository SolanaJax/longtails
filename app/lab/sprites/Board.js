import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { stepAt } from '@/app/components/pet/lib/gait'
import { PetArt as CurrentPet } from '@/app/components/pet/PetArt'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { travelOf } from '@/app/components/pet/sprite/motion'
import { PetArt } from '@/app/components/pet/sprite/PetArt'
import { FAMOUS, groupsOf, sampleOf } from '@/app/lab/sprites/samples'

const Original = memo(({ kind, unit, coin, wear }) => (
  <CurrentPet
    state={stateOf(kind, coin)}
    size={32 * unit}
    wear={wear}
    travel
    withStyles={false}
  />
))

Original.displayName = 'Original'

const Sample = ({ actor, tick, label, unit }) => (
  <figure>
    <PetArt actor={actor} tick={tick} size={actor.icon ? 24 : unit * 44} />
    <figcaption>{label}</figcaption>
  </figure>
)

const Library = ({ kind, coin, wear, tick, unit }) => {
  const groups = useMemo(() => groupsOf(kind, coin, wear), [kind, coin, wear])

  return groups.map(({ name, samples }) => (
    <div className='library' key={name}>
      <h3>{name}</h3>
      <div>
        {samples.map((sample) => (
          <Sample key={sample.label} {...sample} tick={tick} unit={unit} />
        ))}
      </div>
    </div>
  ))
}

export const Brands = ({ tick }) => (
  <section>
    <h2 className='font-display'>Known coins</h2>
    <div className='library'>
      <div>
        {FAMOUS.map((sample) => (
          <Sample key={sample.label} {...sample} tick={tick} unit={2} />
        ))}
      </div>
    </div>
  </section>
)

export const Board = ({ board, tick, unit, width, coin, wear }) => {
  const [open, setOpen] = useState(false)
  const current = useRef(null)
  const { name, move, stops } = board
  const kind = name.toLowerCase()
  const living = stops.at(-1) > 0
  const { x, west, turn, step, distance } = travelOf(stops, tick, width, unit)
  const [walk, pivot] = useMemo(() => [
    sampleOf(kind, coin, 'walk', wear),
    sampleOf(kind, coin, 'turn', wear)
  ], [kind, coin, wear])

  const actor = turn ? pivot : walk
  const samples = useMemo(() => {
    const trio = COINS.map((c) => ({
      actor: sampleOf(kind, c, 'rest', c.wear), label: c.name
    }))

    if (!living) return trio

    return [
      ...trio,
      { label: 'Sleeping', actor: sampleOf(kind, coin, 'sleep', wear) },
      { label: 'Happy', actor: sampleOf(kind, coin, 'happy', wear) }
    ]
  }, [kind, coin, living, wear])

  useLayoutEffect(() => {
    if (living) stepAt(current.current, distance, west)
  }, [living, distance, west])

  return (
    <section data-kind={kind}>
      <h2 className='font-display'>{name}<span>{move}</span></h2>
      <div className='pair' style={{ '--center': `${ x }px` }}>
        <div className='lane'>
          <span>Current</span>
          <div className='runner'>
            <div className='cel' ref={current} style={{ '--span': 10 }}>
              <Original kind={kind} unit={unit} coin={coin} wear={wear} />
            </div>
          </div>
        </div>
        <div className='lane'>
          <span>New</span>
          <div className='runner'>
            <PetArt
              actor={actor}
              west={west && !turn}
              size={unit * 44}
              tick={living ? step : tick}
            />
          </div>
        </div>
      </div>
      <div className='samples'>
        {samples.map((sample) => (
          <Sample key={sample.label} {...sample} tick={tick} unit={unit} />
        ))}
      </div>
      {living && (
        <details onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary>{name} poses and stages</summary>
          {open && <Library kind={kind} coin={coin} wear={wear} tick={tick} unit={unit} />}
        </details>
      )}
    </section>
  )
}
