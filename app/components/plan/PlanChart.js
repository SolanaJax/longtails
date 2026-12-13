import { memo } from 'react'
import { PlanHen } from '@/app/components/plan/PlanPair'
import {
  LABEL_HEIGHT,
  countPlaceOf,
  labelBoxOf,
  labelRightOf,
  markBoxOf
} from '@/app/lib/plan/place'
import { averageOf, planDaysOf } from '@/app/lib/plan/round'
import { priceBesideOf, shownPricesOf } from '@/app/lib/plan/words'

// The round's chart, growing from the left one day at a time. Only the days so far are drawn;
// the days to come are faint ticks, with the plan's days marked as diamonds, hollow until they
// come, since its schedule is no secret. Each meal the player bought is a dot at its price, each
// of the plan's a diamond, and the two average prices run across as two lines, so the race shows
// all the time. The highest and lowest price so far are labelled, and by the end they are the
// month's. The axis never zooms in past 15% either side of the middle, so a small move looks
// small. The days to come stay hidden: the axis only knows the days so far. In a friend's
// challenge the friend's buys and average show too, once the round is over, as hollow squares
// and a dotted line in a third colour.

const PAD = { left: 12, right: 12, top: 18, bottom: 22 }

// Room above and below the prices, as a share of their spread.
const HEADROOM = 0.14

// The price axis always reaches at least 15% above and below the middle of the prices, so a
// quiet month looks quiet: a 4.7% month is a gentle wave, not a cliff. A wilder month gets more.
const LEAST_HALF = 0.15

export const COLOURS = {
  you: 'var(--accent)',
  plan: 'var(--watch)',
  rival: 'var(--good)'
}

const rangeOf = (values) => {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const middle = (high + low) / 2
  const half = Math.max((high - low) * (0.5 + HEADROOM), middle * LEAST_HALF)

  return { low: middle - half, high: middle + half }
}

const countsOf = (buys) => buys.reduce((counts, day) => {
  counts.set(day, (counts.get(day) ?? 0) + 1)

  return counts
}, new Map())

/**
 * The chart's x and y for a size and the days so far. A friend's price, when shown, is kept in
 * view too.
 */
export const scalesOf = ({ days, round, width, height, rival = null }) => {
  const seen = days.slice(0, round.day + 1).map((day) => day.close)
  const averages = [averageOf(days, round.buys), averageOf(days, round.planBuys)]
  const shown = [...averages, rival?.paid].filter(Number.isFinite)
  const { low, high } = rangeOf([...seen, ...shown])
  const step = (width - PAD.left - PAD.right) / Math.max(1, days.length - 1)
  const inner = height - PAD.top - PAD.bottom

  return {
    x: (index) => PAD.left + index * step,
    y: (price) => PAD.top + (high - price) / (high - low) * inner,
    seen,
    averages
  }
}

const pathOf = (points) => points.map(([x, y], index) => {
  return `${ index === 0 ? 'M' : 'L' }${ x.toFixed(1) } ${ y.toFixed(1) }`
}).join(' ')

// A plan day on the strip: a small diamond, filled once the plan has fed on it.
const PlanDayMark = ({ cx, cy, past }) => (
  <rect
    x={cx - 3.5}
    y={cy - 3.5}
    width={7}
    height={7}
    rx={1}
    transform={`rotate(45 ${ cx } ${ cy })`}
    fill={past ? COLOURS.plan : 'var(--paper)'}
    stroke={COLOURS.plan}
    strokeWidth={1.5}
  />
)

const Ticks = ({ days, round, x, top }) => {
  const planDays = new Set(planDaysOf(days.length))

  return days.map((_, index) => {
    const past = index <= round.day

    if (planDays.has(index)) {
      return <PlanDayMark key={index} cx={x(index)} cy={top + 4} past={past} />
    }

    return (
      <rect
        key={index}
        x={x(index) - 1}
        y={top}
        width={2}
        height={4}
        rx={1}
        fill='var(--muted)'
        opacity={past ? 1 : 0.35}
      />
    )
  })
}

// The highest and lowest price so far, as faint lines with their prices at the left.
const SCALE_ROWS = [
  { key: 'high', word: 'High', pick: Math.max, shift: -16 },
  { key: 'low', word: 'Low', pick: Math.min, shift: 2 }
]

const ScaleLines = ({ seen, y, width }) => {
  if (Math.max(...seen) === Math.min(...seen)) return null

  return SCALE_ROWS.map(({ key, pick }) => (
    <line
      key={key}
      x1={PAD.left}
      x2={width - PAD.right}
      y1={y(pick(...seen))}
      y2={y(pick(...seen))}
      stroke='var(--line)'
      strokeWidth={1}
      strokeDasharray='2 3'
    />
  ))
}

// On a calm month the two lines sit close, so their labels move apart, off the price line.
const LABEL_ROOM = 28

const labelSpreadOf = (seen, y) => {
  const room = y(Math.min(...seen)) - y(Math.max(...seen))
  const push = Math.max(0, LABEL_ROOM - room) / 2

  return { high: -push, low: push }
}

// The high and low labels' words and tops, none on a month that has not moved.
const scaleLabelsOf = ({ seen, y, beside }) => {
  if (Math.max(...seen) === Math.min(...seen)) return []

  const spread = labelSpreadOf(seen, y)

  return SCALE_ROWS.map(({ key, word, pick, shift }) => {
    const price = pick(...seen)
    const text = `${ word } ${ priceBesideOf(price, beside) }`

    return { key, text, top: y(price) + shift + spread[key] }
  })
}

// The space a high or low label takes, for the You and Plan labels to keep clear of: 10px
// letters about 6px wide.
const SCALE_LETTER = 6
const SCALE_HEIGHT = 14

const scaleBoxOf = ({ text, top }) => ({
  left: PAD.left,
  right: PAD.left + text.length * SCALE_LETTER,
  top,
  bottom: top + SCALE_HEIGHT
})

const ScaleLabels = ({ labels }) => labels.map(({ key, text, top }) => (
  <span
    key={key}
    className='plan-scale absolute whitespace-nowrap text-[10px] font-extrabold tabular-nums'
    style={{
      left: PAD.left,
      top: 0,
      transform: `translateY(${ top }px)`,
      color: 'var(--muted)'
    }}
  >
    {text}
  </span>
))

const AverageLine = ({ price, y, width, colour, dash = '6 4' }) => {
  if (!Number.isFinite(price)) return null

  return (
    <g style={{ transform: `translateY(${ y(price) }px)` }}>
      <line
        x1={PAD.left}
        x2={width - PAD.right}
        y1={0}
        y2={0}
        stroke={colour}
        strokeWidth={2.5}
        strokeDasharray={dash}
        strokeLinecap='round'
      />
    </g>
  )
}

// The turn sits on a group of its own: the pop's CSS transform on the rect would replace it.
const Diamond = ({ cx, cy, size }) => (
  <g transform={`rotate(45 ${ cx } ${ cy })`}>
    <rect
      className='lt-plan-pop'
      x={cx - size / 2}
      y={cy - size / 2}
      width={size}
      height={size}
      rx={1.5}
      fill={COLOURS.plan}
      stroke='var(--paper)'
      strokeWidth={2}
    />
  </g>
)

// Each buy's day, how many meals it had and where its mark is.
const marksOf = ({ days, buys, x, y }) => [...countsOf(buys)].map(([day, count]) => {
  return { day, count, cx: x(day), cy: y(days[day].close) }
})

const PlanMarks = ({ marks }) => marks.map(({ day, cx, cy }) => (
  <Diamond key={day} cx={cx} cy={cy} size={16} />
))

// The "x3" of each day with more than one meal (the last day's buy), placed clear of every
// other mark (countPlaceOf). `bounds` is the chart's box.
const countsPlacedOf = ({ marks, blocks, bounds }) => marks
  .filter(({ count }) => count > 1)
  .map((mark) => {
    const place = countPlaceOf({ ...mark, text: `x${ mark.count }`, blocks, bounds })

    return { ...mark, ...place }
  })

// The player's meals: a dot each.
const YouMarks = ({ marks }) => marks.map(({ day, cx, cy }) => (
  <circle
    key={day}
    className='lt-plan-pop'
    cx={cx}
    cy={cy}
    r={6}
    fill={COLOURS.you}
    stroke='var(--paper)'
    strokeWidth={2.5}
  />
))

// A friend's buys: a hollow square each, a shape neither you nor the plan has.
const RivalMarks = ({ marks }) => marks.map(({ day, cx, cy }) => (
  <rect
    key={day}
    className='lt-plan-pop'
    x={cx - 5}
    y={cy - 5}
    width={10}
    height={10}
    rx={1.5}
    fill='var(--paper)'
    stroke={COLOURS.rival}
    strokeWidth={2.5}
  />
))

// Where a friend's dollars went, as marks: [{ day, usd }] from their link, days in this round.
const rivalMarksOf = ({ days, rival, x, y }) => {
  const isInRound = ({ day }) => Number.isInteger(day) && day >= 0 && day < days.length

  return (rival?.buys ?? [])
    .filter(isInRound)
    .map(({ day, usd }) => ({ day, count: usd, cx: x(day), cy: y(days[day].close) }))
}

// "x3" over a dot, drawn after every mark so none covers it.
const Counts = ({ counts }) => counts.map(({ day, count, x, y }) => (
  <text
    key={day}
    x={x}
    y={y}
    textAnchor='end'
    fontSize={13}
    fontWeight={900}
    fill={COLOURS.you}
    stroke='var(--paper)'
    strokeWidth={3}
    paintOrder='stroke'
  >
    x{count}
  </text>
))

// The friend's word on the chart: "Your friend" is "Friend", a name stays, cut to fit.
const RIVAL_WORD_MOST = 10

export const rivalWordOf = (label) => {
  const word = label.startsWith('Your ') ? label.slice(5) : label
  const short = word.length > RIVAL_WORD_MOST ? `${ word.slice(0, RIVAL_WORD_MOST - 1) }…` : word

  return `${ short.charAt(0).toUpperCase() }${ short.slice(1) }`
}

// The average lines with a price, dearest first.
const linesOf = ({ averages, rival }) => [
  { key: 'you', word: 'You', price: averages[0] },
  { key: 'plan', word: 'Plan', price: averages[1] },
  ...(rival ? [{ key: 'rival', word: rivalWordOf(rival.label), price: rival.paid }] : [])
]
  .filter(({ price }) => Number.isFinite(price))
  .sort((a, b) => b.price - a.price)

// The dearest label sits over its line and the cheapest under its own, so two never cover each
// other. A middle one goes to the roomier side: over its line when the dearer line is further.
const isOverOf = (lines, index) => {
  if (index === 0) return true
  if (index === lines.length - 1) return false

  const [dearer, line, cheaper] = [lines[index - 1], lines[index], lines[index + 1]]

  return dearer.price - line.price > line.price - cheaper.price
}

// Each label's place, the dearest first. A label that would cover a buy or the high and low
// labels (`blocks`) steps left along its line until it is clear, and never covers an "x10" or a
// label already placed (`counts`, labelRightOf).
const labelsPlacedOf = ({ lines, y, width, blocks, counts, beside }) => lines
  .reduce((placed, line, index) => {
    const top = y(line.price) + (isOverOf(lines, index) ? 1 - LABEL_HEIGHT : 3)
    const text = `${ line.word } ${ priceBesideOf(line.price, beside) }`
    const kept = [...counts, ...placed.map((label) => label.box)]
    const where = { top, text, width, left: PAD.left, blocks, counts: kept }
    const right = labelRightOf({ ...where, right: PAD.right })

    return [...placed, { ...line, top, text, right, box: labelBoxOf({ top, text, width, right }) }]
  }, [])

// The average prices as small labels at the right end of their lines. They print as many
// decimals as every other price on screen (`beside`), so they compare at a glance.
const AverageLabels = ({ labels }) => labels.map(({ key, top, text, right }) => (
  <span
    key={key}
    className='absolute whitespace-nowrap rounded-md px-1.5 text-[11px] font-black'
    style={{
      right,
      top: 0,
      transform: `translateY(${ top }px)`,
      background: 'var(--paper)',
      color: COLOURS[key],
      border: `2px ${ key === 'rival' ? 'dotted' : 'solid' } ${ COLOURS[key] }`
    }}
  >
    {text}
  </span>
))

// Near the left edge a label starts at its mark instead of centring on it, so it stays inside.
const NOTE_EDGE = 60
const NOTE_CLASS = [
  'animate-grow absolute whitespace-nowrap rounded-md px-1.5 py-0.5',
  'text-xs font-black'
].join(' ')

// The first round's label over a buy as it lands: "Plan bought $1", then "You bought $1". The
// high and low labels step aside while it shows, since on the first days they sit at the buy.
const BuyNote = ({ note, days, x, y }) => {
  if (!note) return null

  const left = x(note.day)
  const nearEdge = left < NOTE_EDGE

  return (
    <span
      className={NOTE_CLASS}
      style={{
        left,
        top: y(days[note.day].close) - 34,
        transform: nearEdge ? 'translateX(-8px)' : 'translateX(-50%)',
        background: COLOURS[note.who],
        color: 'var(--paper)'
      }}
    >
      {note.text}
    </span>
  )
}

/**
 * @param {{ days: { close: number }[], round: Object, width: number, height: number,
 *   running?: boolean, daySeconds?: number,
 *   note?: { day: number, who: 'you'|'plan', text: string }|null, beside?: number[],
 *   rival?: { label: string, paid: number, buys?: { day: number, usd: number }[] }|null }} props
 *   `note` labels a buy on the first round (buyNoteOf in lib/plan/words). `beside` is every
 *   price the round shows (shownPricesOf), so the labels have the header's decimals. `rival` is
 *   a friend's round on the same days, passed only once the round is over
 */
const PlanChartView = (props) => {
  const { days, round, width, height, note = null, beside: given = null, rival = null } = props
  if (!width || !height || days.length === 0) return null

  const { running, daySeconds = 1 } = props
  const { x, y, seen, averages } = scalesOf({ days, round, width, height, rival })
  const beside = given ?? shownPricesOf(days, round)
  const points = seen.map((close, index) => [x(index), y(close)])
  const bottom = height - PAD.bottom
  const today = points.at(-1)
  const area = `${ pathOf(points) } L${ today[0] } ${ bottom } L${ PAD.left } ${ bottom } Z`
  const you = marksOf({ days, buys: round.buys, x, y })
  const plan = marksOf({ days, buys: round.planBuys, x, y })
  const friend = rivalMarksOf({ days, rival, x, y })
  const markBoxes = [...you, ...plan, ...friend, { cx: today[0], cy: today[1] }].map(markBoxOf)
  const bounds = { left: 0, right: width, top: 0, bottom }
  const counts = countsPlacedOf({ marks: you, blocks: markBoxes, bounds })
  const scaleLabels = note ? [] : scaleLabelsOf({ seen, y, beside })
  const blocks = [...markBoxes, ...scaleLabels.map(scaleBoxOf)]
  const countBoxes = counts.map((count) => count.box)
  const lines = linesOf({ averages, rival })
  const labels = labelsPlacedOf({ lines, y, width, blocks, counts: countBoxes, beside })

  const landed = plan.at(-1)?.day === round.day
  const bill = Math.max(0, Math.min(width - 60, Math.round(x(round.day)) - 30))
  const pace = {
    '--hen-x': `${ bill }px`,
    '--strut': `${ Math.min(360, Math.round(daySeconds * 700)) }ms`
  }

  return (
    <div className='relative' style={{ width, height }}>
      {running && (
        <div className='plan-hen' style={pace} aria-hidden='true'>
          <div key={round.day} data-peck={landed || undefined}>
            <PlanHen px={3} />
            <PlanHen px={3} step />
          </div>
        </div>
      )}
      <svg width={width} height={height} className='absolute inset-0' aria-hidden='true'>
        <Ticks days={days} round={round} x={x} top={bottom + 8} />
        <ScaleLines seen={seen} y={y} width={width} />
        <line
          x1={today[0]}
          x2={today[0]}
          y1={PAD.top - 8}
          y2={bottom}
          stroke='var(--ink-soft)'
          strokeWidth={2}
          strokeDasharray='3 4'
        />
        <path d={area} fill='color-mix(in srgb, var(--accent) 17%, transparent)' />
        <path
          d={pathOf(points)}
          fill='none'
          stroke='var(--ink)'
          strokeWidth={3}
          strokeLinejoin='round'
          strokeLinecap='round'
        />
        <AverageLine
          price={rival?.paid}
          y={y}
          width={width}
          colour={COLOURS.rival}
          dash='1 5'
        />
        <AverageLine price={averages[1]} y={y} width={width} colour={COLOURS.plan} />
        <AverageLine price={averages[0]} y={y} width={width} colour={COLOURS.you} />
        <circle
          cx={today[0]}
          cy={today[1]}
          r={5}
          fill='var(--ink)'
          stroke='var(--paper)'
          strokeWidth={2.5}
        />
        <RivalMarks marks={friend} />
        <PlanMarks marks={plan} />
        <YouMarks marks={you} />
        <Counts counts={counts} />
      </svg>
      {running && landed && (
        <span
          key={round.day}
          className='plan-drop'
          style={{ left: Math.round(today[0]) - 6, top: Math.round(today[1]) - 6 }}
          aria-hidden='true'
        />
      )}
      <ScaleLabels labels={scaleLabels} />
      <AverageLabels labels={labels} />
      <BuyNote key={note?.text} note={note} days={days} x={x} y={y} />
    </div>
  )
}

export const PlanChart = memo(PlanChartView)
