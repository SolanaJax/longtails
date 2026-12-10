'use client'

import { useEffect, useState } from 'react'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { HeadToHead, NotCounted, isCounted } from '@/app/components/share/HeadToHead'
import { ShareSheet } from '@/app/components/share/ShareSheet'
import { LOGO_STATE } from '@/app/components/shell/LogoPet'
import { dailyRevealOf } from '@/app/lib/daily'
import { buysOf, paidOfBuys } from '@/app/lib/share/buys'
import {
  dailyAnswerCardOf,
  dailyReadyLineOf,
  dailyResultOf,
  loadDailyMonth
} from '@/app/lib/share/daily'
import { drawnStateOf, drawnWearOf } from '@/app/lib/share/draw'

// A friend's daily month on its share page: the same real 30 days, coin hidden, played right
// here with no wallet against the friend's own buys. Then the coin, who paid less, and a way to
// send it back. An older number still plays that number's month. Nothing is stored: a round
// played here pays nothing and counts nowhere, not even as the visitor's daily.

const FRIEND = 'Your friend'
const LUCK = 'Same 30 days for everyone. One month is mostly luck.'
const FAILED = 'This daily month could not be loaded. Please try again in a minute.'

const NOTE_STYLE = { color: 'var(--ink-soft)' }

const LOADING = { loading: true }

// The month of daily number `number` (loadDailyMonth): { days, answer } once loaded, { notYet }
// or { failed }. `retry` loads it again.
const useDailyMonth = (number) => {
  const [month, setMonth] = useState(LOADING)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let live = true

    loadDailyMonth(number)
      .catch(() => ({ failed: true }))
      .then((loaded) => live && setMonth(loaded))

    return () => {
      live = false
    }
  }, [number, tries])

  const retry = () => {
    setMonth(LOADING)
    setTries((count) => count + 1)
  }

  return { ...month, retry }
}

const Failed = ({ month }) => (
  <div className='flex flex-col gap-2'>
    <Note>{FAILED}</Note>
    <button type='button' className='toy-button toy-button-primary w-full' onClick={month.retry}>
      Try again
    </button>
  </div>
)

// A link to a daily month whose day has not come yet: what the daily month is. The page's
// wallet field under it is the way in.
const NotYet = ({ number }) => (
  <section className='toy-card flex flex-col gap-3 p-4' aria-label='Not out yet'>
    <h2 className='font-display text-xl font-bold'>Daily month {number} is not out yet</h2>
    <p className='text-sm font-bold'>
      The daily month is the same real 30 days of one coin for everyone, a new one each day. The
      coin&apos;s name stays hidden until the end.
    </p>
  </section>
)

// What a daily page shows while the month is not ready to play, or null once it is.
const waitingOf = (number, month) => {
  if (month.notYet) return <NotYet number={number} />
  if (month.failed) return <Failed month={month} />
  if (!month.days) return <Note>Getting the month…</Note>

  return null
}

// A daily link has the buys but not how many were fed by hand, so both boxes say the same thing
// the buys can tell: "Fed on 4 days".
const daysWords = (buys) => (buys.length === 1 ? 'Fed on 1 day' : `Fed on ${ buys.length } days`)

const Note = ({ children }) => <p className='text-sm font-bold' style={NOTE_STYLE}>{children}</p>

// Both rounds on the month's own prices, "You" first, worked out again from the buys.
const Result = ({ days, number, mine, theirs, top, lines }) => {
  const result = dailyResultOf(days, mine, theirs)

  return (
    <HeadToHead
      days={days}
      top={top ?? <p className='font-display text-lg font-bold'>Daily month {number}</p>}
      headline={`${ result.between.line }.`}
      mine={{ ...result.you, note: daysWords(mine.buys) }}
      theirs={{ ...result.friend, label: FRIEND, note: daysWords(theirs.buys) }}
      plan={result.plan}
      lines={lines}
    />
  )
}

const Reveal = ({ answer }) => {
  const reveal = dailyRevealOf(answer)

  return (
    <div className='flex flex-col gap-1'>
      <p className='font-display text-lg font-bold leading-tight'>{reveal.title}</p>
      <p className='text-sm font-bold'>{reveal.line}</p>
    </div>
  )
}

const SendBack = ({ card, mine }) => {
  const [open, setOpen] = useState(false)
  const back = dailyAnswerCardOf(card, mine)

  if (!back) return <Note>Feed at least once by hand to send it back.</Note>

  if (!open) {
    return (
      <button
        type='button'
        className='toy-button toy-button-primary w-full flex-col !items-center !gap-0 !py-2'
        onClick={() => setOpen(true)}
      >
        Send it back
        <span className='text-xs font-bold opacity-75'>Your friend sees both rounds</span>
      </button>
    )
  }

  return (
    <section className='toy-card flex flex-col gap-3 p-4'>
      <h2 className='font-display text-xl font-bold'>Send it back</h2>
      <ShareSheet card={back} />
    </section>
  )
}

const Stage = ({ card, month, onDone, onClose }) => {
  const rival = { label: FRIEND, paid: paidOfBuys(month.days, card.buys), buys: card.buys }

  return (
    <div className='fixed inset-0 z-50 flex flex-col' style={{ background: 'var(--bg)' }}>
      <div className='relative mx-auto h-full w-full max-w-5xl min-h-0'>
        <PlanRun
          state={card.pet ? drawnStateOf(card.pet) : LOGO_STATE}
          wear={card.pet ? drawnWearOf(card.pet) : null}
          points={month.days}
          mystery={month.answer}
          readyLine={dailyReadyLineOf(card)}
          record={null}
          first
          rival={rival}
          onDone={onDone}
          onClose={onClose}
        />
      </div>
    </div>
  )
}

const PlayButton = ({ number, onPlay }) => (
  <button
    type='button'
    className='toy-button toy-button-primary w-full flex-col !items-center !gap-0 !py-3 text-xl'
    onClick={onPlay}
  >
    Play daily month {number}
    <span className='text-sm font-bold opacity-80'>About 35 seconds, no wallet, coin hidden</span>
  </button>
)

/**
 * The play button for a daily card, its round, the coin, who paid less and the way back.
 * @param {{ card: Object }} props A sound daily card
 */
export const DailyPlay = ({ card }) => {
  const month = useDailyMonth(card.number)
  const [playing, setPlaying] = useState(false)
  const [mine, setMine] = useState(null)

  const done = ({ paid, fed, spend, counts }) => setMine({ paid, fed, spend, counts })
  const again = () => setPlaying(true)
  const waiting = waitingOf(card.number, month)

  if (waiting) return waiting

  if (playing) {
    return <Stage card={card} month={month} onDone={done} onClose={() => setPlaying(false)} />
  }

  if (!mine) return <PlayButton number={card.number} onPlay={again} />
  if (!isCounted(mine)) return <NotCounted onAgain={again} />

  return (
    <div className='flex flex-col gap-3'>
      <Result
        days={month.days}
        number={card.number}
        mine={{ buys: buysOf(mine.spend) }}
        theirs={{ buys: card.buys }}
        top={<Reveal answer={month.answer} />}
        lines={[dailyRevealOf(month.answer).honest, LUCK]}
      />
      <SendBack card={card} mine={mine} />
    </div>
  )
}

/**
 * The answer to a daily card, for the sender: both rounds, who paid less and the luck line. The
 * coin stays hidden: someone else may open the link before playing.
 * @param {{ card: Object }} props A sound daily answer card
 */
export const DailyAnswerView = ({ card }) => {
  const month = useDailyMonth(card.number)
  const waiting = waitingOf(card.number, month)

  if (waiting) return waiting

  return (
    <Result
      days={month.days}
      number={card.number}
      mine={{ buys: card.buys }}
      theirs={{ buys: card.backBuys }}
      lines={['Same 30 days for everyone, coin hidden. One month is mostly luck.']}
    />
  )
}
