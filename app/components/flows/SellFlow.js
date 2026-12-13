'use client'

import { useRef, useState } from 'react'
import { SellQuote, tidy } from '@/app/components/flows/SellQuote'
import { Note, SolscanLink } from '@/app/components/flows/parts'
import {
  NOT_MATCHING,
  postJson,
  waitForOutcome,
  walletOutcomeOf
} from '@/app/components/flows/post'
import { holdsSheet, saleResultOf } from '@/app/components/flows/results'
import { isPast, useExpired } from '@/app/components/flows/useExpiry'
import { useHoldSheet } from '@/app/components/sheet/Sheet'
import { play } from '@/app/lib/sound'
import { QUOTE_LIFETIME_MS } from '@/app/lib/solana/constants'
import { sellTransactionProblem } from '@/app/lib/solana/inspect'
import { useWallet } from '@/app/lib/solana/wallet'

const QUOTING = 'Getting a price and test-running the sale…'
const STATUS_PATH = '/api/sell/status'
const LIFETIME_SECONDS = QUOTE_LIFETIME_MS / 1000

const CHOICES = [
  { percent: 25, label: 'Trim 25%' },
  { percent: 50, label: 'Trim 50%' },
  { percent: 100, label: 'Sell all', danger: true }
]

const OUTCOMES = {
  confirmed: {
    tone: 'good',
    text: (quote) => 'Done. The sale went through and you got at least ' +
      `${ tidy(quote.minimumReceivedUi) } USDC.`
  },
  failed: {
    tone: 'bad',
    text: () => 'The network turned this sale down, so your tokens did not move. Only the ' +
      'small network fee was paid. You can try again.'
  },
  expired: {
    tone: 'watch',
    text: () => 'This sale most likely did not go through. Check Solscan before you try again.'
  },
  unknown: {
    tone: 'watch',
    text: () => 'We could not confirm the sale yet. Open it on Solscan before you try again, ' +
      'so you do not sell twice.'
  }
}

/**
 * How a sent sale ended, in plain words. Pure display, so the lab can show every case.
 * @param {{ outcome: 'confirmed'|'failed'|'expired'|'unknown', quote: Object,
 *   signature: string }} props
 */
export const SellOutcome = ({ outcome, quote, signature }) => {
  const { tone, text } = OUTCOMES[outcome] ?? OUTCOMES.unknown

  return (
    <Note tone={tone}>
      {text(quote)}{' '}
      <SolscanLink signature={signature} />
    </Note>
  )
}

const Choices = ({ onPick }) => (
  <>
    <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
      Sells into USDC through Jupiter. You see the price first, and nothing happens until you
      say yes in your wallet.
    </p>
    <div className='grid grid-cols-3 gap-2'>
      {CHOICES.map((choice) => (
        <button
          key={choice.percent}
          type='button'
          className={choice.danger ? 'toy-button toy-button-danger' : 'toy-button'}
          onClick={() => onPick(choice.percent)}
        >
          {choice.label}
        </button>
      ))}
    </div>
  </>
)

const confirmLabelOf = ({ signing, expired }) => {
  if (signing) return 'Check your wallet…'

  return expired ? 'Get a new price' : 'Yes, sell it'
}

const QuoteBox = ({ step, symbol, expired, onCancel, onConfirm, onRefresh }) => {
  const signing = step.kind === 'signing'

  return (
    <div
      className='flex flex-col gap-3 rounded-2xl border-2 p-3'
      style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
    >
      <SellQuote quote={step.built.quote} symbol={symbol} />
      <p className='text-xs' style={{ color: 'var(--muted)' }}>
        {expired
          ? 'This price ran out. Get a new one to sell.'
          : `Prices move, so this quote is good for about ${ LIFETIME_SECONDS } seconds. ` +
            'Once your wallet sends the sale, it cannot be undone.'}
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
    <SellOutcome outcome={step.outcome} quote={step.built.quote} signature={step.signature} />
    {step.outcome !== 'confirmed' && (
      <button type='button' className='toy-button self-start' onClick={onReset}>
        Start over
      </button>
    )}
  </>
)

const Failed = ({ step, onReset }) => (
  <>
    <Note tone='bad'>{step.message}</Note>
    <button type='button' className='toy-button self-start' onClick={onReset}>Try again</button>
  </>
)

const Unsure = ({ step }) => <Note tone='watch'>{step.message}</Note>

// One view per step. The quote stays on screen while the wallet signs. The lab walks them too.
export const SELL_STEP_VIEWS = {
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
 * Trim or sell into USDC. Step 1 asks the server for a tested, unsigned transaction, checks
 * its bytes and shows its quote. Step 2 only runs when the person says yes: their wallet signs
 * and sends it, then we wait until the network says whether it went through.
 * `onSold(result)` gets every final outcome, see saleResultOf. Only 'confirmed' is a sale.
 * `header` swaps the plain heading, and `className` the outer spacing, for a styled panel.
 */
export const SellFlow = ({ mint, symbol, onSold, header = null, className = 'px-5' }) => {
  const { account, signAndSend } = useWallet()
  const [step, setStep] = useState({ kind: 'pick' })
  const busy = useRef(false)
  const expired = useExpired(step.builtAt, QUOTE_LIFETIME_MS)

  useHoldSheet(holdsSheet(step.kind))

  const ask = async (percent) => {
    if (busy.current || !account) return

    busy.current = true
    setStep({ kind: 'quoting', percent })

    try {
      const owner = account.address
      const built = await postJson('/api/sell', { owner, mint, percent })
      const problem = await sellTransactionProblem(built.transaction, {
        owner,
        mint,
        quote: built.quote
      })

      if (problem) throw new Error(NOT_MATCHING)

      setStep({ kind: 'quoted', percent, built, builtAt: Date.now() })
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
    play(outcome === 'confirmed' ? 'right' : 'nope')
    onSold?.(saleResultOf({ outcome, signature, mint }))
  }

  const confirm = async () => {
    if (busy.current || step.kind !== 'quoted') return
    if (isPast(step.builtAt, QUOTE_LIFETIME_MS)) return ask(step.percent)

    busy.current = true
    setStep({ ...step, kind: 'signing' })

    try {
      await send(step)
    } catch (error) {
      const { sent, message } = walletOutcomeOf(error, 'sell')
      const unsure = sent !== false

      setStep({ kind: unsure ? 'unsure' : 'failed', message })
      play('nope')
      if (unsure) onSold?.(saleResultOf({ outcome: 'unknown', mint }))
    } finally {
      busy.current = false
    }
  }

  const reset = () => setStep({ kind: 'pick' })
  const View = SELL_STEP_VIEWS[step.kind]

  return (
    <section className={`flex flex-col gap-3 ${ className }`} aria-label='Trim or sell'>
      {header ?? <h3 className='font-display text-lg font-bold'>Trim or sell</h3>}
      {View && (
        <View
          step={step}
          symbol={symbol}
          expired={expired}
          onPick={ask}
          onCancel={reset}
          onConfirm={confirm}
          onRefresh={() => ask(step.percent)}
          onReset={reset}
        />
      )}
    </section>
  )
}
