'use client'

import { useEffect, useMemo, useState } from 'react'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { WEARS } from '@/app/components/pet/wear'
import { DEMO_CARDS } from '@/app/lib/demo'
import { isBackedPet } from '@/app/lib/game/lightPet'
import { readLines } from '@/app/lib/lines'
import { BOTS, playRound } from '@/app/lib/plan/bots'
import { SAMPLE_MONTHS } from '@/app/lib/plan/charts'
import { dailyPointsOf } from '@/app/lib/plan/daily'
import { LADDER, LADDER_TWO, ladderDaysOf } from '@/app/lib/plan/ladder'
import { spendOf, windowOf } from '@/app/lib/plan/round'
import { PLAN_FED_TO_PAY } from '@/app/lib/school/rules'

const SOL_MINT = 'So11111111111111111111111111111111111111112'

// Stablecoins and staking tokens are out of Beat the plan, as in the game (isBackedPet).
const hasMonth = (key) => !isBackedPet(DEMO_CARDS[key].state)

const PETS = [
  'happyToken',
  'moonToken',
  'healthyLarge',
  'sadToken',
  'sleepyToken',
  'thinToken'
].filter(hasMonth)

const LADDER_PREFIX = 'ladder-'

// The calm stablecoin month stays in the fairness tests, not in the lab: it is not offered.
const isOffered = ([key]) => key !== 'calm'

const MONTHS = [
  ...Object.entries(SAMPLE_MONTHS).filter(isOffered).map(([key, month]) => {
    return { key, label: month.label }
  }),
  { key: 'sol', label: 'Real data: SOL' },
  { key: 'daily', label: 'Daily month (hidden coin)' },
  { key: 'tiny', label: 'Tiny price: ends at $0.00000000064' },
  ...[...LADDER, ...LADDER_TWO].map((month, index) => ({
    key: `${ LADDER_PREFIX }${ month.key }`,
    label: `Ladder ${ index + 1 }: ${ month.name }`
  }))
]

// The wild month scaled to end at a price with nine zeros after the point, to see the counted
// zeros ($0.0₉64) on every card.
const TINY_LAST = 0.00000000064

const tinyMonthOf = () => {
  const points = SAMPLE_MONTHS.wild.points()
  const scale = TINY_LAST / points.at(-1).close

  return points.map((point) => ({ ...point, close: point.close * scale }))
}

// A ladder month's key, or null for any other month.
const ladderKeyOf = (month) => {
  return month.startsWith(LADDER_PREFIX) ? month.slice(LADDER_PREFIX.length) : null
}

const WEAR_OPTIONS = [
  { key: 'own', label: 'Its own' },
  { key: 'none', label: 'Nothing' },
  ...WEARS.map((key) => ({ key, label: key }))
]

// A friend's round on the same days, for the challenge's end card: a bot's, with or without
// its buys (an old link has none), and once with a long name.
const FRIENDS = [
  { key: 'none', label: 'No friend' },
  { key: 'dip', label: 'Friend: Dip bot', bot: 'dip', name: 'Your friend', buys: true },
  { key: 'chase', label: 'Friend: Chase bot', bot: 'chase', name: 'Your friend', buys: true },
  { key: 'old', label: 'Friend, old link (no buys)', bot: 'eager', name: 'Your friend', buys: false },
  { key: 'named', label: 'Friend with a long name', bot: 'dip', name: 'Alexandrina', buys: true }
]

const rivalOf = (friend, points, round) => {
  if (!friend.bot || !points) return null

  const days = windowOf(points, Date.now(), round)
  const played = playRound(days, BOTS[friend.bot](days))
  const buys = friend.buys ? spendOf(played.round.buys) : undefined

  return { label: friend.name, paid: played.paid, buys }
}

// A real month says which days it is.
const datesOf = (points, round) => {
  const days = windowOf(points, Date.now(), round)

  return { from: days[0].t, to: days.at(-1).t }
}

const PLAYERS = [
  { key: 'you', label: 'You' },
  { key: 'dip', label: 'Dip bot' },
  { key: 'bottom', label: 'Bottom bot' },
  { key: 'chase', label: 'Chase bot' },
  { key: 'copy', label: 'Copy the plan' },
  { key: 'best', label: 'Cheat: cheapest days' },
  { key: 'worst', label: 'Cheat: dearest days' }
]

const RECORDS = [
  { key: '0-0', label: 'First round', record: null },
  {
    key: '1-0',
    label: 'Second round (you 1, plan 0)',
    record: { you: 1, plan: 0, rounds: 1, best: 0.02, worst: 0.02 }
  },
  {
    key: '1-4',
    label: 'You 1, plan 4',
    record: { you: 1, plan: 4, rounds: 5, best: 0.031, worst: -0.124 }
  },
  {
    key: '4-1',
    label: 'You 4, plan 1',
    record: { you: 4, plan: 1, rounds: 5, best: 0.097, worst: -0.02 }
  }
]

const SIZES = [
  { key: 'phone', label: 'Phone', style: { width: 390, height: 720 } },
  { key: 'narrow', label: 'Phone 360', style: { width: 360, height: 720 } },
  { key: 'phone-tall', label: 'Phone screen 390 x 844', style: { width: 390, height: 844 } },
  { key: 'narrow-tall', label: 'Phone screen 360 x 800', style: { width: 360, height: 800 } },
  { key: 'tall', label: 'Phone screen 390 x 844', style: { width: 390, height: 844 } },
  { key: 'small', label: 'Small phone', style: { width: 320, height: 600 } },
  { key: 'desktop', label: 'Desktop box', style: { width: '100%', maxWidth: 900, height: 600 } }
]

// As the app pays: 1 treat for a round with at least 3 dollars fed by hand, nothing extra for
// paying less than the plan. The lab has no daily limit, so too few fed is the only reason for 0.
const payoutOf = ({ fed }) => (fed >= PLAN_FED_TO_PAY ? 1 : 0)

const loadSol = async (signal) => {
  let card = null
  const answer = await fetch(`/api/token/${ SOL_MINT }`, { signal })
  if (!answer.ok) throw new Error('The token did not load.')

  await readLines(answer, (line) => {
    if (line.card) card = line.card
  })

  if (!card?.pool) throw new Error('SOL has no pool to chart.')

  const query = new URLSearchParams({ pool: card.pool, token: SOL_MINT, range: '90d' })
  const chart = await fetch(`/api/chart?${ query }`, { signal })
  const data = await chart.json()
  if (!chart.ok || data.failed) throw new Error('The chart did not load.')

  return { state: card.state, points: data.points }
}

const IDLE = { status: 'idle' }
const LOADING = { status: 'loading' }

// Today's daily month from /api/daily, loaded once when asked for.
const useDaily = (wanted) => {
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!wanted) return

    const controller = new AbortController()

    fetch('/api/daily', { signal: controller.signal })
      .then((answer) => answer.json())
      .then((daily) => setResult({ status: 'ready', daily }))
      .catch((problem) => {
        if (problem.name !== 'AbortError') setResult({ status: 'failed', message: problem.message })
      })

    return () => controller.abort()
  }, [wanted])

  if (!wanted) return IDLE

  return result ?? LOADING
}

// SOL's pet and its real 90 days, loaded once when asked for.
const useSol = (wanted) => {
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!wanted) return

    const controller = new AbortController()

    loadSol(controller.signal)
      .then((sol) => setResult({ status: 'ready', ...sol }))
      .catch((problem) => {
        if (problem.name !== 'AbortError') setResult({ status: 'failed', message: problem.message })
      })

    return () => controller.abort()
  }, [wanted])

  if (!wanted) return IDLE

  return result ?? LOADING
}

const Choice = ({ label, value, options, onChange }) => (
  <label className='flex flex-col gap-1 text-xs font-extrabold'>
    {label}
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className='toy-input !min-h-10 text-sm'
    >
      {options.map((option) => (
        <option key={option.key} value={option.key}>{option.label}</option>
      ))}
    </select>
  </label>
)

const PET_OPTIONS = [
  ...PETS.map((key) => ({ key, label: `${ DEMO_CARDS[key].state.symbol } (${ key })` })),
  { key: 'sol', label: 'SOL (real, with its chart)' }
]

const lastLineOf = (last) => {
  const paid = `paid ${ last.paid.toPrecision(4) }, plan ${ last.planPaid.toPrecision(4) }`

  const by = `by ${ (last.by * 100).toFixed(1) }%`

  return `Last: ${ last.outcome }, ${ paid }, ${ by }, fed ${ last.fed }`
}

// /lab/plan?bot shares the game with a test script.
const wantsBots = () => {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('bot')
}

// /lab/plan?share puts a small Share button under "Done", to see the end card fit with one.
const wantsShare = () => {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('share')
}

const SHARE_BUTTON = (
  <button type='button' className='toy-button w-full !min-h-9 text-sm'>Share</button>
)

const exposeForBots = (game) => {
  window.__plan = game
}

export const PlanLab = () => {
  const [pet, setPet] = useState('happyToken')
  const [month, setMonth] = useState('wild')
  const [size, setSize] = useState('phone')
  const [wear, setWear] = useState('own')
  const [player, setPlayer] = useState('you')
  const [recordKey, setRecordKey] = useState('0-0')
  const [friendKey, setFriendKey] = useState('none')
  const [round, setRound] = useState(0)
  const [last, setLast] = useState(null)
  const [payout, setPayout] = useState(null)
  const [bots] = useState(wantsBots)
  const [share] = useState(wantsShare)

  const sol = useSol(pet === 'sol' || month === 'sol')
  const daily = useDaily(month === 'daily')
  const mystery = month === 'daily' && daily.status === 'ready' ? daily.daily : null

  const state = pet === 'sol' && sol.status === 'ready'
    ? sol.state
    : DEMO_CARDS[pet === 'sol' ? 'healthyLarge' : pet].state

  const ladderKey = ladderKeyOf(month)

  const points = useMemo(() => {
    if (ladderKey) return ladderDaysOf(ladderKey, state.priceUsd)
    if (month === 'tiny') return tinyMonthOf()
    if (month === 'daily') return mystery ? dailyPointsOf(mystery) : null
    if (month !== 'sol') return SAMPLE_MONTHS[month].points()

    return sol.status === 'ready' ? sol.points : null
  }, [month, sol, ladderKey, state, mystery])

  const friend = FRIENDS.find((row) => row.key === friendKey)
  const rival = useMemo(() => rivalOf(friend, points, round), [friend, points, round])
  const dates = month === 'sol' && points ? datesOf(points, round) : null

  const box = SIZES.find((row) => row.key === size).style
  const { record } = RECORDS.find((row) => row.key === recordKey)

  const again = () => {
    setRound((value) => value + 1)
    setLast(null)
    setPayout(null)
  }

  const onDone = (result) => {
    setLast(result)
    setTimeout(() => setPayout(payoutOf(result)), 400)
  }

  const pick = (setter) => (value) => {
    setter(value)
    again()
  }

  const key = [pet, month, size, wear, player, recordKey, friendKey, round].join('-')

  return (
    <div className='flex w-full max-w-4xl flex-col items-center gap-4'>
      <div className='toy-card flex w-full flex-wrap items-end gap-3 p-4'>
        <Choice label='Pet' value={pet} options={PET_OPTIONS} onChange={pick(setPet)} />
        <Choice label='Month' value={month} options={MONTHS} onChange={pick(setMonth)} />
        <Choice label='Size' value={size} options={SIZES} onChange={pick(setSize)} />
        <Choice label='Wears' value={wear} options={WEAR_OPTIONS} onChange={pick(setWear)} />
        <Choice label='Player' value={player} options={PLAYERS} onChange={pick(setPlayer)} />
        <Choice label='Score' value={recordKey} options={RECORDS} onChange={pick(setRecordKey)} />
        <Choice label='Friend' value={friendKey} options={FRIENDS} onChange={pick(setFriendKey)} />
        <button type='button' className='toy-button' onClick={again}>Play again</button>
        <p
          className='text-xs font-bold'
          style={{ color: 'var(--muted)' }}
          data-testid='plan-result'
        >
          {last ? lastLineOf(last) : 'No round yet'}
          {sol.status === 'loading' ? ' · Loading SOL…' : ''}
          {sol.status === 'failed' ? ` · ${ sol.message }` : ''}
          {daily.status === 'failed' ? ` · ${ daily.message }` : ''}
        </p>
      </div>
      <div
        className='relative overflow-hidden rounded-3xl'
        style={{ ...box, border: '2.5px solid var(--edge)', maxWidth: '100%' }}
        data-testid='plan-box'
      >
        {points
          ? (
            <PlanRun
              key={key}
              state={state}
              points={points}
              record={record}
              round={round}
              payout={payout ?? undefined}
              unpaid={payout === 0 ? 'fed' : null}
              onDone={onDone}
              onClose={again}
              wear={wear === 'own' ? null : wear}
              autoplay={player === 'you' ? undefined : player}
              month={ladderKey}
              madeUp={ladderKey !== null || !['sol', 'daily'].includes(month)}
              mystery={mystery}
              rival={rival}
              dates={dates}
              onTick={bots ? exposeForBots : undefined}
              endExtra={share ? SHARE_BUTTON : null}
            />
          )
          : <p className='p-6 text-sm font-bold'>Loading the chart…</p>}
      </div>
    </div>
  )
}
