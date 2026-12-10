'use client'

import { useEffect, useRef, useState } from 'react'
import { COLOURS, PlanChart } from '@/app/components/plan/PlanChart'
import { planDaysOf } from '@/app/lib/plan/round'
import { NOT_COUNTED } from '@/app/lib/plan/words'
import { mealDaysOf } from '@/app/lib/share/buys'

// Two rounds of the same month side by side, for a friend who just played a challenge and for
// the sender opening the answer: who paid less in words, both rounds' buys on one chart, the
// three prices, and the honest lines. It says who paid less, never who invests better.

const CHART_HEIGHT = 220

const useWidth = (ref) => {
  const [width, setWidth] = useState(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width))
    })

    observer.observe(element)

    return () => observer.disconnect()
  }, [ref])

  return width
}

// The whole month as PlanChart draws a finished round: "You" is `mine`, the friend the rival.
const BuysChart = ({ days, mine, theirs }) => {
  const ref = useRef(null)
  const width = useWidth(ref)
  const round = {
    day: days.length - 1,
    buys: mealDaysOf(mine.buys),
    planBuys: planDaysOf(days.length)
  }

  const rival = { label: theirs.label, paid: theirs.paid, buys: theirs.buys }

  return (
    <div ref={ref} className='w-full' style={{ height: CHART_HEIGHT }}>
      {width && (
        <PlanChart days={days} round={round} width={width} height={CHART_HEIGHT} rival={rival} />
      )}
    </div>
  )
}

const Column = ({ label, price, note, colour }) => (
  <div
    className='flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center'
    style={{ borderColor: colour, background: 'var(--paper)' }}
  >
    <span className='text-xs font-extrabold' style={{ color: 'var(--ink-soft)' }}>{label}</span>
    <span className='font-display text-xl font-bold tabular-nums leading-none'>{price}</span>
    {note && <span className='text-[11px] font-bold leading-tight'>{note}</span>}
  </div>
)

/**
 * Who paid less of two rounds on one month.
 * @param {Object} props
 * @param {{ close: number }[]} props.days The month's 30 days, as the rounds played them
 * @param {{ buys: Object[]|null, paid: number, price: string, note?: string }} props.mine The
 *   viewer's round, "You". Without buys (a code from before buys) the chart is left out
 * @param {{ label: string, buys: Object[]|null, paid: number, price: string,
 *   note?: string }} props.theirs The other round
 * @param {{ price: string }} props.plan The plan's price
 * @param {string} props.headline Who paid less, in words
 * @param {import('react').ReactNode} [props.top] Above the headline, such as the month's stamp
 * @param {string[]} props.lines The lesson and the luck lines
 */
export const HeadToHead = ({ days, mine, theirs, plan, headline, top = null, lines }) => (
  <section className='toy-card flex flex-col gap-3 p-4' aria-label='Who paid less'>
    {top}
    <h2 className='font-display text-2xl font-bold leading-tight'>{headline}</h2>
    {mine.buys && theirs.buys && <BuysChart days={days} mine={mine} theirs={theirs} />}
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      Price paid per coin, lower is better
    </p>
    <div className='grid grid-cols-3 gap-2'>
      <Column label='You' price={mine.price} note={mine.note} colour={COLOURS.you} />
      <Column
        label={theirs.label}
        price={theirs.price}
        note={theirs.note}
        colour={COLOURS.rival}
      />
      <Column
        label='The plan'
        price={plan.price}
        note='$1 every third day'
        colour={COLOURS.plan}
      />
    </div>
    {lines.map((line) => <p key={line} className='text-sm font-bold'>{line}</p>)}
  </section>
)

/**
 * Whether a friend's round counts (PlanRun onDone): one with nothing fed by hand does not, so it
 * gets no head to head and nothing to send back.
 * @param {{ fed: number, counts?: boolean }} round
 */
export const isCounted = (round) => round.counts !== false && round.fed > 0

/**
 * In place of the head to head for a round that does not count: why, and a way to play again.
 * @param {{ onAgain: Function }} props
 */
export const NotCounted = ({ onAgain }) => (
  <div className='flex flex-col gap-3'>
    <section className='toy-card flex flex-col gap-2 p-4' aria-label='This round does not count'>
      <h2 className='font-display text-xl font-bold leading-tight'>{NOT_COUNTED}</h2>
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
        All 10 dollars went in on the last day, so there is nothing to compare. Feed on the days
        you pick, then you can send it back.
      </p>
    </section>
    <button type='button' className='toy-button toy-button-primary w-full' onClick={onAgain}>
      Play it again
    </button>
  </div>
)
