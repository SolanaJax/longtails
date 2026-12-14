'use client'

import { useEffect, useState } from 'react'
import { CHART_RANGES, DEFAULT_RANGE, chartDrawOf, chartOf, endingAt } from '@/app/lib/chart'
import { CHART_FROM_WORDS, chartQueryOf } from '@/app/components/sheet/WalkOverlay'
import { demoChart } from '@/app/lib/demo'
import { formatPrice } from '@/app/lib/format'
import { isSlowPlan } from '@/app/lib/words'

const changeColour = (change) => (change >= 0 ? 'var(--good)' : 'var(--bad)')

const Quiet = ({ pulse = false, children }) => (
  <p
    className={pulse ? 'motion-safe:animate-pulse text-sm' : 'text-sm'}
    style={{ color: 'var(--muted)' }}
  >
    {children}
  </p>
)

const WIDTH = 320
const HEIGHT = 120

const EMPTY = 'Too few trades in this range to draw a chart. Try a longer range.'
const FAILED = 'Could not load the chart just now.'
const LOADING = {
  slow: 'Loading the chart. The free CoinGecko API can take a little while.',
  plain: 'Loading the chart…'
}

// { points, from, scaled, ranges }: from says where the prices came from (CHART_FROM_WORDS),
// scaled whether they were moved to meet this pool's price, ranges the ranges that draw (null:
// not known, all of them). points is null when the chart could not be had.
const NO_CHART = { points: null, from: null, scaled: false, ranges: null }

const loadPoints = async ({ card, range, demo, signal }) => {
  if (demo) return { points: demoChart(card, range), from: 'pool', scaled: false, ranges: null }

  const response = await fetch(`/api/chart?${ chartQueryOf({ card, range }) }`, { signal })
  if (!response.ok) return NO_CHART

  const answer = await response.json()
  if (answer.failed) return NO_CHART

  return {
    points: answer.points ?? [],
    from: answer.from ?? 'pool',
    scaled: answer.scaled === true,
    ranges: Array.isArray(answer.drawableRanges) ? answer.drawableRanges : null
  }
}

// Only the ranges with enough points to draw (the chart API's drawableRanges), and always the one
// shown. Until that is known, all of them.
const shownRangesOf = (range, drawable) => {
  if (!drawable) return CHART_RANGES

  const isShown = (item) => item.key === range || drawable.includes(item.key)

  return CHART_RANGES.filter(isShown)
}

// Only the earlier prices are adjusted, at the point where the histories meet.
const scaledLineOf = (from) => {
  const source = from === 'coin' ? 'the coin’s price chart' : 'another market for this coin'

  return `Earlier prices come from ${ source }. They’re adjusted where the two charts meet.`
}

const RangeSwitch = ({ range, drawable, onChange }) => (
  <div className='flex gap-1' role='group' aria-label='Chart range'>
    {shownRangesOf(range, drawable).map((item) => {
      const active = item.key === range

      return (
        <button
          key={item.key}
          type='button'
          aria-pressed={active}
          onClick={() => onChange(item.key)}
          className='min-h-11 min-w-11 rounded-xl border-2 px-2 text-xs font-extrabold'
          style={{
            borderColor: 'var(--edge)',
            background: active ? 'var(--accent)' : 'var(--paper)',
            color: active ? 'var(--on-accent)' : 'var(--ink)'
          }}
        >
          {item.label}
        </button>
      )
    })}
  </div>
)

const Plot = ({ chart }) => {
  const colour = changeColour(chart.change ?? 0)

  return (
    <svg
      viewBox={`0 0 ${ WIDTH } ${ HEIGHT }`}
      className='h-32 w-full'
      preserveAspectRatio='none'
      role='img'
      aria-label='Price chart'
    >
      <path d={chart.area} fill={colour} opacity='0.14' />
      <path
        d={chart.line}
        fill='none'
        stroke={colour}
        strokeWidth='2.5'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  )
}

const rangeWords = (range) => CHART_RANGES.find((item) => item.key === range)?.words

// No percent in the heading: the check-up shows the token's own 24h change, and the top pool's
// candles give a different one, so one screen would show two.
export const PriceChart = ({ card, demo, plan = null, titled = true }) => {
  const [range, setRange] = useState(DEFAULT_RANGE)
  const [result, setResult] = useState({ key: null, ...NO_CHART, points: [] })
  const [drawable, setDrawable] = useState(null)
  const [attempt, setAttempt] = useState(0)

  // A sample card is built again for each sample day, so the day is part of what was loaded.
  const key = `${ card.pool }:${ card.sample?.day ?? 0 }:${ range }:${ attempt }`
  const canChart = demo || card.chart?.can !== false

  useEffect(() => {
    if (!canChart) return

    const controller = new AbortController()

    loadPoints({ card, range, demo, signal: controller.signal })
      .then((loaded) => {
        setResult({ key, ...loaded })
        if (loaded.ranges) setDrawable(loaded.ranges)
      })
      .catch((problem) => {
        if (problem.name !== 'AbortError') setResult({ key, ...NO_CHART })
      })

    return () => controller.abort()
  }, [card, range, demo, key, canChart])

  if (!canChart) return null

  const loading = result.key !== key
  const failed = !loading && result.points === null

  // A range with too few points prints a line in place of a chart: a line from 3 points says
  // more than it knows. Judged on the points as loaded, before the price now is added.
  const draw = loading || failed ? null : chartDrawOf(result.points)
  const few = draw !== null && !draw.drawable

  // Every range ends on the sheet's price now, so the ranges agree with each other and the sheet.
  // The sample's made-up lines already end there, on the sample's own clock.
  const points = demo || loading || failed
    ? result.points
    : endingAt(result.points, card.state.priceUsd)

  const chart = loading || failed || few ? null : chartOf(points, { width: WIDTH, height: HEIGHT })
  const fromLine = result.scaled
    ? scaledLineOf(result.from)
    : CHART_FROM_WORDS[result.from] ?? null

  return (
    <section className='flex flex-col gap-2 px-5' aria-label='Price chart'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        {titled && <h3 className='font-display text-lg font-bold'>Price</h3>}
        <RangeSwitch range={range} drawable={drawable} onChange={setRange} />
      </div>
      <div
        className='flex min-h-40 flex-col justify-center rounded-2xl border-2 p-3'
        style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
      >
        {loading && <Quiet pulse>{isSlowPlan(plan) ? LOADING.slow : LOADING.plain}</Quiet>}
        {failed && (
          <div className='flex flex-wrap items-center gap-3'>
            <Quiet>{FAILED}</Quiet>
            <button
              type='button'
              className='toy-button !min-h-9'
              onClick={() => setAttempt((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {few && <Quiet>{draw.line}</Quiet>}
        {!loading && !failed && !few && !chart && <Quiet>{EMPTY}</Quiet>}
        {chart && (
          <>
            <p className='text-sm font-bold'>
              {formatPrice(chart.last)}
              <span className='ml-2 font-semibold' style={{ color: 'var(--muted)' }}>
                over {rangeWords(range)}
              </span>
            </p>
            <Plot chart={chart} />
            <p className='flex justify-between text-xs' style={{ color: 'var(--muted)' }}>
              <span>Low {formatPrice(chart.min)}</span>
              <span>High {formatPrice(chart.max)}</span>
            </p>
            {fromLine && (
              <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>{fromLine}</p>
            )}
          </>
        )}
      </div>
      {demo && <p className='text-xs' style={{ color: 'var(--muted)' }}>Sample chart, made up.</p>}
    </section>
  )
}
