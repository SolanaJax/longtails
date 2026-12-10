// The small price chart: ranges the UI offers and the SVG path maths. Pure.

export const CHART_RANGES = [
  { key: '1h', label: '1H', words: 'the last hour', hours: 1 },
  { key: '24h', label: '1D', words: 'the last day', hours: 24 },
  { key: '7d', label: '1W', words: 'the last week', hours: 168 },
  { key: '30d', label: '1M', words: 'the last month', hours: 720 },
  { key: '90d', label: '3M', words: 'the last 3 months', hours: 2160 }
]

export const DEFAULT_RANGE = '24h'

const round = (value) => Math.round(value * 10) / 10

const isPoint = (point) => Number.isFinite(point?.t) && Number.isFinite(point?.close)

const lowOf = (point) => {
  return Number.isFinite(point.low)
    ? Math.min(point.low, point.close)
    : point.close
}

const highOf = (point) => {
  return Number.isFinite(point.high)
    ? Math.max(point.high, point.close)
    : point.close
}

// BRUV's month showed a line from 3 points, with a high over the 3 months' high. Under 10 points
// a range is not drawn as a chart: the sheet prints `line` instead.
export const MIN_CHART_POINTS = 10

export const FEW_POINTS_LINE = 'Too few trades in this range to draw a line.'

/**
 * Whether a range has enough points to draw: `{ drawable: true, why: null, line: null }`, or
 * `{ drawable: false, why: 'fewPoints', line }` with the sentence to print instead. Pass the
 * points as the chart call sent them, before `endingAt` adds the price now.
 * @param {{ t: number, close: number }[]} points
 */
export const chartDrawOf = (points) => {
  const count = (points ?? []).filter(isPoint).length

  return count >= MIN_CHART_POINTS
    ? { drawable: true, why: null, line: null }
    : { drawable: false, why: 'fewPoints', line: FEW_POINTS_LINE }
}

/**
 * The points with the pet's price now as the last one, so every range ends on the same price
 * as the bag. The last candle's close is up to a candle old: SOL's read $58.70 while the bag
 * said $59.44. Unchanged when the price is unknown or a point is already at `now`.
 * @param {{ t: number, close: number }[]} points Oldest first
 * @param {number|null} priceUsd
 * @param {number} [now]
 */
export const endingAt = (points, priceUsd, now = Date.now()) => {
  const usable = (points ?? []).filter(isPoint)
  const known = Number.isFinite(priceUsd) && priceUsd > 0
  const last = usable.at(-1)
  if (!known || !last || last.t >= now) return usable

  return [...usable, { t: now, close: priceUsd }]
}

/**
 * Turns prices into SVG paths for a width x height box. Returns null with fewer than two usable
 * points. A flat price draws a line through the middle. The line follows the closes; `min` and
 * `max` are the lowest and highest trades when the points carry candle lows and highs, so a
 * longer range never shows a higher low or a lower high than a shorter one inside it.
 * @param {{ t: number, close: number, low?: number, high?: number }[]} points Oldest first
 */
export const chartOf = (points, { width, height, pad = 4 }) => {
  const usable = (points ?? []).filter(isPoint)
  if (usable.length < 2) return null

  const min = Math.min(...usable.map(lowOf))
  const max = Math.max(...usable.map(highOf))
  const first = usable[0]
  const last = usable.at(-1)
  const spanT = last.t - first.t || 1
  const spanY = max - min
  const innerHeight = height - pad * 2

  const xOf = (point) => round((point.t - first.t) / spanT * width)
  const yOf = (point) => {
    if (spanY === 0) return round(height / 2)

    return round(pad + (max - point.close) / spanY * innerHeight)
  }

  const coords = usable.map((point) => `${ xOf(point) } ${ yOf(point) }`)
  const line = `M${ coords.join(' L') }`
  const area = `${ line } L${ xOf(last) } ${ height } L0 ${ height } Z`
  const change = first.close === 0
    ? null
    : (last.close - first.close) / first.close * 100

  return {
    line,
    area,
    min,
    max,
    first: first.close,
    last: last.close,
    change,
    end: { x: xOf(last), y: yOf(last) }
  }
}
