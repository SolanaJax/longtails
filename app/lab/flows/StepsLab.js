'use client'

import { useEffect, useRef, useState } from 'react'
import { SELL_STEP_VIEWS } from '@/app/components/flows/SellFlow'
import { mealSizeOf } from '@/app/components/pet/lib/appetite'
import { STEP_VIEWS } from '@/app/components/sheet/FeedPanel'
import { BowlBadge } from '@/app/components/sheet/feed/BowlBadge'
import { PetHero } from '@/app/components/sheet/PetHero'
import { speciesPet } from '@/app/lab/brands'
import { SAMPLE_FEED_QUOTE, SAMPLE_QUOTE, SAMPLE_SIGNATURE } from '@/app/lab/flows/samples'

// A feed and a trim played through with example numbers: the real step screens, with timers
// where the wallet and the network would be. Nothing is asked for, signed or sent.

const SYMBOL = 'BONK'
const START_BOWL_USD = 42

// How long each wait lasts, so the steps read like the real ones.
const WAITS = {
  quoting: 900,
  signing: 1_400,
  confirming: 1_500
}

const FEED_AMOUNTS = ['outUiAmount', 'minimumReceivedUi']
const SELL_AMOUNTS = ['inUiAmount', 'outUiAmount', 'minimumReceivedUi']

// A sample quote at another size: the amounts grow in step and the price stays.
const scaled = (quote, times, keys) => ({
  ...quote,
  ...Object.fromEntries(keys.map((key) => [key, String(Number(quote[key]) * times)]))
})

const feedQuoteOf = (usd) => ({
  ...scaled(SAMPLE_FEED_QUOTE, Number(usd) / Number(SAMPLE_FEED_QUOTE.usd), FEED_AMOUNTS),
  usd: Number(usd).toFixed(2)
})

const sellQuoteOf = (percent) => ({
  ...scaled(SAMPLE_QUOTE, percent / 100 / SAMPLE_QUOTE.fraction, SELL_AMOUNTS),
  fraction: percent / 100
})

// The same steps as useFeed and SellFlow: pick, quoting, quoted, signing, confirming, finished.
const useSteps = ({ quoteOf, onDone }) => {
  const [step, setStep] = useState({ kind: 'pick' })
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const after = (kind, next) => {
    timer.current = setTimeout(next, WAITS[kind])
  }

  const ask = (picked) => {
    setStep({ kind: 'quoting' })
    after('quoting', () => setStep({ kind: 'quoted', built: { quote: quoteOf(picked) } }))
  }

  const finish = (built) => {
    setStep({ kind: 'finished', outcome: 'confirmed', built, signature: SAMPLE_SIGNATURE })
    onDone(built.quote)
  }

  const confirm = () => {
    if (step.kind !== 'quoted') return

    const { built } = step
    setStep({ kind: 'signing', built })

    after('signing', () => {
      setStep({ kind: 'confirming', built, signature: SAMPLE_SIGNATURE })
      after('confirming', () => finish(built))
    })
  }

  const reset = () => {
    clearTimeout(timer.current)
    setStep({ kind: 'pick' })
  }

  return { step, expired: false, ask, confirm, reset, refresh: reset }
}

const PANEL_CLASS = 'animate-fade flex flex-col gap-3 rounded-3xl border-[2.5px] p-4'
const PANEL_STYLE = { borderColor: 'var(--edge)', background: 'var(--paper-2)' }

const Panel = ({ label, title, children }) => (
  <section aria-label={label} className={PANEL_CLASS} style={PANEL_STYLE}>
    <h2 className='font-display text-xl font-bold leading-tight'>{title}</h2>
    {children}
  </section>
)

const FeedSteps = ({ bowlUsd, onFed }) => {
  const flow = useSteps({ quoteOf: feedQuoteOf, onDone: onFed })
  const View = STEP_VIEWS[flow.step.kind]

  const facts = {
    mint: SAMPLE_FEED_QUOTE.mint,
    symbol: SYMBOL,
    species: 'dog',
    priceUsd: SAMPLE_FEED_QUOTE.pricePerTokenUsd,
    bowlUsd,
    usualUsd: null,
    sample: false
  }

  return (
    <Panel label='Feed' title={`Feed ${ SYMBOL }`}>
      <View flow={flow} facts={facts} />
    </Panel>
  )
}

const TrimSteps = ({ onSold }) => {
  const flow = useSteps({ quoteOf: sellQuoteOf, onDone: onSold })
  const View = SELL_STEP_VIEWS[flow.step.kind]

  return (
    <Panel label='Trim or sell' title='Trim or sell'>
      <View
        step={flow.step}
        symbol={SYMBOL}
        expired={false}
        onPick={flow.ask}
        onCancel={flow.reset}
        onConfirm={flow.confirm}
        onRefresh={flow.reset}
        onReset={flow.reset}
      />
    </Panel>
  )
}

const TABS = [
  { key: 'feed', label: 'Feed' },
  { key: 'trim', label: 'Trim' }
]

const Tabs = ({ shown, onShow }) => (
  <div className='grid flex-1 grid-cols-2 gap-2'>
    {TABS.map(({ key, label }) => (
      <button
        key={key}
        type='button'
        aria-pressed={shown === key}
        className={shown === key ? 'toy-button toy-button-primary' : 'toy-button'}
        onClick={() => onShow(key)}
      >
        {label}
      </button>
    ))}
  </div>
)

const petOf = (fed) => ({
  ...speciesPet('dog', {
    mood: 'happy',
    appetite: { level: fed ? 'full' : 'hungry', reason: 'lab' }
  }),
  name: 'Bonk',
  symbol: SYMBOL
})

const showPet = () => {
  document.getElementById('pet-hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export const StepsLab = () => {
  const [shown, setShown] = useState('feed')
  const [bowlUsd, setBowlUsd] = useState(START_BOWL_USD)
  const [meal, setMeal] = useState(null)

  // A feed comes out of the bowl, and a trim fills it up again. Like the pet sheet, the page
  // goes back up to the pet so the meal and the bowl are seen.
  const fed = (quote) => {
    setBowlUsd((usd) => usd - Number(quote.usd))
    setMeal({ size: mealSizeOf(Number(quote.usd)), key: Date.now() })
    showPet()
  }

  const sold = (quote) => {
    setBowlUsd((usd) => usd + Number(quote.outUiAmount))
    showPet()
  }

  return (
    <div className='flex flex-col gap-3'>
      <div className='toy-card overflow-hidden pb-4'>
        <PetHero
          state={petOf(Boolean(meal))}
          meal={meal}
          headline=''
          withAge={false}
        />
      </div>
      <div className='flex items-center gap-3 px-1'>
        <BowlBadge bowlUsd={bowlUsd} />
        <Tabs shown={shown} onShow={setShown} />
      </div>
      {shown === 'feed'
        ? <FeedSteps bowlUsd={bowlUsd} onFed={fed} />
        : <TrimSteps onSold={sold} />}
    </div>
  )
}
