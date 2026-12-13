'use client'

import { sendTreats, TreatCounter } from '@/app/components/habitat/TreatCounter'
import { AnswerMark } from '@/app/components/world/AnswerMark'
import { play } from '@/app/lib/sound'
import { FarmBanner } from '@/app/components/world/FarmBanner'
import { useState } from 'react'
import { FrogBadge, WeatherFrog, moodOf } from '@/app/components/mood/WeatherFrog'
import { PIXEL_COLOURS } from '@/app/components/pet/pixel/scale'
import { Sheet } from '@/app/components/sheet/Sheet'
import { formatLocalDay, formatPrice } from '@/app/lib/format'
import { isRightPick } from '@/app/lib/mood/quiz'
import {
  CREDIT_LINE,
  MOOD_WORDS,
  QUIZ_WORDS,
  moodHeadOf,
  resultLineOf
} from '@/app/lib/mood/words'

const MUTED = { color: 'var(--muted)' }
const SOFT = { color: 'var(--ink-soft)' }

const FROG = 168
const STRIP_HEIGHT = 96
const DOT = 8
const TODAY_DOT = 13

// Room around the dots inside the strip's box, so a 0 or a 100 is not cut in half.
const PAD_X = 10
const PAD_Y = 8

// What each call gave, for "Show the data".
const CALL_WORDS = {
  '/global': 'the value today',
  '/global/fear_and_greed_chart': 'one value a day, the last year',
  '/coins/{id}/market_chart': 'the coin\'s daily prices, the last year'
}

// The jar's scale (WeatherFrog.js), one row per mood: its values and its colour.
const BANDS = [
  { mood: 'extreme_fear', from: 0, to: 30, colour: PIXEL_COLOURS.red },
  { mood: 'fear', from: 30, to: 45, colour: PIXEL_COLOURS.orange },
  { mood: 'neutral', from: 45, to: 55, colour: PIXEL_COLOURS.gold },
  { mood: 'greed', from: 55, to: 70, colour: PIXEL_COLOURS.queasy },
  { mood: 'extreme_greed', from: 70, to: 100, colour: PIXEL_COLOURS.greenDeep }
]

const colourOf = (value) => {
  const band = BANDS.find((row) => row.mood === moodOf(value))

  return band?.colour ?? 'var(--muted)'
}

const utcDay = (ms) => formatLocalDay(ms, 'UTC')

// The end bands reach the box's edges, past the room kept for the dots.
const bandStyle = (band) => ({
  left: -PAD_X,
  right: -PAD_X,
  bottom: band.from === 0 ? -PAD_Y : `${ band.from }%`,
  top: band.to === 100 ? -PAD_Y : `${ 100 - band.to }%`,
  background: band.colour,
  opacity: 0.2
})

const dotStyle = (day, index, count) => {
  const size = index === count - 1 ? TODAY_DOT : DOT

  return {
    width: size,
    height: size,
    left: `${ (index / (count - 1)) * 100 }%`,
    bottom: `${ day.value }%`,
    transform: 'translate(-50%, 50%)',
    background: colourOf(day.value),
    boxShadow: '0 0 0 1.5px var(--paper)'
  }
}

const SCALE_CLASS = 'flex flex-col justify-between text-[10px] font-extrabold leading-none'

// The last 30 days on the jar's own scale, 0 at the bottom and 100 at the top, each dot in its
// mood's colour and today's a bit bigger. A scared month sits low in the red band.
const Strip = ({ days }) => {
  if (days.length < 2) return null

  return (
    <section aria-label='The last 30 days' className='flex gap-1.5'>
      <div className={SCALE_CLASS} style={{ ...MUTED, height: STRIP_HEIGHT + 2 * PAD_Y }}>
        <span>100</span>
        <span>0</span>
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div
          className='relative overflow-hidden rounded-xl border-2'
          style={{ height: STRIP_HEIGHT + 2 * PAD_Y, borderColor: 'var(--line)' }}
        >
          <div className='absolute' style={{ inset: `${ PAD_Y }px ${ PAD_X }px` }}>
            {BANDS.map((band) => (
              <span key={band.mood} className='absolute' style={bandStyle(band)} />
            ))}
            {days.map((day, index) => (
              <span
                key={day.t}
                className='absolute rounded-full'
                style={dotStyle(day, index, days.length)}
              />
            ))}
          </div>
        </div>
        <div className='flex justify-between text-xs font-bold' style={MUTED}>
          <span>{utcDay(days[0].t)}</span>
          <span>{utcDay(days.at(-1).t)}</span>
        </div>
      </div>
    </section>
  )
}

const PICK_CLASS = [
  'flex min-h-16 items-center gap-2 rounded-2xl border-[2.5px] px-3 py-2 text-left',
  'text-sm font-extrabold active:translate-y-[2px] disabled:opacity-50'
].join(' ')

const PICKS = [
  { pick: 'low', value: 8, words: QUIZ_WORDS.low },
  { pick: 'high', value: 92, words: QUIZ_WORDS.high }
]

const Picks = ({ onPick, disabled }) => (
  <div className='grid grid-cols-2 gap-2'>
    {PICKS.map((row) => (
      <button
        key={row.pick}
        type='button'
        className={PICK_CLASS}
        style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
        disabled={disabled}
        onClick={(event) => onPick(row.pick, event.currentTarget)}
      >
        <FrogBadge value={row.value} size={36} className='shrink-0' />
        {row.words}
      </button>
    ))}
  </div>
)

const PAID_CLASS = 'flex flex-col gap-1.5 border-b-2 py-2.5 last:border-b-0'

const TAG_CLASS = 'rounded-full px-2 py-0.5 text-[11px] font-black uppercase tracking-wide'
const TAG_STYLE = { background: 'var(--accent)', color: 'var(--paper)' }

// A thin bar per row, its length the price against the dearest of the three.
const PaidRow = ({ label, paid, most, cheapest }) => (
  <li className={PAID_CLASS} style={{ borderColor: 'var(--line)' }}>
    <span className='flex items-baseline justify-between gap-3'>
      <span className='flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold'>
        {label}
        {cheapest && (
          <span className={TAG_CLASS} style={TAG_STYLE}>
            {QUIZ_WORDS.cheapest}
          </span>
        )}
      </span>
      <span className={`text-base ${ cheapest ? 'font-black' : 'font-extrabold' }`}>
        {formatPrice(paid)}
      </span>
    </span>
    <span
      aria-hidden='true'
      className='block h-1.5 rounded-full'
      style={{
        width: `${ (paid / most) * 100 }%`,
        background: cheapest ? 'var(--accent)' : 'var(--line)'
      }}
    />
  </li>
)

const paidRowsOf = (quiz) => {
  const rows = [
    { key: 'low', label: QUIZ_WORDS.low, paid: quiz.low.paid },
    { key: 'high', label: QUIZ_WORDS.high, paid: quiz.high.paid },
    { key: 'every', label: QUIZ_WORDS.every, paid: quiz.plan.paid }
  ]

  const most = Math.max(...rows.map((row) => row.paid))
  const least = Math.min(...rows.map((row) => row.paid))

  return rows.map((row) => ({ ...row, most, cheapest: row.paid === least }))
}

const Reveal = ({ quiz, symbol, result }) => (
  <>
    {result && (
      <p role='status' className='flex items-center gap-2 text-lg font-black'>
        <AnswerMark right={result.right} />
        {resultLineOf(result)}
      </p>
    )}
    <div className='flex flex-col gap-1'>
      <p className='text-sm font-bold' style={SOFT}>{QUIZ_WORDS.paidHead(symbol)}</p>
      <ul
        className='rounded-2xl border-2 px-4'
        style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
      >
        {paidRowsOf(quiz).map(({ key, ...row }) => <PaidRow key={key} {...row} />)}
      </ul>
    </div>
    <p className='text-base font-extrabold'>{QUIZ_WORDS.close}</p>
    <p className='text-xs font-bold' style={MUTED}>{QUIZ_WORDS.source}</p>
  </>
)

const Quiz = ({ quiz, symbol, game }) => {
  const [result, setResult] = useState(null)
  const done = Boolean(result) || game.frogDone

  const pick = (choice, from) => {
    const right = isRightPick(quiz.answer, choice)
    const change = game.answerFrog({ right })

    play(right ? 'right' : 'wrong')
    sendTreats({ amount: change?.treats, from })
    setResult({ answer: quiz.answer, right, treats: change?.treats ?? 0 })
  }

  return (
    <section className='flex flex-col gap-3'>
      <h3 className='font-display text-lg font-bold'>{QUIZ_WORDS.title}</h3>
      <p className='text-base font-bold'>{QUIZ_WORDS.ask(symbol)}</p>
      {!done && <Picks onPick={pick} disabled={!game.ready} />}
      {done && <Reveal quiz={quiz} symbol={symbol} result={result} />}
      {done && !result && <p className='text-sm font-bold' style={SOFT}>{QUIZ_WORDS.tomorrow}</p>}
    </section>
  )
}

const Source = ({ source }) => {
  const [open, setOpen] = useState(false)

  return (
    <div className='flex flex-col gap-1 text-xs font-bold' style={MUTED}>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span>{CREDIT_LINE}</span>
        <label className='flex cursor-pointer items-center gap-2 text-sm' style={SOFT}>
          <input
            type='checkbox'
            className='h-5 w-5'
            style={{ accentColor: 'var(--accent)' }}
            checked={open}
            onChange={(event) => setOpen(event.target.checked)}
          />
          Show the data
        </label>
      </div>
      {open && (
        <ul className='flex flex-col gap-0.5'>
          {source.endpoints.map((endpoint) => (
            <li key={endpoint}>
              GET {endpoint}: {CALL_WORDS[endpoint] ?? 'used here'}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * Market mood: CoinGecko's Fear and Greed index as the weather frog, its last 30 days, and the
 * frog's question of the day about one coin's year. Real values only: without them the habitat
 * shows no frog, so this never opens.
 * @param {{ mood: { value: number, days: Object[], quiz: Object|null, source: Object },
 *   coin: { coinId: string, symbol: string }, game: Object, onClose: () => void }} props
 */
export const MoodSheet = ({ mood, coin, game, onClose }) => {
  const kind = moodOf(mood.value)
  const quiz = mood.quiz?.coinId === coin.coinId ? mood.quiz : null

  return (
    <Sheet label='Market mood' onClose={onClose} tools={<TreatCounter treats={game.treats} />}>
      <div className='farm-panel weather-panel flex flex-col gap-4 pb-8'>
        <FarmBanner title='Market mood' place='pond'>
          <WeatherFrog value={mood.value} size={FROG} />
        </FarmBanner>
        <div className='flex flex-col items-center gap-1.5 text-center'>
          <p className='text-xl font-black leading-tight'>{moodHeadOf(kind, mood.value)}</p>
          <p className='text-base font-bold' style={SOFT}>{MOOD_WORDS[kind]?.line}</p>
        </div>
        <Strip days={mood.days ?? []} />
        {quiz && <Quiz quiz={quiz} symbol={coin.symbol} game={game} />}
        <Source source={mood.source} />
      </div>
    </Sheet>
  )
}
