'use client'

import { useEffect, useRef, useState } from 'react'
import { panelOf } from '@/app/components/sheet/panelOf'
import { createPortal } from 'react-dom'
import { sendTreats } from '@/app/components/habitat/TreatCounter'
import { useBackClose } from '@/app/components/shell/useBackClose'
import { useFocusTrap } from '@/app/components/shell/useFocusTrap'
import { demoChart } from '@/app/lib/demo'
import { SAMPLE_DAYS } from '@/app/lib/run/charts'

// The walk opens over everything: full screen on a phone, a centred box on a wide screen. The
// level is the pet's last 24 hours of prices, the same chart its sheet shows.

const ChartRun = panelOf(() => import('@/app/components/run/ChartRun')
  .then((mod) => mod.ChartRun), { inside: true, close: true })

const RANGE = '24h'

const SCRIM_CLASS = 'animate-fade fixed inset-0 z-[70] flex items-center justify-center sm:p-6'

const BOX_CLASS = [
  'animate-sheet relative flex h-full w-full flex-col overflow-hidden outline-none',
  'sm:h-[min(88dvh,720px)] sm:max-w-3xl sm:rounded-[28px] sm:border-[2.5px]'
].join(' ')

const FAILED = 'Could not load today\'s chart. Try again in a minute.'
const WAIT = 'Getting today\'s chart…'

// The sample habitat walks its made-up chart, so it works with no network. A pet with no
// made-up chart walks one of the walk game's sample days.
const sampleChartOf = (card) => {
  const points = demoChart(card, RANGE)
  if (points.length >= 2) return points

  return SAMPLE_DAYS[card.state.isStablecoin ? 'calm' : 'wild'].points()
}

/**
 * The chart query: the pet's top pool, and its listed coin when it has one, so the server can
 * use that coin's history when the pool's is short.
 * @param {{ card: Object, range: string }} ask
 */
export const chartQueryOf = ({ card, range }) => new URLSearchParams({
  pool: card.pool,
  token: card.state.address,
  range,
  ...(card.coinId ? { coin: card.coinId } : {})
})

// Said under a chart that is not from the pet's own pool (the server's `from`).
export const CHART_FROM_WORDS = {
  otherPool: 'Price from another pool',
  coin: 'Price from the listed coin'
}

// The walk and Beat the plan name the pet in their titles by its symbol, like the habitat, the
// Next button and the lessons do: "SOL", never "Wrapped SOL". The run screens read state.name.
export const shortNamed = (state) => ({ ...state, name: state.symbol || state.name })

// A coin with no pool has no chart to wait for: no prices, not a failure. The walk then walks
// its no-chart day and Beat the plan says the coin has too few days of prices.
const NO_POOL_CHART = { points: [], from: null }

/**
 * A pet's chart from the server: { points, from }, the closes in USD, oldest first, and where
 * they came from ('pool', 'otherPool' or 'coin'), or null when it cannot be had.
 * @param {{ card: Object, range: string, signal?: AbortSignal }} ask
 */
export const fetchChart = async ({ card, range, signal }) => {
  if (card.chart?.can === false) return NO_POOL_CHART

  const response = await fetch(`/api/chart?${ chartQueryOf({ card, range }) }`, { signal })
  if (!response.ok) return null

  const answer = await response.json()
  if (answer.failed) return null

  return { points: answer.points ?? [], from: answer.from ?? 'pool' }
}

const loadWalkChart = async ({ card, demo, signal }) => {
  if (demo) return sampleChartOf(card)

  return fetchChart({ card, range: RANGE, signal })
}

// A loader answers the points alone (a made-up sample chart) or { points, from }.
const loadedOf = (answer) => (Array.isArray(answer) ? { points: answer, from: 'pool' } : answer)

/**
 * Loads a chart once: { points, from, failed }. points stays null until it loads, and may hold
 * fewer than two prices: the walk then walks a flat day, the plan game says it is too short.
 * @param {{ card: Object, demo: boolean, load?: Function }} ask
 */
export const useChart = ({ card, demo, load = loadWalkChart }) => {
  const [chart, setChart] = useState({ points: null, from: null, failed: false })

  useEffect(() => {
    const controller = new AbortController()

    load({ card, demo, signal: controller.signal })
      .then((answer) => {
        const { points = null, from = null } = loadedOf(answer) ?? {}
        const loaded = Array.isArray(points)
        setChart({ points: loaded ? points : null, from, failed: !loaded })
      })
      .catch((problem) => {
        if (problem.name !== 'AbortError') setChart({ points: null, from: null, failed: true })
      })

    return () => controller.abort()
  }, [card, demo, load])

  return chart
}

// Escape and the back button close the walk only, not the sheet under it, and focus stays
// inside until it closes, then goes back to what opened it. `onBack` is for an overlay whose
// back button does something else than Escape; it does what Escape does when left out.
export const useOwnKeys = (box, onClose, onBack = null) => {
  const closeRef = useRef(onClose)
  const backRef = useRef(onBack)

  useEffect(() => {
    closeRef.current = onClose
    backRef.current = onBack
  })

  useBackClose(() => (backRef.current ?? closeRef.current)())
  useFocusTrap(box)

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return

      event.stopImmediatePropagation()
      closeRef.current()
    }

    window.addEventListener('keydown', onKey, true)

    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}

const forFunText = ({ game, pet }) => {
  if (!game) return 'Just for fun. No treats here.'

  if (!pet?.walkPays) return 'Just for fun. No more walk rewards today.'

  return game.goals?.care === false ? 'Jump and catch a treat for Care.' : null
}

export const Waiting = (props) => {
  const { failed, onClose, failedText = FAILED, waitText = WAIT, closeText = 'Close' } = props

  return (
    <div className='flex h-full flex-col items-center justify-center gap-3 p-6 text-center'>
      <p className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>
        {failed ? failedText : waitText}
      </p>
      <button type='button' className='toy-button' onClick={onClose}>{closeText}</button>
    </div>
  )
}

// Fewer than two prices is a flat day: ChartRun walks it at the pet's price.
const walkPointsOf = (points) => (points.length >= 2 ? points : [])

/**
 * The walk: loads the 24 h chart, runs the walk game on it, and pays through the rules. `game`
 * is null where nothing is saved (the token page): then it is just for fun. `onClose` gets
 * finishWalk's result, or null when the walk did not finish.
 */
export const WalkOverlay = ({ card: liveCard, demo = false, game = null, pet = null, onClose }) => {
  const box = useRef(null)

  // The level is the chart when the walk started, even if the pet updates during it.
  const [card] = useState(liveCard)
  const state = card.state
  const chart = useChart({ card, demo })
  const [payout, setPayout] = useState(null)
  const [best, setBest] = useState(pet?.bestWalk ?? null)
  const [answerPayout, setAnswerPayout] = useState(0)

  const close = () => {
    const treats = (payout?.treats ?? 0) + answerPayout
    if (treats > 0) sendTreats({ amount: treats, from: box.current })
    onClose(payout)
  }

  useOwnKeys(box, close)

  const done = (walk) => {
    if (!game) return setPayout({ ok: false, treats: 0, paid: false })

    const change = game.finishWalk(state.address, walk)
    setPayout(change)
    if (change.ok) setBest(change.best)
  }

  // The end question ("Where would $1 have bought the most coins?") pays through the rules.
  const answer = ({ right }) => {
    if (!game) return

    const change = game.answerWalk(state.address, { right })
    setAnswerPayout(change.ok ? change.treats : 0)
  }

  // Said before the start and kept: finishing the walk changes whether a walk pays.
  const [forFun] = useState(() => forFunText({ game, pet }))

  // The walk's chart strip sits under this line, so where its prices came from is said here.
  const topLine = [forFun, CHART_FROM_WORDS[chart.from]].filter(Boolean).join(' ')

  return createPortal(
    <div className={SCRIM_CLASS} style={{ background: 'var(--scrim)' }}>
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={`Walk ${ state.symbol || state.name }`}
        tabIndex={-1}
        className={BOX_CLASS}
        style={{ background: 'var(--bg)', borderColor: 'var(--edge)' }}
      >
        {topLine && (
          <p
            className='shrink-0 border-b-2 px-4 py-1.5 text-center text-sm font-extrabold'
            style={{ borderColor: 'var(--line)', color: 'var(--ink-soft)' }}
          >
            {topLine}
          </p>
        )}
        <div className='relative min-h-0 flex-1'>
          {chart.points && (
            <ChartRun
              state={shortNamed(state)}
              wear={pet?.wear ?? null}
              points={walkPointsOf(chart.points)}
              onDone={done}
              onClose={close}
              best={best}
              bond={payout?.bond ?? 0}
              payout={payout?.treats}
              onAnswer={answer}
              answerPayout={answerPayout}
            />
          )}
          {!chart.points && <Waiting failed={chart.failed} onClose={close} />}
        </div>
      </div>
    </div>,
    document.body
  )
}
