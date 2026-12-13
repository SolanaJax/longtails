'use client'

import { BasketIcon } from '@/app/components/sheet/DockIcons'
import { FarmBanner } from '@/app/components/world/FarmBanner'
import { useState } from 'react'
import {
  OwnerMeal,
  RunList,
  isFedResult,
  isFeedable,
  turnOf
} from '@/app/components/basket/BasketRun'
import { Together } from '@/app/components/basket/Together'
import { useBacktest } from '@/app/components/basket/useBacktest'
import { Pet } from '@/app/components/pet/Pet'
import { usdText } from '@/app/components/sheet/actions'
import { Sheet } from '@/app/components/sheet/Sheet'
import { backtestLineOf, leftOutLineOf } from '@/app/lib/basket/backtest'
import {
  BASKET_AMOUNTS,
  BASKET_CAP,
  amountFor,
  basketMealOf,
  basketPetsOf,
  basketWaitOf,
  canSplit,
  defaultPickOf,
  isBasketDue,
  shareOf,
  toggledPick
} from '@/app/lib/basket/basket'
import { useBasket } from '@/app/lib/basket/useBasket'

const LINES = {
  intro: 'Pick pets, one amount and how often. One tap feeds them all.',
  saved: 'One tap feeds them all.',
  pretend: 'Pretend meals: nothing is bought.',
  owner: 'Each pet gets its own buy, and you sign each one.',
  pretendDone: 'Pretend meals, logged at today\'s prices. Nothing was bought.',
  stopped: 'Stopped. What was fed stays fed.',
  loading: 'Looking at the last 30 days of prices…',
  source: 'Past daily prices from the CoinGecko API, before fees. They say nothing about the ' +
    'next month.'
}

const SCHEDULES = [
  { every: 'day', label: 'Every day' },
  { every: 'week', label: 'Every week' }
]

const EVERY_WORDS = { day: 'every day', week: 'every week' }

const FACE = 56

const MUTED = { color: 'var(--muted)' }
const SOFT = { color: 'var(--ink-soft)' }

const CHIP_CLASS = [
  'flex min-h-14 flex-col items-center justify-center rounded-2xl border-[2.5px] px-2 py-2',
  'font-extrabold transition-transform active:translate-y-[2px] disabled:opacity-50'
].join(' ')

const chipStyleOf = (on) => ({
  borderColor: on ? 'var(--accent)' : 'var(--edge)',
  background: on ? 'var(--accent-soft)' : 'var(--paper)'
})

const TILE_CLASS = [
  'relative flex w-full flex-col items-center gap-1 rounded-2xl border-[2.5px] px-1 pb-2 pt-1',
  'text-sm font-extrabold'
].join(' ')

const TICK_CLASS = [
  'absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border-2',
  'text-sm font-black leading-none'
].join(' ')

const Tick = ({ on }) => (
  <span
    aria-hidden='true'
    className={TICK_CLASS}
    style={{
      borderColor: on ? 'var(--accent)' : 'var(--edge)',
      background: on ? 'var(--accent)' : 'var(--paper)',
      color: 'var(--on-accent)'
    }}
  >
    {on ? '✓' : ''}
  </span>
)

const PetFace = ({ pet, wear }) => (
  <Pet
    state={pet.state}
    size={FACE}
    wear={wear}
    className='pointer-events-none'
  />
)

const Heading = ({ children, aside = null }) => (
  <div className='flex items-baseline justify-between gap-3'>
    <h3 className='font-display text-lg font-bold'>{children}</h3>
    {aside && <span className='text-xs font-bold' style={MUTED}>{aside}</span>}
  </div>
)

const PetPicker = ({ pets, picked, wearOf, onTap }) => (
  <ul className='basket-pets grid grid-cols-3 gap-2 sm:grid-cols-4'>
    {pets.map((pet) => {
      const on = picked.includes(pet.state.address)
      const full = !on && picked.length >= BASKET_CAP

      return (
        <li key={pet.state.address}>
          <button
            type='button'
            aria-pressed={on}
            disabled={full}
            className={`${ TILE_CLASS } disabled:opacity-50`}
            style={chipStyleOf(on)}
            onClick={() => onTap(pet.state.address)}
          >
            <Tick on={on} />
            <PetFace pet={pet} wear={wearOf(pet.state.address)} />
            <span className='basket-name'>{pet.state.symbol}</span>
          </button>
        </li>
      )
    })}
  </ul>
)

const PetRow = ({ pets, wearOf }) => (
  <ul className='grid grid-cols-4 gap-2 sm:grid-cols-6'>
    {pets.map((pet) => (
      <li key={pet.state.address} className='flex flex-col items-center gap-0.5'>
        <PetFace pet={pet} wear={wearOf(pet.state.address)} />
        <span className='text-sm font-extrabold'>{pet.state.symbol}</span>
      </li>
    ))}
  </ul>
)

const AmountChips = ({ amountUsd, count, onPick }) => (
  <div className='grid grid-cols-3 gap-2'>
    {BASKET_AMOUNTS.map((usd) => {
      const on = usd === amountUsd
      const fits = count === 0 || canSplit(usd, count)

      return (
        <button
          key={usd}
          type='button'
          aria-pressed={on}
          disabled={!fits}
          className={CHIP_CLASS}
          style={chipStyleOf(on)}
          onClick={() => onPick(usd)}
        >
          <span className='text-lg leading-tight'>{usdText(usd)}</span>
          {count > 0 && (
            <span className='text-xs font-bold' style={SOFT}>
              {fits ? `${ usdText(shareOf(usd, count)) } each` : 'Too small'}
            </span>
          )}
        </button>
      )
    })}
  </div>
)

const ScheduleChips = ({ every, onPick }) => (
  <div className='grid grid-cols-2 gap-2'>
    {SCHEDULES.map((schedule) => (
      <button
        key={schedule.every}
        type='button'
        aria-pressed={schedule.every === every}
        className={`${ CHIP_CLASS } text-base`}
        style={chipStyleOf(schedule.every === every)}
        onClick={() => onPick(schedule.every)}
      >
        {schedule.label}
      </button>
    ))}
  </div>
)

const Backtest = ({ cards, amountUsd, every, demo }) => {
  const { test, loading, pairs } = useBacktest({ cards, amountUsd, every, demo })
  if (loading) return <p className='text-sm font-bold' style={MUTED}>{LINES.loading}</p>
  if (!test && !pairs?.length) return null

  const leftOut = leftOutLineOf(test)

  return (
    <div
      className='flex flex-col gap-1 rounded-2xl border-2 border-dashed px-4 py-3'
      style={{ borderColor: 'var(--line)' }}
    >
      {pairs?.length > 0 && <Together pairs={pairs} />}
      {test && <p className='text-base font-extrabold'>{backtestLineOf(test, every)}</p>}
      {leftOut && <p className='text-sm font-bold' style={SOFT}>{leftOut}</p>}
      <p className='text-xs font-bold' style={MUTED}>{LINES.source}</p>
    </div>
  )
}

const Setup = ({ pets, demo, wearOf, onStart }) => {
  const [pick, setPick] = useState(() => ({
    mints: defaultPickOf(pets.map((pet) => pet.state)),
    amountUsd: 10,
    every: 'day'
  }))

  const count = pick.mints.length
  const amountUsd = amountFor(pick.amountUsd, count)
  const pickedCards = pets.filter((pet) => pick.mints.includes(pet.state.address))

  const tap = (mint) => {
    setPick((current) => ({ ...current, mints: toggledPick(current.mints, mint) }))
  }

  return (
    <>
      <section className='flex flex-col gap-2'>
        <Heading aside={`Up to ${ BASKET_CAP }`}>Pets</Heading>
        <PetPicker pets={pets} picked={pick.mints} wearOf={wearOf} onTap={tap} />
      </section>
      <section className='flex flex-col gap-2'>
        <Heading>Each meal</Heading>
        <AmountChips
          amountUsd={amountUsd}
          count={count}
          onPick={(usd) => setPick((current) => ({ ...current, amountUsd: usd }))}
        />
      </section>
      <section className='flex flex-col gap-2'>
        <Heading>How often</Heading>
        <ScheduleChips
          every={pick.every}
          onPick={(every) => setPick((current) => ({ ...current, every }))}
        />
      </section>
      <Backtest
        cards={pickedCards.map((pet) => pet.card)}
        amountUsd={amountUsd}
        every={pick.every}
        demo={demo}
      />
      <button
        type='button'
        className='toy-button toy-button-primary !min-h-14 text-lg'
        disabled={count === 0}
        onClick={() => onStart({ ...pick, amountUsd })}
      >
        Start the basket
      </button>
    </>
  )
}

// A pretend meal is logged at the price now, so a pet with none is skipped.
const pricedRowOf = (factsOf) => (row) => {
  if (row.skip || Number.isFinite(factsOf(row.mint)?.priceUsd)) return row

  return { ...row, skip: 'No price right now.' }
}

const MainButton = ({ basket, now, onFeed }) => {
  const wait = basketWaitOf(basket, now)

  return (
    <div className='flex flex-col items-center gap-1.5'>
      <button
        type='button'
        className='toy-button toy-button-primary !min-h-14 w-full text-lg'
        disabled={Boolean(wait) || !isBasketDue(basket, now)}
        onClick={onFeed}
      >
        {wait?.label ?? 'Feed the basket'}
      </button>
      {wait?.line && <p className='text-sm font-bold' style={SOFT}>{wait.line}</p>}
    </div>
  )
}

const Saved = (props) => {
  const { basket, pets, demo, pretend, now, wearOf, factsOf, onFeedPretend, onStop } = props
  const { run, onFeedOwner, onResult } = props
  const inBasket = basket.mints.map((mint) => pets.find((pet) => pet.state.address === mint))
  const here = inBasket.filter(Boolean)
  const share = shareOf(basket.amountUsd, basket.mints.length)
  const turn = run && !run.over ? turnOf(run) : null
  const results = run?.over ? Object.values(run.results) : []
  const stopped = results.some((result) => result.kind === 'stopped')
  const pretendDone = results.some((result) => result.kind === 'pretend')

  return (
    <>
      <section className='flex flex-col gap-2'>
        <PetRow pets={here} wearOf={wearOf} />
        <p className='text-base font-extrabold'>
          {usdText(basket.amountUsd)} {EVERY_WORDS[basket.every]}: {usdText(share)} each.
        </p>
      </section>
      <Backtest
        cards={here.map((pet) => pet.card)}
        amountUsd={basket.amountUsd}
        every={basket.every}
        demo={demo}
      />
      {run && <RunList run={run} />}
      {turn && (
        <OwnerMeal key={turn.mint} row={turn} facts={factsOf(turn.mint)} onResult={onResult} />
      )}
      {pretendDone && <p className='text-sm font-bold' style={SOFT}>{LINES.pretendDone}</p>}
      {stopped && <p className='text-sm font-bold' style={SOFT}>{LINES.stopped}</p>}
      {!turn && (
        <MainButton basket={basket} now={now} onFeed={pretend ? onFeedPretend : onFeedOwner} />
      )}
      {!turn && (
        <button
          type='button'
          className='self-center text-sm font-extrabold underline underline-offset-2'
          style={SOFT}
          onClick={onStop}
        >
          Stop the basket
        </button>
      )}
    </>
  )
}

/**
 * The basket: some of the habitat's pets, fed one amount on one schedule. Before it starts:
 * pick the pets, the amount and how often. After: one tap feeds them all when a meal is due.
 * Pretend meals (the sample, a wallet only looked at) are logged at today's prices with no
 * wallet. The owner feeds each pet through its own quote and its own signed buy, one at a time.
 * @param {{ scope: string, pets: { state: Object, card: Object }[], game: Object,
 *   demo: boolean, pretend: boolean, meals: Object, bowlUsd: number|null, now: number|null,
 *   onFed?: () => void, onClose: () => void }} props onFed: once an owner's meal is over
 */
export const BasketSheet = (props) => {
  const { scope, pets, game, demo, pretend, meals, bowlUsd, now, onFed, onClose } = props
  const { basket, start, fed, stop } = useBasket(scope)
  const [run, setRun] = useState(null)
  const choices = basketPetsOf(pets.map((pet) => pet.state))
  const choicePets = choices.map((state) => pets.find((pet) => pet.state === state))
  const states = pets.map((pet) => pet.state)

  const wearOf = (mint) => game?.pets?.[mint]?.wear ?? null

  const factsOf = (mint) => {
    const pet = pets.find((one) => one.state.address === mint)
    if (!pet) return null

    return {
      mint,
      symbol: pet.state.symbol,
      species: pet.state.kind?.species ?? null,
      priceUsd: pet.card.facts?.priceUsd ?? null,
      liquidityUsd: pet.card.facts?.liquidityUsd ?? null,
      bowlUsd,
      usualUsd: null,
      sample: false
    }
  }

  const finish = (results) => {
    if (Object.values(results).some(isFedResult)) fed()
    if (!pretend) onFed?.()
  }

  const feedPretend = () => {
    const rows = basketMealOf({ basket, states }).map(pricedRowOf(factsOf))
    const eating = rows.filter(isFeedable)

    eating.forEach((row) => {
      const { priceUsd, liquidityUsd } = factsOf(row.mint)
      meals.pretendFed(row.mint, { priceUsd, amountUsd: row.usd, liquidityUsd })
    })

    const results = Object.fromEntries(eating.map((row) => [row.mint, { kind: 'pretend' }]))
    setRun({ rows, results, over: true })
    finish(results)
  }

  const feedOwner = () => {
    const rows = basketMealOf({ basket, states, bowlUsd })
    const over = !rows.some(isFeedable)

    setRun({ rows, results: {}, over })
    if (over) finish({})
  }

  // One pet's answer: fed, skipped or stopped. The meal is over after a stop or the last pet.
  const record = (mint, result) => {
    if (result.kind === 'fed') meals.fed(mint, result.feed)

    const results = { ...run.results, [mint]: result }
    const next = { ...run, results }
    const over = result.kind === 'stopped' || !turnOf(next)

    setRun({ ...next, over })
    if (over) finish(results)
  }

  const stopBasket = () => {
    setRun(null)
    stop()
  }

  return (
    <Sheet label='Basket' onClose={onClose}>
      <div className='farm-panel basket-panel flex flex-col gap-4 pb-8'>
        <FarmBanner title='Basket' place='picnic'>
          <BasketIcon px={5} />
        </FarmBanner>
        <header className='flex flex-col gap-1.5'>
          <p className='text-base font-bold' style={SOFT}>{basket ? LINES.saved : LINES.intro}</p>
          <p className='text-sm font-bold' style={MUTED}>
            {pretend ? LINES.pretend : LINES.owner}
          </p>
        </header>
        {basket === null && (
          <Setup pets={choicePets} demo={demo} wearOf={wearOf} onStart={start} />
        )}
        {basket && (
          <Saved
            basket={basket}
            pets={pets}
            demo={demo}
            pretend={pretend}
            now={now}
            wearOf={wearOf}
            factsOf={factsOf}
            run={run}
            onFeedPretend={feedPretend}
            onFeedOwner={feedOwner}
            onResult={record}
            onStop={stopBasket}
          />
        )}
      </div>
    </Sheet>
  )
}
