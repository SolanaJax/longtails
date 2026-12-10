import { memo } from 'react'

// The day's chart line over the walk, with a dot for where the pet is. The walked part is drawn
// strong and the rest faint, so it reads as "you are here" on the real chart.

const WIDTH = 100
const HEIGHT = 36
const PAD = 5

export const STRIP_HEIGHT = HEIGHT

export const stripYOf = (value) => PAD + (1 - value) * (HEIGHT - PAD * 2)

const pathOf = (line) => line
  .map((point, index) => `${ index === 0 ? 'M' : 'L' }${ point.p * WIDTH } ${ stripYOf(point.v) }`)
  .join(' ')

// With no chart the line is dashed: there is no real price path to show.
const NO_CHART_DASH = '3 4'

/**
 * @param {{ line: { p: number, v: number }[], colour: string, clipId: string,
 *   clipRef: Object, dotRef: Object, dashed?: boolean }} props `clipRef` and `dotRef` are moved
 *   by the game loop. `dashed` is for a walk with no chart
 */
const ChartStripView = ({ line, colour, clipId, clipRef, dotRef, dashed = false }) => {
  const d = pathOf(line)
  const dash = dashed ? NO_CHART_DASH : undefined

  const label = dashed
    ? 'No chart today, and where the walk is'
    : 'The last 24 hours of the price, and where the walk is on it'

  return (
    <div
      className='relative w-full'
      style={{ height: HEIGHT }}
      role='img'
      aria-label={label}
    >
      <svg
        viewBox={`0 0 ${ WIDTH } ${ HEIGHT }`}
        preserveAspectRatio='none'
        className='absolute inset-0 h-full w-full overflow-visible'
        aria-hidden='true'
      >
        <defs>
          <clipPath id={clipId}>
            <rect ref={clipRef} x='0' y='-10' width='0' height={HEIGHT + 20} />
          </clipPath>
        </defs>
        <path
          d={d}
          fill='none'
          stroke={colour}
          strokeOpacity='0.35'
          strokeWidth='2'
          strokeDasharray={dash}
          vectorEffect='non-scaling-stroke'
          strokeLinejoin='round'
        />
        <path
          d={d}
          fill='none'
          stroke={colour}
          strokeWidth='3'
          strokeDasharray={dash}
          vectorEffect='non-scaling-stroke'
          strokeLinejoin='round'
          clipPath={`url(#${ clipId })`}
        />
      </svg>
      <span
        ref={dotRef}
        className='absolute left-0 top-0 block h-3.5 w-3.5 rounded-full'
        style={{
          background: colour,
          border: '2.5px solid var(--paper)',
          boxShadow: '0 0 0 2px var(--edge)',
          willChange: 'transform'
        }}
      />
    </div>
  )
}

export const ChartStrip = memo(ChartStripView)
