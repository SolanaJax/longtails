'use client'

import { useState } from 'react'
import { usdText } from '@/app/components/sheet/actions'
import { PlanChart } from '@/app/components/sheet/PlanChart'
import { planLineOf, planUsdOf, recentMealsOf, statsLineOf } from '@/app/components/sheet/mealWords'
import {
  FEED_AMOUNTS_USD,
  PRETEND_PLAN_LINE,
  isMealDue,
  mealStreakOf,
  planWarningOf
} from '@/app/lib/pet/meals'

const CARD_CLASS = 'mx-5 flex flex-col gap-3 rounded-3xl border-2 p-4'

const Card = ({ id, label, title, children }) => (
  <section
    id={id}
    aria-label={label}
    className={CARD_CLASS}
    style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
  >
    <h3 className='font-display text-lg font-bold leading-tight'>{title}</h3>
    {children}
  </section>
)

const Muted = ({ children }) => (
  <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{children}</p>
)

const SIGN_EVERY_MEAL = 'You sign every meal yourself.'

const signLineOf = (pretend) => (pretend ? 'Pretend: no money moves.' : SIGN_EVERY_MEAL)

const EVERY_CHOICES = [
  { every: 'day', label: 'Every day' },
  { every: 'week', label: 'Every week' }
]

const Toggle = ({ on, onClick, children }) => (
  <button
    type='button'
    aria-pressed={on}
    onClick={onClick}
    className='min-h-10 flex-1 rounded-xl border-2 px-3 text-sm font-extrabold'
    style={{
      borderColor: on ? 'var(--accent)' : 'var(--line)',
      background: on ? 'var(--accent-soft)' : 'var(--paper)',
      color: on ? 'var(--accent)' : 'var(--ink)'
    }}
  >
    {children}
  </button>
)

const startTextOf = (plan) => (plan ? String(plan.amountUsd) : '5')

// Pick an amount and how often. The plan only reminds: each meal is still one signed buy.
const PlanForm = ({ plan, pretend, onSave, onCancel }) => {
  const [typed, setTyped] = useState(startTextOf(plan))
  const [every, setEvery] = useState(plan?.every ?? 'week')
  const usd = planUsdOf(typed)

  const submit = (event) => {
    event.preventDefault()
    if (usd) onSave({ amountUsd: usd, every })
  }

  return (
    <form className='flex flex-col gap-3' onSubmit={submit}>
      <div className='flex flex-wrap gap-2'>
        {FEED_AMOUNTS_USD.map((amount) => (
          <Toggle
            key={amount}
            on={usd === amount}
            onClick={() => setTyped(String(amount))}
          >
            {usdText(amount)}
          </Toggle>
        ))}
        <label
          className='flex min-h-10 flex-1 items-center gap-1 rounded-xl border-2 px-3 font-bold'
          style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
        >
          <span style={{ color: 'var(--muted)' }}>$</span>
          <input
            type='text'
            inputMode='decimal'
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            aria-label='Meal amount in dollars'
            className='w-14 bg-transparent outline-none'
          />
        </label>
      </div>
      <div className='flex gap-2'>
        {EVERY_CHOICES.map((choice) => (
          <Toggle
            key={choice.every}
            on={every === choice.every}
            onClick={() => setEvery(choice.every)}
          >
            {choice.label}
          </Toggle>
        ))}
      </div>
      <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
        {usd ? signLineOf(pretend) : 'Pick $1 to $500 a meal.'}
      </p>
      <div className='flex gap-2'>
        <button type='submit' className='toy-button toy-button-primary' disabled={!usd}>
          Save plan
        </button>
        <button type='button' className='toy-button' onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

// While its check-up question waits, the reason stays hidden (it would give the answer away),
// so the line says where the reason is instead of leaving a gap.
const REASON_IN_CHECKUP = 'Its check-up shows why.'

// Said only when there is a streak to keep (mealStreakOf).
const KEEPS_STREAK = 'Skipping now keeps the streak.'

// A meal is due while the pet is sick: skipping is the main move, and it keeps any streak.
const SickMeal = ({ reason, streak, onSkip, onFeed }) => (
  <div
    className='flex flex-col gap-2 rounded-2xl border-2 px-3 py-2.5'
    style={{ borderColor: 'var(--watch)', background: 'var(--watch-soft)' }}
  >
    <p className='text-sm font-bold'>
      Meal due, but it&apos;s sick. {reason || REASON_IN_CHECKUP}
      {streak > 0 && ` ${ KEEPS_STREAK }`}
    </p>
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
      <button type='button' className='toy-button toy-button-primary' onClick={onSkip}>
        Skip this one
      </button>
      <button type='button' className='toy-link text-sm' onClick={onFeed}>Feed anyway</button>
    </div>
  </div>
)

const FEED_WORDS = {
  real: (plan) => `Feed ${ usdText(plan.amountUsd) } now`,
  pretend: (plan) => `Pretend to feed ${ usdText(plan.amountUsd) }`
}

// A paused plan can't be fed or changed, only stopped.
const PlanActions = ({ due, paused, plan, pretend, onFeed, onChange, onStop }) => (
  <div className='flex flex-wrap gap-2'>
    {due && (
      <button type='button' className='toy-button toy-button-primary' onClick={onFeed}>
        {FEED_WORDS[pretend ? 'pretend' : 'real'](plan)}
      </button>
    )}
    {!paused && <button type='button' className='toy-button' onClick={onChange}>Change</button>}
    <button type='button' className='toy-button' onClick={onStop}>Stop</button>
  </div>
)

const PRETEND_CLASS = 'rounded-full px-2 py-0.5 text-[11px] font-black uppercase tracking-wide'

const PRETEND_STYLE = { background: 'var(--accent-soft)', color: 'var(--accent)' }

const PretendTag = () => <span className={PRETEND_CLASS} style={PRETEND_STYLE}>Pretend</span>

const PlanTitle = ({ pretend }) => (
  <span className='flex items-center gap-2'>
    Meal plan
    {pretend && <PretendTag />}
  </span>
)

const PlanCard = ({ pretend, children }) => (
  <Card id='pet-plan' label='Meal plan' title={<PlanTitle pretend={pretend} />}>
    {children}
  </Card>
)

const REAL_WHY = 'The same small meal on a schedule. You get a reminder and sign each one.'

// Said by a plan's start for a sick pet (planWarningOf), else nothing.
const PlanWarning = ({ state }) => {
  const warning = planWarningOf(state)
  if (!warning) return null

  return (
    <p className='text-sm font-bold' style={{ color: 'var(--watch)' }}>{warning}</p>
  )
}

// No plan yet: the pet's own ask for a pretend plan, a form for a real one, or nothing.
const NoPlan = ({ ask, canSet, pretend, state, onStart, onEdit }) => {
  if (ask) {
    return (
      <PlanCard pretend>
        <p className='text-base font-extrabold'>{ask.line}</p>
        <Muted>{PRETEND_PLAN_LINE}</Muted>
        <PlanWarning state={state} />
        <button
          type='button'
          className='toy-button toy-button-primary self-start'
          onClick={onStart}
        >
          Start a pretend plan
        </button>
      </PlanCard>
    )
  }

  if (!canSet) return null

  return (
    <PlanCard pretend={pretend}>
      <Muted>{pretend ? PRETEND_PLAN_LINE : REAL_WHY}</Muted>
      <PlanWarning state={state} />
      <button type='button' className='toy-button self-start' onClick={onEdit}>
        Set a meal plan
      </button>
    </PlanCard>
  )
}

// pausedLine is also the last of the lines: it shows once, at the top.
const PlanLines = ({ view }) => {
  const isShownAbove = (line) => line === view?.pausedLine
  const lines = [
    ...(view?.lines ?? []).filter((line) => !isShownAbove(line)),
    ...(view?.lookBacks ?? []).map((back) => back.line)
  ]

  if (lines.length === 0) return null

  return (
    <ul className='flex flex-col gap-1 text-sm font-bold'>
      {lines.map((line) => <li key={line}>{line}</li>)}
    </ul>
  )
}

/**
 * The meal plan: an amount and how often, kept on this device. It only reminds. When a meal is
 * due the pet asks for it, and a sick pet asks to skip it instead. `view` is the game's view of
 * the plan (game.meals.plans[mint]): its buys on a chart, the average and the lines. A pretend
 * plan (the sample, a wallet only looked at) feeds with one tap and moves no money.
 * @param {{ record: Object|null, view: Object|null, now: number|null, sick: boolean,
 *   reason: string|null, pretend: boolean, ask: Object|null, canSet: boolean, state: Object,
 *   onStart: Function, onSave: Function, onStop: Function, onFeed: Function,
 *   onSkip: Function }} props
 * A paused plan (view.paused: a ghost, or a pet that does not eat) is never due and says why.
 */
export const MealPlanCard = (props) => {
  const { record, view, now, sick, reason, pretend, ask, canSet, state = null } = props
  const { onStart, onSave, onStop, onFeed, onSkip } = props
  const [editing, setEditing] = useState(false)
  const plan = record?.plan ?? null

  // A plan started a moment ago is due at once, though `now` ticks only once a minute.
  const at = Math.max(Number.isFinite(now) ? now : 0, plan?.startAt ?? 0)
  const paused = Boolean(view?.paused)
  const due = !paused && Boolean(plan) && at > 0 && isMealDue(record, at)
  const isPretend = view?.pretend ?? pretend
  const planLine = paused ? view.pausedLine : planLineOf(record, at)

  const save = (next) => {
    onSave(next)
    setEditing(false)
  }

  const stop = () => {
    onStop()
    setEditing(false)
  }

  if (editing) {
    return (
      <Card id='pet-plan' label='Meal plan' title={plan ? 'Change the plan' : 'Set a meal plan'}>
        <PlanForm
          plan={plan}
          pretend={isPretend}
          onSave={save}
          onCancel={() => setEditing(false)}
        />
      </Card>
    )
  }

  if (!plan) {
    return (
      <NoPlan
        ask={ask}
        canSet={canSet}
        pretend={pretend}
        state={state}
        onStart={onStart}
        onEdit={() => setEditing(true)}
      />
    )
  }

  return (
    <PlanCard pretend={isPretend}>
      <p className='text-base font-extrabold'>{planLine}</p>
      {view && <PlanChart buys={view.buys} average={view.average} priceNow={view.priceNow} />}
      <PlanLines view={view} />
      {due && sick
        ? (
          <SickMeal
            reason={reason}
            streak={mealStreakOf(record, at)}
            onSkip={onSkip}
            onFeed={() => onFeed(plan.amountUsd)}
          />
        )
        : null}
      <PlanActions
        due={due && !sick}
        paused={paused}
        plan={plan}
        pretend={isPretend}
        onFeed={() => onFeed(plan.amountUsd)}
        onChange={() => setEditing(true)}
        onStop={stop}
      />
    </PlanCard>
  )
}

const MealRow = ({ row }) => (
  <li className='flex items-baseline gap-3 py-1.5'>
    <span className='w-12 shrink-0 text-xs font-extrabold' style={{ color: 'var(--muted)' }}>
      {row.day}
    </span>
    <span
      className='text-sm font-bold'
      style={{ color: row.skipped ? 'var(--ink-soft)' : 'var(--ink)' }}
    >
      {row.text}
    </span>
  </li>
)

/**
 * What it has eaten so far: the totals at today's price and the last few meals, skips too.
 * Hidden before the first meal or skip. `totals` off when the meal plan card above already
 * says what the meals add up to.
 */
export const MealLogCard = ({ record, symbol, priceUsd, totals = true }) => {
  const rows = recentMealsOf(record, symbol)
  if (rows.length === 0) return null

  const stats = totals ? statsLineOf(record, priceUsd) : null

  return (
    <Card label='Meal log' title='Meal log'>
      {stats && <p className='text-sm font-extrabold'>{stats}</p>}
      <ul className='divide-y-2 divide-(--line)'>
        {rows.map((row) => <MealRow key={row.key} row={row} />)}
      </ul>
    </Card>
  )
}
