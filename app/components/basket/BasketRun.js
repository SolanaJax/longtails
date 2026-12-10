'use client'

import { useRef } from 'react'
import { useFeed } from '@/app/components/flows/FeedFlow'
import { Note } from '@/app/components/flows/parts'
import { isPast } from '@/app/components/flows/useExpiry'
import { FEED_OUTCOME_WORDS } from '@/app/components/flows/words'
import { usdText } from '@/app/components/sheet/actions'
import { STEP_VIEWS, useAskOnce } from '@/app/components/sheet/FeedPanel'
import { QUOTE_LIFETIME_MS } from '@/app/lib/solana/constants'

// One basket meal as it runs: a short list, one row per pet, and for the owner the feed of the
// pet whose turn it is. Each pet goes through the same feed as its own sheet: the same quote and
// checks, and one signed buy of its own.

export const STOPS = {
  cancelled: { kind: 'stopped', why: 'Cancelled. Nothing was sent.' },
  unsigned: { kind: 'stopped', why: 'Not signed. Nothing was sent.' },
  asked: { kind: 'stopped', why: 'Stopped here.' }
}

// A feed's last answer as a basket row: fed, or stopped with the feed's own words.
const feedResultOf = (result) => {
  if (result.outcome === 'confirmed') return { kind: 'fed', feed: result }

  const words = FEED_OUTCOME_WORDS[result.outcome] ?? FEED_OUTCOME_WORDS.unknown

  return { kind: 'stopped', why: words() }
}

export const isFedResult = (result) => result?.kind === 'fed' || result?.kind === 'pretend'

export const isFeedable = (row) => !row.skip

/**
 * The pet whose turn it is: the first one that eats and has no answer yet.
 * @param {{ rows: Object[], results: Object }} run
 */
export const turnOf = (run) => {
  const waits = (row) => isFeedable(row) && !run.results[row.mint]

  return run.rows.find(waits)
}

// What each row says, first match wins.
const STATUS_ROWS = [
  { isMatch: ({ row }) => row.skip, text: ({ row }) => row.skip, tone: 'muted' },
  { isMatch: ({ result }) => result?.kind === 'fed', text: () => 'Fed', tone: 'good' },
  { isMatch: ({ result }) => result?.kind === 'pretend', text: () => 'Pretend meal', tone: 'good' },
  { isMatch: ({ result }) => Boolean(result), text: ({ result }) => result.why, tone: 'muted' },
  { isMatch: ({ run }) => run.over, text: () => 'Not fed this time.', tone: 'muted' },
  { isMatch: ({ turn }) => turn, text: () => 'Now', tone: 'ink' },
  { isMatch: () => true, text: () => 'Next', tone: 'muted' }
]

const TONES = {
  good: 'var(--good)',
  muted: 'var(--muted)',
  ink: 'var(--ink)'
}

const statusOf = (facts) => {
  const row = STATUS_ROWS.find((one) => one.isMatch(facts))

  return { text: row.text(facts), color: TONES[row.tone] }
}

const ROW_CLASS = 'flex items-baseline justify-between gap-3 border-b-2 py-2.5 last:border-b-0'

/**
 * The run's list: pet, its share, and done, skipped or why it stopped.
 * @param {{ run: { rows: Object[], results: Object, over: boolean } }} props
 */
export const RunList = ({ run }) => {
  const turn = turnOf(run)

  return (
    <ul
      aria-label='This meal'
      className='rounded-2xl border-2 px-4'
      style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
    >
      {run.rows.map((row) => {
        const result = run.results[row.mint] ?? null
        const status = statusOf({ row, result, run, turn: !run.over && turn === row })

        return (
          <li key={row.mint} className={ROW_CLASS} style={{ borderColor: 'var(--line)' }}>
            <span className='shrink-0 text-base font-extrabold'>
              {row.symbol}
              <span className='font-bold' style={{ color: 'var(--ink-soft)' }}>
                {' '}{usdText(row.usd)}
              </span>
            </span>
            <span className='text-right text-sm font-bold' style={{ color: status.color }}>
              {status.text}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

const QuoteFailed = ({ message, onSkip, onStop }) => (
  <>
    <Note tone='bad'>{message}</Note>
    <div className='grid grid-cols-2 gap-2'>
      <button type='button' className='toy-button' onClick={onStop}>Stop</button>
      <button type='button' className='toy-button toy-button-primary' onClick={onSkip}>
        Skip this pet
      </button>
    </div>
  </>
)

// The feed views the run shows. A finished feed moves on to the next pet by itself.
const RUN_VIEWS = {
  quoting: STEP_VIEWS.quoting,
  quoted: STEP_VIEWS.quoted,
  signing: STEP_VIEWS.signing,
  confirming: STEP_VIEWS.confirming
}

/**
 * The owner's feed of one pet in the basket: its share asked at once, then the usual quote and
 * "Yes, feed it". Cancel, or saying no in the wallet, stops the whole meal; what was fed stays.
 * A price that cannot be had lets the player skip the pet or stop.
 * @param {{ row: { mint: string, usd: number }, facts: Object,
 *   onResult: (mint: string, result: Object) => void }} props
 */
export const OwnerMeal = ({ row, facts, onResult }) => {
  const answered = useRef(false)

  const onFed = (result) => {
    answered.current = true
    onResult(row.mint, feedResultOf(result))
  }

  const flow = useFeed({ mint: row.mint, onFed })

  useAskOnce(flow, row.usd)

  // The wallet said no when the feed ends with no answer: nothing was sent.
  const confirm = async () => {
    if (isPast(flow.step.builtAt, QUOTE_LIFETIME_MS)) return flow.refresh()

    await flow.confirm()
    if (!answered.current) onResult(row.mint, STOPS.unsigned)
  }

  const runFlow = { ...flow, confirm, reset: () => onResult(row.mint, STOPS.cancelled) }

  if (flow.step.kind === 'failed') {
    return (
      <QuoteFailed
        message={flow.step.message}
        onSkip={() => onResult(row.mint, { kind: 'skipped', why: flow.step.message })}
        onStop={() => onResult(row.mint, STOPS.asked)}
      />
    )
  }

  const View = RUN_VIEWS[flow.step.kind]

  return View ? <View flow={runFlow} facts={facts} /> : null
}
