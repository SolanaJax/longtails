'use client'

import { useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { PlanIcon } from '@/app/components/sheet/DockIcons'

// The practice plan: 1 pretend dollar of one pet a day. Before it starts, one line and Start.
// While it runs, the day, a small chart of the buys against their average, and the rules'
// own lines word for word. No treats, no confetti: it is for watching.

const PET_SIZE = 64

const startLineOf = (symbol) => {
  return `Buy 1 pretend dollar of ${ symbol } every day. Watch your average price form.`
}

const STOP_LINE = 'Stop the plan? Its days and average are cleared.'

const CHART = { width: 320, height: 120, pad: 12, nowRoom: 28 }

const DOT_RADIUS = 5

// Room above and below so a flat run of prices still draws as a line in the middle.
const spanOf = (values) => {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const room = high > low ? (high - low) * 0.15 : low * 0.1 || 1

  return { low: low - room, high: high + room }
}

const scaleOf = (practice) => {
  const { pad, width, height, nowRoom } = CHART
  const prices = practice.buys.map((buy) => buy.price)
  const known = practice.priceNow === null ? [] : [practice.priceNow]
  const { low, high } = spanOf([...prices, practice.average, ...known])
  const last = Math.max(1, prices.length - 1)
  const room = width - pad * 2 - nowRoom

  return {
    x: (index) => (prices.length === 1 ? pad + room / 2 : pad + (index / last) * room),
    y: (price) => pad + ((high - price) / (high - low)) * (height - pad * 2)
  }
}

const NOW_SIZE = 7

// A diamond at the right edge: the price now.
const NowMark = ({ y }) => {
  const x = CHART.width - CHART.pad - NOW_SIZE
  const points = [[x, y - NOW_SIZE], [x + NOW_SIZE, y], [x, y + NOW_SIZE], [x - NOW_SIZE, y]]

  return <polygon points={points.map((point) => point.join(',')).join(' ')} fill='var(--ink)' />
}

const Chart = ({ practice }) => {
  const scale = scaleOf(practice)
  const averageY = scale.y(practice.average)

  return (
    <svg
      viewBox={`0 0 ${ CHART.width } ${ CHART.height }`}
      className='block h-auto w-full rounded-2xl border-2'
      style={{ borderColor: 'var(--line)', background: 'var(--paper-2)' }}
      role='img'
      aria-label='Each buy at its price, your average price, and the price now'
    >
      <line
        x1={CHART.pad}
        x2={CHART.width - CHART.pad}
        y1={averageY}
        y2={averageY}
        stroke='var(--good)'
        strokeWidth='3'
        strokeDasharray='8 6'
        strokeLinecap='round'
      />
      {practice.buys.map((buy, index) => (
        <circle
          key={buy.day}
          cx={scale.x(index)}
          cy={scale.y(buy.price)}
          r={DOT_RADIUS}
          fill='var(--accent)'
          stroke='var(--paper)'
          strokeWidth='2'
        />
      ))}
      {practice.priceNow !== null && <NowMark y={scale.y(practice.priceNow)} />}
    </svg>
  )
}

const KEY_CLASS = 'inline-flex items-center gap-1.5'

const DASH_CLASS = 'h-0 w-4 border-t-[3px] border-dashed'

const ChartKey = ({ hasNow }) => (
  <p
    className='flex flex-wrap gap-x-4 gap-y-1 text-xs font-extrabold'
    style={{ color: 'var(--ink-soft)' }}
  >
    <span className={KEY_CLASS}>
      <span className='h-2.5 w-2.5 rounded-full' style={{ background: 'var(--accent)' }} />
      a buy
    </span>
    <span className={KEY_CLASS}>
      <span className={DASH_CLASS} style={{ borderColor: 'var(--good)' }} />
      your average
    </span>
    {hasNow && (
      <span className={KEY_CLASS}>
        <span className='h-2 w-2 rotate-45' style={{ background: 'var(--ink)' }} />
        price now
      </span>
    )}
  </p>
)

const Head = ({ state, wear, aside = null }) => (
  <div className='flex items-center gap-3'>
    <span className='pointer-events-none shrink-0'>
      <Pet state={state} size={PET_SIZE} wear={wear} withStyles={false} />
    </span>
    <span className='flex min-w-0 flex-1 flex-col'>
      <span className='flex items-center gap-1.5 font-display text-xl font-bold'>
        <PlanIcon px={2} />
        Practice plan
      </span>
      <span className='text-xs font-extrabold' style={{ color: 'var(--muted)' }}>
        Pretend money only
      </span>
    </span>
    {aside}
  </div>
)

const StopCheck = ({ onStop, onKeep }) => (
  <div
    role='alertdialog'
    aria-label='Stop the plan?'
    className='flex flex-col gap-2 rounded-2xl border-2 p-3'
    style={{ borderColor: 'var(--line)' }}
  >
    <p className='text-sm font-extrabold'>{STOP_LINE}</p>
    <div className='grid grid-cols-2 gap-2'>
      <button type='button' className='toy-button !min-h-10' onClick={onStop}>Stop</button>
      <button type='button' className='toy-button toy-button-primary !min-h-10' onClick={onKeep}>
        Keep going
      </button>
    </div>
  </div>
)

const Running = ({ practice, state, wear, onStop }) => {
  const [stopping, setStopping] = useState(false)

  const day = (
    <span className='shrink-0 font-display text-2xl font-bold tabular-nums'>
      Day {practice.days}
    </span>
  )

  return (
    <>
      <Head state={state} wear={wear} aside={day} />
      <Chart practice={practice} />
      <ChartKey hasNow={practice.priceNow !== null} />
      {practice.milestone && (
        <p
          className='rounded-2xl border-2 px-3 py-2 text-sm font-extrabold'
          style={{ borderColor: 'var(--sun)', background: 'var(--accent-soft)' }}
        >
          {practice.milestone.line}
        </p>
      )}
      <ul className='flex flex-col gap-1.5 text-sm font-bold'>
        {practice.lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {stopping
        ? <StopCheck onStop={onStop} onKeep={() => setStopping(false)} />
        : (
          <button
            type='button'
            className='self-start text-xs font-extrabold underline'
            style={{ color: 'var(--muted)' }}
            onClick={() => setStopping(true)}
          >
            Stop
          </button>
        )}
    </>
  )
}

/**
 * The practice plan for one pet: not started (a line and Start), or running on this pet.
 * @param {{ practice: Object|null, state: Object, wear: string|null,
 *   onStart: () => void, onStop: () => void, className?: string }} props
 *   `practice` is game.practice, only when it runs on this pet
 */
export const PracticeCard = ({ practice, state, wear, onStart, onStop, className = '' }) => (
  <section aria-label='Practice plan' className={`toy-card flex flex-col gap-3 p-4 ${ className }`}>
    {practice
      ? <Running practice={practice} state={state} wear={wear} onStop={onStop} />
      : (
        <>
          <Head state={state} wear={wear} />
          <p className='text-base font-bold'>{startLineOf(state.symbol)}</p>
          <button
            type='button'
            className='toy-button toy-button-primary !min-h-12 w-full'
            onClick={onStart}
          >
            Start
          </button>
        </>
      )}
  </section>
)
