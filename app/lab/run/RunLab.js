'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChartRun } from '@/app/components/run/ChartRun'
import { readLines } from '@/app/lib/lines'
import { WEARS } from '@/app/components/pet/wear'
import { DEMO_CARDS, demoChart } from '@/app/lib/demo'
import { walkBondFor, walkTreatsFor } from '@/app/lib/game/rules'
import { SAMPLE_DAYS } from '@/app/lib/run/charts'

const SOL_MINT = 'So11111111111111111111111111111111111111112'

const PETS = [
  'happyToken',
  'moonToken',
  'healthyLarge',
  'stablecoin',
  'sadToken',
  'devastatedToken',
  'sleepyToken',
  'nervousToken',
  'thinToken',
  'stuckBag',
  'slowRug',
  'whaleDump',
  'pumpingMeme',
  'newsToken',
  'depeggedStablecoin',
  'deadToken'
]

const DAYS = [
  ...Object.entries(SAMPLE_DAYS).map(([key, day]) => ({ key, label: day.label })),
  { key: 'pet', label: 'The sample pet\'s own' },
  { key: 'none', label: 'No chart' },
  { key: 'sol', label: 'Real data: SOL' }
]

const ENERGIES = [
  { key: 'own', label: 'Its own' },
  { key: '10', label: '10 (slow)' },
  { key: '50', label: '50' },
  { key: '90', label: '90 (fast)' }
]

const WEAR_OPTIONS = [
  { key: 'own', label: 'Its own' },
  { key: 'none', label: 'Nothing' },
  ...WEARS.map((key) => ({ key, label: key }))
]

const PLAYERS = [
  { key: 'you', label: 'You' },
  { key: 'simple', label: 'Simple bot' },
  { key: 'perfect', label: 'Perfect bot' },
  { key: 'mash', label: 'Masher bot' }
]

const SIZES = [
  { key: 'phone', label: 'Phone', style: { width: 390, height: 720 } },
  { key: 'narrow', label: 'Phone 360', style: { width: 360, height: 720 } },
  { key: 'desktop', label: 'Desktop box', style: { width: '100%', maxWidth: 900, height: 600 } }
]

// As the app pays, with the app's own rules: the treats grabbed, and bond.
const payoutOf = (result) => ({ treats: walkTreatsFor(result), bond: walkBondFor(result) })

const loadSol = async (signal) => {
  let card = null
  const answer = await fetch(`/api/token/${ SOL_MINT }`, { signal })
  if (!answer.ok) throw new Error('The token did not load.')

  await readLines(answer, (line) => {
    if (line.card) card = line.card
  })

  if (!card?.pool) throw new Error('SOL has no pool to chart.')

  const query = new URLSearchParams({ pool: card.pool, token: SOL_MINT, range: '24h' })
  const chart = await fetch(`/api/chart?${ query }`, { signal })
  const data = await chart.json()
  if (!chart.ok || data.failed) throw new Error('The chart did not load.')

  return { state: card.state, points: data.points }
}

const IDLE = { status: 'idle' }
const LOADING = { status: 'loading' }

// SOL's pet and its real 24 hours, loaded once when asked for.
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
  return `Last: ${ last.treats } treats, ${ last.crumbs } of ${ last.total } crumbs, streak x${
    last.streak
  }`
}

const bestLineOf = (best) => ` · Best: ${ best.treats } treats, x${ best.streak }`

// The better of two walks: more treats, then a longer streak.
const betterOf = (best, walk) => {
  if (!best) return { treats: walk.treats, streak: walk.streak }
  if (walk.treats !== best.treats) return walk.treats > best.treats ? walk : best

  return walk.streak > best.streak ? { treats: walk.treats, streak: walk.streak } : best
}

// A sample day goes with a pet of another day, so the pet's change is set to the sample's own,
// as the app's would be.
const withChangeOf = (state, points) => {
  if (!state || !points || points.length < 2) return state

  const change = (points.at(-1).close - points[0].close) / points[0].close * 100

  const vitals = (state.vitals ?? []).map((vital) => {
    return vital.key === 'change24h' ? { ...vital, value: change } : vital
  })

  return { ...state, vitals }
}

const withEnergy = (state, energy) => {
  if (energy === 'own' || !state) return state

  return { ...state, energy: Number(energy) }
}

// /lab/run?bot shares the game with a test script, which plays it by pressing space.
const wantsBots = () => {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('bot')
}

const exposeForBots = (game) => {
  window.__run = game
}

export const RunLab = () => {
  const [pet, setPet] = useState('happyToken')
  const [day, setDay] = useState('wild')
  const [energy, setEnergy] = useState('own')
  const [size, setSize] = useState('phone')
  const [wear, setWear] = useState('own')
  const [player, setPlayer] = useState('you')
  const [round, setRound] = useState(0)
  const [best, setBest] = useState(null)
  const [last, setLast] = useState(null)
  const [payout, setPayout] = useState(null)
  const [answerPayout, setAnswerPayout] = useState(0)
  const [bots] = useState(wantsBots)

  const sol = useSol(pet === 'sol' || day === 'sol')

  const points = useMemo(() => {
    if (day === 'none') return []
    if (day === 'pet') return demoChart(DEMO_CARDS[pet === 'sol' ? 'healthyLarge' : pet], '24h')
    if (day !== 'sol') return SAMPLE_DAYS[day].points()

    return sol.status === 'ready' ? sol.points : null
  }, [day, pet, sol])

  const baseState = pet === 'sol' && sol.status === 'ready'
    ? sol.state
    : DEMO_CARDS[pet === 'sol' ? 'healthyLarge' : pet].state

  const dayState = day === 'sol' ? baseState : withChangeOf(baseState, points)
  const state = withEnergy(dayState, energy)
  const box = SIZES.find((row) => row.key === size).style

  // The best so far counts the walks before this one, so the end card can say "New best!".
  const again = () => {
    if (last) setBest((value) => betterOf(value, last))

    setRound((value) => value + 1)
    setLast(null)
    setPayout(null)
    setAnswerPayout(0)
  }

  // As the rules would: a right answer pays one treat.
  const onAnswer = ({ right }) => {
    setTimeout(() => setAnswerPayout(right ? 1 : 0), 300)
  }

  const onDone = (result) => {
    setLast(result)
    setTimeout(() => setPayout(payoutOf(result)), 400)
  }

  const pick = (setter) => (value) => {
    setter(value)
    again()
  }

  return (
    <div className='flex w-full max-w-4xl flex-col items-center gap-4'>
      <div className='toy-card flex w-full flex-wrap items-end gap-3 p-4'>
        <Choice label='Pet' value={pet} options={PET_OPTIONS} onChange={pick(setPet)} />
        <Choice label='Day' value={day} options={DAYS} onChange={pick(setDay)} />
        <Choice label='Energy' value={energy} options={ENERGIES} onChange={pick(setEnergy)} />
        <Choice label='Size' value={size} options={SIZES} onChange={pick(setSize)} />
        <Choice label='Wears' value={wear} options={WEAR_OPTIONS} onChange={pick(setWear)} />
        <Choice label='Player' value={player} options={PLAYERS} onChange={pick(setPlayer)} />
        <button type='button' className='toy-button' onClick={again}>Play again</button>
        <p className='text-xs font-bold' style={{ color: 'var(--muted)' }} data-testid='run-result'>
          {last ? lastLineOf(last) : 'No walk yet'}
          {last?.perfect ? ' · Perfect!' : ''}
          {best ? bestLineOf(best) : ''}
          {sol.status === 'loading' ? ' · Loading SOL…' : ''}
          {sol.status === 'failed' ? ` · ${ sol.message }` : ''}
        </p>
      </div>
      <div
        className='relative overflow-hidden rounded-3xl'
        style={{ ...box, border: '2.5px solid var(--edge)', maxWidth: '100%' }}
        data-testid='run-box'
      >
        {points
          ? (
            <ChartRun
              key={[pet, day, energy, size, wear, player, round].join('-')}
              state={state}
              points={points}
              best={best}
              payout={payout?.treats}
              bond={payout?.bond}
              onDone={onDone}
              onClose={again}
              wear={wear === 'own' ? null : wear}
              autoplay={player === 'you' ? undefined : player}
              onAnswer={onAnswer}
              answerPayout={answerPayout}
              onTick={bots ? exposeForBots : undefined}
            />
          )
          : <p className='p-6 text-sm font-bold'>Loading the chart…</p>}
      </div>
    </div>
  )
}
