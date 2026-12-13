'use client'

import { useRef, useState } from 'react'
import { FeedOutcome, FeedQuote } from '@/app/components/flows/FeedQuote'
import { Note, SolscanLink } from '@/app/components/flows/parts'
import {
  NOT_MATCHING,
  postJson,
  waitForOutcome,
  walletOutcomeOf
} from '@/app/components/flows/post'
import { feedResultOf, holdsSheet } from '@/app/components/flows/results'
import { isPast, useExpired } from '@/app/components/flows/useExpiry'
import { FEED_AMOUNT_RULE, FEED_INTRO, FEED_QUOTE_LIFETIME } from '@/app/components/flows/words'
import { useHoldSheet } from '@/app/components/sheet/Sheet'
import { play } from '@/app/lib/sound'
import { feedUsdOf } from '@/app/lib/solana/amounts'
import { FEED_LIMITS, QUOTE_LIFETIME_MS } from '@/app/lib/solana/constants'
import { feedTransactionProblem } from '@/app/lib/solana/inspect'
import { useWallet } from '@/app/lib/solana/wallet'

const QUOTING = 'Getting a price and test-running the feed…'
const STATUS_PATH = '/api/feed/status'

const ChoiceButtons = ({ onPick }) => (
  <div className='grid grid-cols-3 gap-2'>
    {FEED_LIMITS.choicesUsd.map((usd) => (
      <button key={usd} type='button' className='toy-button' onClick={() => onPick(String(usd))}>
        ${usd}
      </button>
    ))}
  </div>
)

const CustomAmount = ({ onPick }) => {
  const [typed, setTyped] = useState('')
  const usd = feedUsdOf(typed)

  const submit = (event) => {
    event.preventDefault()
    if (usd) onPick(usd)
  }

  return (
    <form className='flex items-center gap-2' onSubmit={submit}>
      <label className='flex flex-1 items-center gap-1 text-sm font-bold'>
        $
        <input
          type='text'
          inputMode='decimal'
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder='Other amount'
          aria-label='Other amount in dollars'
          className='w-full rounded-xl border-2 px-2 py-1'
        />
      </label>
      <button type='submit' className='toy-button' disabled={!usd}>Feed</button>
    </form>
  )
}

const Choices = ({ onPick }) => (
  <>
    <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>{FEED_INTRO}</p>
    <ChoiceButtons onPick={onPick} />
    <CustomAmount onPick={onPick} />
    <p className='text-xs' style={{ color: 'var(--muted)' }}>{FEED_AMOUNT_RULE}</p>
  </>
)

const confirmLabelOf = ({ signing, expired }) => {
  if (signing) return 'Check your wallet…'

  return expired ? 'Get a new price' : 'Yes, feed it'
}

const QuoteBox = ({ step, symbol, expired, onCancel, onConfirm, onRefresh }) => {
  const signing = step.kind === 'signing'

  return (
    <div
      className='flex flex-col gap-3 rounded-2xl border-2 p-3'
      style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
    >
      <FeedQuote quote={step.built.quote} symbol={symbol} />
      <p className='text-xs' style={{ color: 'var(--muted)' }}>
        {expired
          ? 'This price ran out. Get a new one to feed.'
          : FEED_QUOTE_LIFETIME}
      </p>
      <div className='grid grid-cols-2 gap-2'>
        <button type='button' className='toy-button' onClick={onCancel} disabled={signing}>
          Cancel
        </button>
        <button
          type='button'
          className='toy-button toy-button-primary'
          onClick={expired ? onRefresh : onConfirm}
          disabled={signing}
        >
          {confirmLabelOf({ signing, expired })}
        </button>
      </div>
    </div>
  )
}

const Quoting = () => <Note tone='accent'>{QUOTING}</Note>

const Confirming = ({ step }) => (
  <Note tone='accent'>
    Sent. Waiting for the network to confirm it. This usually takes a few seconds.{' '}
    <SolscanLink signature={step.signature} />
  </Note>
)

const Finished = ({ step, onReset }) => (
  <>
    <FeedOutcome outcome={step.outcome} quote={step.built.quote} signature={step.signature} />
    <button type='button' className='toy-button self-start' onClick={onReset}>
      {step.outcome === 'confirmed' ? 'Feed again' : 'Start over'}
    </button>
  </>
)

const Failed = ({ step, onReset }) => (
  <>
    <Note tone='bad'>{step.message}</Note>
    <button type='button' className='toy-button self-start' onClick={onReset}>Try again</button>
  </>
)

const Unsure = ({ step }) => <Note tone='watch'>{step.message}</Note>

// One view per step. The quote stays on screen while the wallet signs.
export const FEED_VIEWS = {
  pick: Choices,
  quoting: Quoting,
  quoted: QuoteBox,
  signing: QuoteBox,
  confirming: Confirming,
  finished: Finished,
  failed: Failed,
  unsure: Unsure
}

/**
 * The feed steps without any look: the state and the actions a screen needs. FeedFlow below is
 * the plain screen; a styled one can use this hook with its own views.
 * Step 1 asks the server for a tested, unsigned buy, checks its bytes and shows its quote.
 * Step 2 only runs when the person says yes: their wallet signs and sends it, then we wait until
 * the network says whether it went through. `onFed` gets one final answer per run, see
 * feedResultOf. Only 'confirmed' is a feed.
 */
export const useFeed = ({ mint, onFed }) => {
  const { account, signAndSend } = useWallet()
  const [step, setStep] = useState({ kind: 'pick' })
  const busy = useRef(false)
  const expired = useExpired(step.builtAt, QUOTE_LIFETIME_MS)

  useHoldSheet(holdsSheet(step.kind))

  const ask = async (usd) => {
    if (busy.current || !account) return

    busy.current = true
    setStep({ kind: 'quoting', usd })

    try {
      const owner = account.address
      const built = await postJson('/api/feed', { owner, mint, usd })
      const problem = await feedTransactionProblem(built.transaction, {
        owner,
        mint,
        usd,
        quote: built.quote
      })

      if (problem) throw new Error(NOT_MATCHING)

      setStep({ kind: 'quoted', usd, built, builtAt: Date.now() })
    } catch (error) {
      setStep({ kind: 'failed', message: error.message })
    } finally {
      busy.current = false
    }
  }

  const send = async ({ built }) => {
    const signature = await signAndSend(built.transaction)
    setStep({ kind: 'confirming', built, signature })

    const outcome = await waitForOutcome({
      path: STATUS_PATH,
      signature,
      lastValidBlockHeight: built.lastValidBlockHeight
    })

    setStep({ kind: 'finished', built, signature, outcome })
    play(outcome === 'confirmed' ? 'feed' : 'nope')
    onFed?.(feedResultOf({ outcome, signature, mint, quote: built.quote }))
  }

  const confirm = async () => {
    if (busy.current || step.kind !== 'quoted') return
    if (isPast(step.builtAt, QUOTE_LIFETIME_MS)) return ask(step.usd)

    busy.current = true
    setStep({ ...step, kind: 'signing' })

    try {
      await send(step)
    } catch (error) {
      const { sent, message } = walletOutcomeOf(error, 'feed')
      const unsure = sent !== false

      setStep({ kind: unsure ? 'unsure' : 'failed', message })
      play('nope')
      if (unsure) onFed?.(feedResultOf({ outcome: 'unknown', mint, quote: step.built.quote }))
    } finally {
      busy.current = false
    }
  }

  const reset = () => setStep({ kind: 'pick' })

  return {
    step,
    expired,
    ask,
    confirm,
    reset,
    refresh: () => ask(step.usd)
  }
}

/**
 * Feed a pet: buy a little more of its token with the wallet's USDC. Plain on purpose, see
 * useFeed for the steps.
 * @param {{ mint: string, symbol: string, onFed?: (result: Object) => void }} props
 */
export const FeedFlow = ({ mint, symbol, onFed }) => {
  const { step, expired, ask, confirm, reset, refresh } = useFeed({ mint, onFed })
  const View = FEED_VIEWS[step.kind]

  return (
    <section className='flex flex-col gap-3 px-5' aria-label='Feed'>
      <h3 className='font-display text-lg font-bold'>Feed</h3>
      {View && (
        <View
          step={step}
          symbol={symbol}
          expired={expired}
          onPick={ask}
          onCancel={reset}
          onConfirm={confirm}
          onRefresh={refresh}
          onReset={reset}
        />
      )}
    </section>
  )
}
