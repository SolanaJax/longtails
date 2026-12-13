import { healthOf, isEnergyKnown } from '@/app/lib/attention'
import { formatChange, formatLocalDay, formatPrice } from '@/app/lib/format'

const DAY = 86400000
const knownPrice = (point) => Number.isFinite(point?.t) && Math.abs(point.t) <= 8.64e15 &&
  Number.isFinite(point.close) && point.close >= 0

// A missing day leaves a gap. Never bridge a missing close or treat it as zero.
export const weekOf = (prices) => {
  const days = new Map()
  for (const point of prices ?? []) {
    if (!knownPrice(point)) continue

    const day = Math.floor(point.t / DAY)
    if (!days.has(day) || days.get(day).t < point.t) days.set(day, point)
  }
  if (!days.size) return null

  const end = Math.max(...days.keys())
  const points = []
  for (let i = 0; i < 7; i += 1) {
    const point = days.get(end - 6 + i)
    if (point) points.push({ ...point, i, x: 6 + 38 * i })
  }
  if (points.length < 2) return null

  const values = points.map((point) => point.close)
  const low = Math.min(...values)
  const high = Math.max(...values)

  return points.map((point) => ({
    ...point,
    y: high === low ? 26 : 45 - Math.round((point.close - low) / (high - low) * 38)
  }))
}

const dateOf = (point) => formatLocalDay(point.t, 'UTC')
const priceOf = (point) => `${ dateOf(point) } ${ formatPrice(point.close) }`

const Week = ({ points }) => {
  const path = points.map(({ i, x, y }, index) => {
    const previous = points[index - 1]
    const letter = previous?.i === i - 1 ? 'L' : 'M'

    return `${ letter }${ x } ${ y }`
  }).join(' ')

  return (
    <figure className='week-chart'>
      <figcaption className='flex justify-between gap-2'>
        <span>Daily closes</span>
        <span>{dateOf(points[0])} to {dateOf(points.at(-1))} UTC</span>
      </figcaption>
      <svg
        viewBox='0 0 240 52'
        preserveAspectRatio='none'
        role='img'
        aria-label={points.map(priceOf).join(', ')}
        shapeRendering='crispEdges'
      >
        <path d='M0 7h240M0 26h240M0 45h240' stroke='var(--line)' strokeDasharray='2 3' />
        <path d={path} fill='none' stroke='currentColor' strokeWidth='2.5' />
        {points.map((point) => (
          <rect
            key={point.i}
            x={point.x - 3}
            y={point.y - 3}
            width={6}
            height={6}
            fill='var(--badge)'
            stroke='currentColor'
            strokeWidth='1.5'
          >
            <title>{priceOf(point)}</title>
          </rect>
        ))}
      </svg>
      <div className='flex justify-between gap-2'>
        <span>{formatPrice(points[0].close)}</span>
        <span>{formatPrice(points.at(-1).close)}</span>
      </div>
    </figure>
  )
}

export const PetWeek = ({ state, veiled, className }) => {
  const move = state.vitals?.find((row) => row.key === 'change24h')?.value
  const change = veiled ? 'Later' : formatChange(move)
  const score = veiled ? null : healthOf(state)
  const points = weekOf(state.dailyPrices)
  const part = score === null ? null : state.healthParts?.find((item) => item.points < 0)
  const context = !veiled && isEnergyKnown(state) ? state.energyText : null
  const note = part?.text ?? context

  return (
    <section className={`pet-week ${ className }`} aria-label='At a glance'>
      <dl>
        <div>
          <dt>Price</dt>
          <dd>{formatPrice(state.priceUsd)}</dd>
        </div>
        <div>
          <dt>24 hours</dt>
          <dd data-sign={veiled ? undefined : change[0]}>{change}</dd>
        </div>
        <div>
          <dt>Health</dt>
          <dd>{score == null ? (veiled ? 'Later' : 'Unknown') : `${ score }/100`}</dd>
        </div>
      </dl>
      {points && <Week points={points} />}
      {note && note !== state.headline && <p>{note}</p>}
    </section>
  )
}
