'use client'

import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { sendTreats } from '@/app/components/habitat/TreatCounter'
import { Pet } from '@/app/components/pet/Pet'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { planScoreText } from '@/app/components/school/schoolWords'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { canPlan } from '@/app/components/sheet/playWords'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { gladSharePetIn } from '@/app/components/shell/sharePets'
import {
  CHART_FROM_WORDS,
  Waiting,
  fetchChart,
  shortNamed,
  useChart
} from '@/app/components/sheet/WalkOverlay'
import { sampleMonthOf } from '@/app/lib/plan/charts'
import { windowOf } from '@/app/lib/plan/round'
import { planCardOf } from '@/app/lib/share/build'

// Beat the plan from the school: pick a pet, then play 30 days from its last 90. The sample
// plays a made-up month for each sample pet, a new one every round, so it works with no network.

const RANGE = '90d'
const PICK_PET = 72

const FAILED = 'Could not load this coin\'s chart. Try again in a minute.'
const WAIT = 'Getting 90 days of prices…'

// With fewer days of prices than this a round has too little to play, so none starts.
const MIN_DAYS = 10
const SHORT = 'This coin has too few days of prices.'

// round: rounds played so far, so every round is a new month.
const loadPlanChart = async ({ card, demo, signal, round }) => {
  if (demo) return sampleMonthOf(card.state, round)

  return fetchChart({ card, range: RANGE, signal })
}

const PICK_CLASS = [
  'flex w-full flex-col items-center gap-1 rounded-2xl border-[2.5px] px-2 py-2',
  'text-sm font-extrabold active:translate-y-[2px]'
].join(' ')

const PICK_STYLE = { borderColor: 'var(--edge)', background: 'var(--paper)' }

const PaysBadge = () => (
  <span className='inline-flex items-center gap-1 text-xs font-extrabold'>
    <TreatIcon px={2} />
    pays today
  </span>
)

const isPlannable = (pet) => canPlan(pet.state)

// A coin with no pool has no prices to play a real month from (card.chart, and the rules'
// `hasMonth`).
const hasChart = (pet, game) => {
  return pet.card?.chart?.can !== false && game.pets[pet.state.address]?.hasMonth !== false
}

// A made-up month starts from today's price, so a coin with none has nothing to start from.
const hasPrice = (pet) => Number(pet.state.priceUsd) > 0

const LEFT_OUT = {
  chart: 'Left out, too few days of prices',
  price: 'Left out, no price today'
}

const leftOutLineOf = (pets, why) => {
  const symbols = pets.map((pet) => pet.state.symbol).join(', ')

  return `${ LEFT_OUT[why] }: ${ symbols }.`
}

const planLineOf = ({ game, demo }) => {
  const days = demo ? 'You play a made-up month.' : 'You play 30 of its last 90 days.'

  return `Pick a pet. ${ days }`
}

/**
 * The pet picker: coins whose price moves. No stablecoins, eggs or ghosts, and with a real chart
 * no coin that has none. `title`, `line` and `pays` change what it says; Beat the plan's words
 * by default. `after` shows under the pets (the month ladder). `madeUp`: the months are made up
 * from today's price, so a coin with no chart plays too (the sample, the ladder).
 */
export const PlanPicker = (props) => {
  const { pets, game, demo = false, onPick, onBack } = props
  const { title = 'Beat the plan', line = null, pays = true, after = null } = props
  const madeUp = props.madeUp ?? demo
  const movers = pets.filter(isPlannable)
  const canPlay = (pet) => (madeUp ? hasPrice(pet) : hasChart(pet, game))
  const choices = movers.filter(canPlay)
  const leftOut = movers.filter((pet) => !choices.includes(pet))
  const paysToday = (pet) => Boolean(game.pets[pet.state.address]?.planPays)

  // A badge on every card says nothing, so it only marks the ones that pay when some don't.
  const marks = pays && !choices.every(paysToday)

  return (
    <div className='flex h-full min-h-0 flex-col'>
      <div className='flex shrink-0 items-center gap-3 border-b-2 px-4 py-3' style={LINE}>
        <button
          type='button'
          aria-label='Back to the school'
          className='toy-button !min-h-10 !px-3 text-lg'
          onClick={onBack}
        >
          ←
        </button>
        <h2 className='font-display flex-1 text-2xl font-bold'>{title}</h2>
      </div>
      <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4'>
        <p className='text-base font-bold' style={{ color: 'var(--ink-soft)' }}>
          {line ?? planLineOf({ game, demo })}
        </p>
        {!line && (
          <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
            {planScoreText(game.school.planRecord)}
          </p>
        )}
        {choices.length === 0 && (
          <p className='text-sm font-bold'>No pet here has a price that moves.</p>
        )}
        <ul className='grid grid-cols-3 gap-3 sm:grid-cols-4'>
          {choices.map((pet) => (
            <li key={pet.state.address}>
              <button
                type='button'
                className={PICK_CLASS}
                style={PICK_STYLE}
                onClick={() => onPick(pet.state.address)}
              >
                <Pet
                  state={pet.state}
                  size={PICK_PET}
                  wear={game.pets[pet.state.address]?.wear ?? null}
                  withStyles={false}
                  className='pointer-events-none'
                />
                {pet.state.symbol}
                {marks && paysToday(pet) && <PaysBadge />}
              </button>
            </li>
          ))}
        </ul>
        {leftOut.length > 0 && (
          <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
            {leftOutLineOf(leftOut, madeUp ? 'price' : 'chart')}
          </p>
        )}
        {after}
      </div>
    </div>
  )
}

const LINE = { borderColor: 'var(--line)' }

const DAY_MS = 24 * 60 * 60 * 1000

const noChanges = () => () => {}

// The start of today in UTC, read in the browser only, as PlanRun reads it to pick the window.
const startOfToday = () => Math.floor(Date.now() / DAY_MS) * DAY_MS

const useToday = () => useSyncExternalStore(noChanges, startOfToday, () => null)

// A real month's first and last day, so the round says "Real prices, 9 Nov to 8 Dec 2026.": the
// same 30 day window PlanRun picks from the same points, day and round.
const useRealDates = ({ points, round, madeUp }) => {
  const today = useToday()

  return useMemo(() => {
    if (madeUp || !points || today === null) return null

    const days = windowOf(points, today, round)

    return days.length > 0 ? { from: days[0].t, to: days.at(-1).t } : null
  }, [points, round, madeUp, today])
}

/**
 * Share buttons in a finished round's end card, under "Done" (PlanRun's `endExtra`). Each
 * ShareButton hides itself without a card, so this is null when there is none.
 * @param {{ children: React.ReactNode, cards: (Object|null)[] }} props
 */
export const EndShares = ({ children, cards }) => {
  if (!cards.some(Boolean)) return null

  return <div className='flex flex-wrap justify-center gap-2'>{children}</div>
}

/**
 * One round on one pet: loads the chart, plays PlanRun, pays through the rules.
 * @param {{ pet: { card: Object, state: Object }, demo: boolean, game: Object,
 *   onClose: () => void }} props
 */
export const PlanStage = ({ pet: livePet, demo, game, onClose }) => {
  const box = useRef(null)

  // The round plays the chart from when it started, even if the pet updates during it.
  const [card] = useState(livePet.card)
  const [state] = useState(livePet.state)
  const [record] = useState(game.school.planRecord)
  const [round] = useState(game.school.planRecord?.rounds ?? 0)
  const [load] = useState(() => (args) => loadPlanChart({ ...args, round }))
  const chart = useChart({ card, demo, load })
  const [payout, setPayout] = useState(null)

  // Why the round paid no treat ('fed', 'pet' or 'day'): the end card says it.
  const [unpaid, setUnpaid] = useState(null)
  const [share, setShare] = useState(null)
  const fun = game.pets[state.address] ?? null
  const dates = useRealDates({ points: chart.points, round, madeUp: demo })

  const done = (result) => {
    const change = game.finishPlan(state.address, {
      paid: result.paid,
      planPaid: result.planPaid,
      won: result.won,
      fed: result.fed
    })

    setPayout(change.ok ? change.treats : 0)
    setUnpaid(change.ok ? change.unpaid ?? null : null)

    // planCardOf is null for a round that does not count (nothing fed by hand).
    setShare(planCardOf(result, gladSharePetIn(game, state)))
  }

  const close = () => {
    if (payout > 0) sendTreats({ amount: payout, from: box.current })
    onClose()
  }

  const short = chart.points && chart.points.length < MIN_DAYS

  if (short) {
    return <Waiting failed onClose={onClose} failedText={SHORT} closeText='Back' />
  }

  const fromLine = CHART_FROM_WORDS[chart.from] ?? null

  return (
    <div ref={box} className='relative flex h-full min-h-0 flex-col'>
      <div className='relative min-h-0 flex-1'>
        {chart.points
          ? (
            <PlanRun
              state={shortNamed(state)}
              points={chart.points}
              wear={fun?.wear ?? null}
              record={record}
              round={round}
              madeUp={demo}
              dates={dates}
              payout={payout ?? undefined}
              unpaid={unpaid}
              onDone={done}
              onClose={close}
              endExtra={(
                <EndShares cards={[share]}>
                  <ShareButton card={share} />
                </EndShares>
              )}
            />
          )
          : <Waiting failed={chart.failed} onClose={onClose} failedText={FAILED} waitText={WAIT} />}
      </div>
      {fromLine && (
        <p
          className='shrink-0 border-t-2 px-4 py-1.5 text-center text-xs font-extrabold'
          style={{ borderColor: 'var(--line)', color: 'var(--ink-soft)' }}
        >
          {fromLine}
        </p>
      )}
    </div>
  )
}
