import { formatPrice } from '@/app/lib/format'

// A meal plan's buys on one small chart: a dot for each meal at the price it bought at, a
// dashed line at the plan's own average, and the price now at the end. Every meal the player
// sees the average line move, and that it sits at or under the plain average of the dots.

const HEIGHT = 96
const PAD = 0.12

const isPrice = (value) => Number.isFinite(value) && value > 0

// From price to a top offset in percent, with a little room above and below.
// One price, or prices that barely differ, sit in the middle.
const scaleOf = (prices) => {
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const span = high - low
  if (!(span > high * 0.001)) return () => 50

  return (price) => {
    const share = (price - low) / span

    return (PAD + (1 - share) * (1 - 2 * PAD)) * 100
  }
}

// From a meal's place in the row to a left offset in percent. The price now gets the last place.
const placeOf = (count) => (index) => (count < 2 ? 50 : 6 + (index / (count - 1)) * 88)

const DOT_CLASS = 'absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2'

const LABEL_CLASS = 'absolute right-0 -translate-y-full pb-0.5 text-[10px] font-extrabold'

/**
 * @param {{ buys: { at: number, price: number }[], average: number|null,
 *   priceNow: number|null }} props
 */
export const PlanChart = ({ buys, average, priceNow }) => {
  const bought = (buys ?? []).filter((buy) => isPrice(buy.price))
  if (bought.length === 0) return null

  const now = isPrice(priceNow) ? priceNow : null
  const prices = [...bought.map((buy) => buy.price), now, average].filter(isPrice)
  const topOf = scaleOf(prices)
  const leftOf = placeOf(bought.length + (now ? 1 : 0))
  const points = [...bought.map((buy) => buy.price), now].filter(isPrice)
  const path = points.map((price, index) => `${ leftOf(index) },${ topOf(price) }`).join(' ')

  return (
    <figure className='flex flex-col gap-1'>
      <div
        className='relative w-full rounded-2xl border-2'
        style={{ height: HEIGHT, borderColor: 'var(--line)', background: 'var(--paper-2)' }}
      >
        <svg
          aria-hidden='true'
          viewBox='0 0 100 100'
          preserveAspectRatio='none'
          className='absolute inset-0 h-full w-full'
        >
          <polyline
            points={path}
            fill='none'
            stroke='var(--ink-soft)'
            strokeWidth='1.5'
            vectorEffect='non-scaling-stroke'
          />
        </svg>
        {isPrice(average) && (
          <div
            className='absolute left-0 right-0 border-t-2 border-dashed'
            style={{ top: `${ topOf(average) }%`, borderColor: 'var(--good)' }}
          >
            <span className={LABEL_CLASS} style={{ color: 'var(--good)' }}>
              Your average {formatPrice(average)}
            </span>
          </div>
        )}
        {bought.map((buy, index) => (
          <span
            key={`${ buy.at }-${ index }`}
            className={DOT_CLASS}
            style={{
              left: `${ leftOf(index) }%`,
              top: `${ topOf(buy.price) }%`,
              background: 'var(--accent)',
              borderColor: 'var(--paper)'
            }}
          />
        ))}
        {now && (
          <span
            className={DOT_CLASS}
            style={{
              left: `${ leftOf(bought.length) }%`,
              top: `${ topOf(now) }%`,
              background: 'var(--paper)',
              borderColor: 'var(--ink)'
            }}
          />
        )}
      </div>
      <figcaption className='flex flex-wrap gap-x-3 text-[11px] font-bold'>
        <span style={{ color: 'var(--accent)' }}>● a meal</span>
        <span style={{ color: 'var(--good)' }}>- - your average</span>
        {now && <span style={{ color: 'var(--ink-soft)' }}>○ now {formatPrice(now)}</span>}
      </figcaption>
    </figure>
  )
}
