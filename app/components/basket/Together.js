import { useState } from 'react'
import { LivePet } from '@/app/components/pet/sprite/LivePet'

const date = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short'
})

const word = (move) => ['down', 'still', 'up'][move + 1]

const Walker = ({ state, move }) => (
  <span className='flex min-w-0 flex-1 flex-col items-center'>
    <span aria-hidden='true' style={{ transform: `translateY(${ -move * 8 }px)` }}>
      <LivePet state={state} size={64} />
    </span>
    <span className='max-w-full truncate bg-black/80 px-2 text-sm font-bold text-white'>
      {state.symbol} · {word(move)}
    </span>
  </span>
)

const Pair = ({ pair }) => {
  const { moves, matches, left, right } = pair
  const [index, setIndex] = useState(moves.length - 1)
  const move = moves[index]
  const day = date.format(move.day)
  const label = `${ left.symbol } ${ word(move.a) }, ${ right.symbol } ${ word(move.b) }`

  return (
    <>
      <div className='valley flex items-end gap-1 border-2 px-2 pt-2 pb-1'>
        <Walker state={left} move={move.a} />
        <Walker state={right} move={move.b} />
      </div>
      <p className='text-center text-sm font-bold'>
        {day} UTC · Together on {matches} of {moves.length} days
      </p>
      {moves.length > 1 && (
        <input
          className='h-7 w-full cursor-pointer accent-(--accent)'
          type='range'
          min={0}
          max={moves.length - 1}
          value={index}
          aria-label='Compare daily moves'
          aria-valuetext={`${ day } UTC, ${ label }`}
          onChange={(event) => setIndex(Number(event.target.value))}
        />
      )}
      <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {date.format(moves[0].day)} to {date.format(moves.at(-1).day)} UTC.
        {' '}Both up or both down. Gaps skipped.
      </p>
    </>
  )
}

export const Together = ({ pairs }) => {
  const [selected, setSelected] = useState(0)
  const pair = pairs[selected] ?? pairs[0]
  const key = `${ pair.left.address }-${ pair.right.address }`

  return (
    <section className='flex flex-col gap-1'>
      <h3 className='font-display text-lg'>Did they move together?</h3>
      {pairs.length > 1 && (
        <select
          className='w-full border-2 p-2 text-sm font-bold'
          style={{ backgroundColor: 'var(--paper)' }}
          aria-label='Compare two pets'
          value={pairs[selected] ? selected : 0}
          onChange={(event) => setSelected(Number(event.target.value))}
        >
          {pairs.map(({ left, right }, i) => (
            <option key={i} value={i}>{left.symbol} + {right.symbol}</option>
          ))}
        </select>
      )}
      <Pair key={key} pair={pair} />
    </section>
  )
}
