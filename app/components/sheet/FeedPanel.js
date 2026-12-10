'use client'

import { useEffect, useRef, useState } from 'react'
import { useFeed } from '@/app/components/flows/FeedFlow'
import { FeedOutcome, FeedQuote } from '@/app/components/flows/FeedQuote'
import { Line, Note, SolscanLink } from '@/app/components/flows/parts'
import { FEED_AMOUNT_RULE, FEED_QUOTE_LIFETIME } from '@/app/components/flows/words'
import { Food } from '@/app/components/pet/props/Food'
import { usdText } from '@/app/components/sheet/actions'
import { BowlBadge } from '@/app/components/sheet/feed/BowlBadge'
import { useSampleFeed } from '@/app/components/sheet/feed/useSampleFeed'
import { aboutTokensOf, fedLineOf } from '@/app/components/sheet/mealWords'
import { formatPrice } from '@/app/lib/format'
import { pretendBuyOf } from '@/app/lib/pet/meals'
import { feedUsdOf } from '@/app/lib/solana/amounts'
import { FEED_LIMITS } from '@/app/lib/solana/constants'
import { FEED_SIZE_WORDS } from '@/app/lib/words'

const READ_ONLY_LINE = 'Buying is your call.'

// Where each piece of food sits on a size card, by how many there are.
const PILES = {
  1: [{ x: 0, y: 0, turn: -8 }],
  2: [{ x: -11, y: 2, turn: -16 }, { x: 11, y: 2, turn: 14 }],
  3: [{ x: -14, y: 6, turn: -14 }, { x: 14, y: 6, turn: 12 }, { x: 0, y: -8, turn: -4 }]
}

const FoodPile = ({ species, count }) => (
  <span className='relative block h-12 w-20' aria-hidden='true'>
    {PILES[count].map((spot) => (
      <span
        key={`${ spot.x }-${ spot.y }`}
        className='absolute left-1/2 top-1/2'
        style={{
          transform: `translate(calc(-50% + ${ spot.x }px), calc(-50% + ${ spot.y }px)) ` +
            `rotate(${ spot.turn }deg)`
        }}
      >
        <Food species={species} size={34} />
      </span>
    ))}
  </span>
)

const SIZE_CLASS = [
  'relative flex flex-col items-center gap-0.5 rounded-2xl border-[2.5px] px-1 pb-2.5 pt-2',
  'transition-transform active:translate-y-[3px] disabled:opacity-50'
].join(' ')

const isShortFor =(usd, bowlUsd) => Number.isFinite(bowlUsd) && usd > bowlUsd

// A pretend meal says the coins the pretend buy will log, its fee and slippage in. A real one
// says the plain price: its quote comes next.
const aboutOf = (usd, facts) => {
  if (!facts.sample) return aboutTokensOf(usd, facts.priceUsd)

  const { priceUsd, liquidityUsd = null } = facts
  const buy = pretendBuyOf({ usd, priceUsd, liquidityUsd })

  return buy ? aboutTokensOf(usd, buy.pricePerTokenUsd) : null
}

const SizeCard = ({ usd, count, facts, onPick }) => {
  const usual = facts.usualUsd === usd
  const short = isShortFor(usd, facts.bowlUsd)
  const about = aboutOf(usd, facts)
  const edge = usual ? 'var(--accent)' : 'var(--edge)'

  return (
    <button
      type='button'
      disabled={short}
      onClick={() => onPick(String(usd))}
      className={SIZE_CLASS}
      style={{ background: 'var(--paper)', borderColor: edge, boxShadow: `0 3px 0 ${ edge }` }}
    >
      {usual && (
        <span
          className='absolute -top-3 rounded-full px-2 py-0.5 text-[10px] font-extrabold'
          style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          The usual
        </span>
      )}
      <FoodPile species={facts.species} count={count} />
      <span className='font-display text-lg font-bold leading-none'>{FEED_SIZE_WORDS[usd]}</span>
      <span className='text-base font-black leading-tight'>${usd}</span>
      <span
        className='min-h-4 text-center text-[11px] font-bold leading-tight'
        style={{ color: 'var(--muted)' }}
      >
        {short ? 'Bowl too low' : about && `about ${ about } ${ facts.symbol }`}
      </span>
    </button>
  )
}

const OTHER_CLASS = 'flex min-h-11 flex-1 items-center gap-1 rounded-2xl border-[2.5px] px-3 font-bold'

const OtherAmount = ({ bowlUsd, onPick }) => {
  const [typed, setTyped] = useState('')
  const usd = feedUsdOf(typed)
  const usable = usd && !isShortFor(Number(usd), bowlUsd)

  const submit = (event) => {
    event.preventDefault()
    if (usable) onPick(usd)
  }

  return (
    <form className='flex items-center gap-2' onSubmit={submit}>
      <label
        className={OTHER_CLASS}
        style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
      >
        <span style={{ color: 'var(--muted)' }}>$</span>
        <input
          type='text'
          inputMode='decimal'
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder='Other amount'
          aria-label='Other amount in dollars'
          className='w-full bg-transparent outline-none'
        />
      </label>
      <button type='submit' className='toy-button' disabled={!usable}>Feed</button>
    </form>
  )
}

const Pick = ({ flow, facts }) => (
  <>
    <div className='grid grid-cols-3 gap-2 pt-1'>
      {FEED_LIMITS.choicesUsd.map((usd, index) => (
        <SizeCard key={usd} usd={usd} count={index + 1} facts={facts} onPick={flow.ask} />
      ))}
    </div>
    <OtherAmount bowlUsd={facts.bowlUsd} onPick={flow.ask} />
    <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
      {FEED_AMOUNT_RULE} {READ_ONLY_LINE}
    </p>
  </>
)

const Quoting = ({ facts }) => (
  <div className='flex items-center gap-3 py-2'>
    <span className='animate-bob'><Food species={facts.species} size={36} /></span>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      Getting a price and test-running the feed…
    </p>
  </div>
)

const SampleQuote = ({ quote, symbol }) => (
  <ul className='divide-y-2 divide-(--line)'>
    <Line label='You spend' strong>{usdText(Number(quote.usd))} sample USDC</Line>
    <Line label='You get about' strong>
      {aboutTokensOf(Number(quote.usd), quote.pricePerTokenUsd)} {symbol}
    </Line>
    {quote.line && (
      <li className='py-1.5 text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {quote.line}
      </li>
    )}
    <Line label='Price per token'>about {formatPrice(quote.pricePerTokenUsd)}</Line>
  </ul>
)

const SAMPLE_NOTE = 'Sample pet: nothing is bought and no wallet is used.'

const confirmLabelOf = ({ step, expired, sample }) => {
  if (step.kind === 'signing') return 'Check your wallet…'
  if (expired) return 'Get a new price'

  return sample ? 'Pretend to feed' : 'Yes, feed it'
}

const quoteOf = (step) => step.quote ?? step.built?.quote

const Quoted = ({ flow, facts }) => {
  const { step, expired } = flow
  const signing = step.kind === 'signing'
  const quote = quoteOf(step)

  const lifetime = expired
    ? 'This price ran out. Get a new one to feed.'
    : FEED_QUOTE_LIFETIME

  return (
    <>
      {facts.sample
        ? <SampleQuote quote={quote} symbol={facts.symbol} />
        : <FeedQuote quote={quote} symbol={facts.symbol} />}
      <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
        {facts.sample ? SAMPLE_NOTE : lifetime}
      </p>
      <div className='grid grid-cols-[auto_1fr] gap-2'>
        <button type='button' className='toy-button' onClick={flow.reset} disabled={signing}>
          Cancel
        </button>
        <button
          type='button'
          className='toy-button toy-button-primary'
          onClick={expired ? flow.refresh : flow.confirm}
          disabled={signing}
        >
          {confirmLabelOf({ step, expired, sample: facts.sample })}
        </button>
      </div>
    </>
  )
}

const Confirming = ({ flow, facts }) => (
  <div className='flex items-center gap-3 py-2'>
    <span className='animate-bob'><Food species={facts.species} size={36} /></span>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      {facts.sample
        ? 'Pretend sending…'
        : 'Sent. Waiting for the network to confirm it. This usually takes a few seconds.'}
      {' '}
      {flow.step.signature && <SolscanLink signature={flow.step.signature} />}
    </p>
  </div>
)

const Fed = ({ flow, facts }) => {
  const quote = quoteOf(flow.step)

  const line = fedLineOf({
    usd: quote.usd,
    tokens: quote.outUiAmount,
    priceUsd: quote.pricePerTokenUsd,
    symbol: facts.symbol
  })

  return (
    <div
      role='status'
      className='flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5'
      style={{ borderColor: 'var(--good)', background: 'var(--good-soft)' }}
    >
      <Food species={facts.species} size={40} className='shrink-0' />
      <p className='text-sm font-bold'>
        <span className='font-extrabold'>{line}</span>
        {' '}
        {flow.step.signature && <SolscanLink signature={flow.step.signature} />}
        {facts.sample && <span style={{ color: 'var(--ink-soft)' }}> Sample, nothing bought.</span>}
      </p>
    </div>
  )
}

const Finished = ({ flow, facts }) => {
  const fed = flow.step.outcome === 'confirmed'

  return (
    <>
      {fed
        ? <Fed flow={flow} facts={facts} />
        : (
          <FeedOutcome
            outcome={flow.step.outcome}
            quote={quoteOf(flow.step)}
            signature={flow.step.signature}
          />
        )}
      <button type='button' className='toy-button self-start' onClick={flow.reset}>
        {fed ? 'Feed again' : 'Start over'}
      </button>
    </>
  )
}

const Failed = ({ flow }) => (
  <>
    <Note tone='bad'>{flow.step.message}</Note>
    <button type='button' className='toy-button self-start' onClick={flow.reset}>Try again</button>
  </>
)

const Unsure = ({ flow }) => <Note tone='watch'>{flow.step.message}</Note>

// One view per step, for the real feed and the sample one alike. The basket uses them too.
export const STEP_VIEWS = {
  pick: Pick,
  quoting: Quoting,
  quoted: Quoted,
  signing: Quoted,
  confirming: Confirming,
  finished: Finished,
  failed: Failed,
  unsure: Unsure
}

const Steps = ({ flow, facts }) => {
  const View = STEP_VIEWS[flow.step.kind]

  return View ? <View flow={flow} facts={facts} /> : null
}

// A planned meal skips the picker: it asks for the plan's amount once, straight to the confirm.
export const useAskOnce = (flow, usd) => {
  const asked = useRef(false)

  useEffect(() => {
    if (asked.current || !(usd > 0)) return

    asked.current = true
    flow.ask(String(usd))
  })
}

const RealFeed = ({ facts, askUsd, onFed }) => {
  const flow = useFeed({ mint: facts.mint, onFed })

  useAskOnce(flow, askUsd)

  return <Steps flow={flow} facts={facts} />
}

const SampleFeed = ({ facts, askUsd, onFed }) => {
  const flow = useSampleFeed({
    mint: facts.mint,
    priceUsd: facts.priceUsd,
    liquidityUsd: facts.liquidityUsd ?? null,
    onFed
  })

  useAskOnce(flow, askUsd)

  return <Steps flow={flow} facts={facts} />
}

const CloseButton = ({ onClose }) => (
  <button
    type='button'
    onClick={onClose}
    aria-label='Close the feed'
    className='grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-lg font-black'
    style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
  >
    ×
  </button>
)

/**
 * Feeding: buy a little more of the pet's coin with the bowl's USDC. Snack, Meal, Feast or any
 * other amount, each one a single signed buy. Sample pets feed for pretend.
 * @param {{ facts: { mint: string, symbol: string, species: string|null,
 *   priceUsd: number|null, liquidityUsd?: number|null, bowlUsd: number|null,
 *   usualUsd: number|null, sample: boolean },
 *   warning?: string|null, askUsd?: number|null, onFed: (result: Object) => void,
 *   onClose: () => void }} props askUsd: a planned meal's amount, asked at once
 */
export const FeedPanel = ({ facts, warning = null, askUsd = null, onFed, onClose }) => {
  const Flow = facts.sample ? SampleFeed : RealFeed

  return (
    <section
      aria-label='Feed'
      className='animate-fade mx-5 flex flex-col gap-3 rounded-3xl border-[2.5px] p-4'
      style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='flex flex-col gap-1'>
          <h3 className='font-display text-xl font-bold leading-tight'>Feed {facts.symbol}</h3>
          {!Number.isFinite(facts.bowlUsd) && (
            <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
              Feeds come out of the USDC in your wallet.
            </p>
          )}
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <BowlBadge bowlUsd={facts.bowlUsd} sample={facts.sample} />
      {warning && <Note tone='watch'>{warning}</Note>}
      <Flow facts={facts} askUsd={askUsd} onFed={onFed} />
    </section>
  )
}
