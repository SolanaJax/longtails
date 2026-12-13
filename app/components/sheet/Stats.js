'use client'

import { useState } from 'react'
import {
  checkupRowId,
  healthPartsOf,
  partsShown,
  pointsText,
  toggleText
} from '@/app/components/sheet/healthParts'
import { useFoldOpener } from '@/app/components/sheet/Fold'
import { bondPointsText, daysTogetherText } from '@/app/components/sheet/playWords'
import { Veil } from '@/app/components/sheet/Veil'
import { healthOf, isEnergyKnown, isGhost } from '@/app/lib/attention'
import { bagValueText, capNoteOf, valueKindOf } from '@/app/lib/bag'
import { UNKNOWN, formatPrice } from '@/app/lib/format'
import { levelOf } from '@/app/lib/game/levels'

const NOT_KNOWN = 'Not known'

const orNotKnown = (text) => (text === UNKNOWN ? NOT_KNOWN : text)

const amountText = (amount, symbol) => {
  const digits = amount >= 1000 ? 0 : 4
  const number = amount.toLocaleString('en-US', { maximumFractionDigits: digits })

  return `${ number } ${ symbol }`
}

const Bar = ({ value, colour }) => (
  <span
    className='mt-1 block h-2.5 w-full overflow-hidden rounded-full border-2'
    style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
  >
    <span className='block h-full' style={{ width: `${ value }%`, background: colour }} />
  </span>
)

const Stat = ({ label, value, note, wide = false, children }) => (
  <div
    className={`flex flex-col rounded-2xl border-2 px-3 py-2 ${ wide ? 'col-span-2' : '' }`}
    style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
  >
    <span
      className='text-[11px] font-extrabold uppercase tracking-wide'
      style={{ color: 'var(--muted)' }}
    >
      {label}
    </span>
    <span className='text-lg font-black leading-tight'>{value}</span>
    {note && <span className='text-xs' style={{ color: 'var(--ink-soft)' }}>{note}</span>}
    {children}
  </div>
)

const HEALTH_COLOURS = [
  { from: 70, colour: 'var(--good)' },
  { from: 40, colour: 'var(--watch)' },
  { from: 0, colour: 'var(--bad)' }
]

const healthColour = (health) => HEALTH_COLOURS.find((row) => health >= row.from).colour

// A big bag is counted at what one sale of it would fetch now ("about $13.9K" for an $18K
// listed bag), so its label says so.
const BAG_LABELS = { sale: 'Your bag if sold now', pools: 'Your bag', listed: 'Your bag' }

const bagLabelOf = (holding) => BAG_LABELS[holding.valueKind ?? valueKindOf(holding)] ?? 'Your bag'

// `bagSale.line`: what one sale of a big bag would fetch, for a bag from 10% of its pools up.
// Both lines name the bag's problem, so they wait for the check-up question too.
const HoldingStat = ({ state, facts, bagSale = null, wide = false, veiled = false }) => {
  const { holding } = state
  const price = orNotKnown(formatPrice(facts?.priceUsd))
  if (!holding) return <Stat label='Price' value={price} wide={wide} />

  const capNote = veiled ? null : capNoteOf(holding)
  const saleLine = veiled ? null : bagSale?.line

  return (
    <Stat
      label={bagLabelOf(holding)}
      value={orNotKnown(bagValueText(holding))}
      note={amountText(holding.amount, state.symbol)}
      wide={wide}
    >
      {capNote && <span className='mt-1 text-xs' style={{ color: 'var(--muted)' }}>{capNote}</span>}
      {saleLine && (
        <span className='mt-1 text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
          {saleLine}
        </span>
      )}
    </Stat>
  )
}

// What a stat says before its data is in, or when the data could not be had.
const NOT_YET = {
  health: {
    waiting: { value: 'Checking…', note: 'Safety checks on their way' },
    missing: { value: 'Not known', note: 'Could not get the safety checks' }
  },
  energy: {
    waiting: { value: 'Checking…', note: 'Trading numbers on their way' },
    missing: { value: 'Not known', note: 'Could not get the trading numbers' }
  }
}

const NotYet = ({ label, words, waiting }) => {
  const { value, note } = waiting ? words.waiting : words.missing

  return <Stat label={label} value={value} note={note} wide />
}

const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const FLASH = [{ background: 'var(--accent-soft)' }, { background: 'transparent' }]

// Scrolls to the check-up row that explains a part and lights it up for a moment. Falls back to
// the top of the check-up when that row is not there.
const showInCheckup = (key) => {
  const row = document.getElementById(checkupRowId(key))
  const target = row ?? document.getElementById('pet-checkup')
  if (!target) return

  const still = prefersLessMotion()
  target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: row ? 'center' : 'start' })
  if (row && !still) row.animate(FLASH, { duration: 1600, easing: 'ease-out' })
}

const MUTED = { color: 'var(--muted)' }

// In a sheet whose check-up is folded away, the link opens it before it scrolls there.
const FOLD_OPEN_MS = 80

const PartRow = ({ part }) => {
  const openFold = useFoldOpener()

  const show = () => {
    if (!openFold) return showInCheckup(part.key)

    openFold('checkup')
    window.setTimeout(() => showInCheckup(part.key), FOLD_OPEN_MS)
  }

  return <PartButton part={part} onShow={show} />
}

const PartButton = ({ part, onShow }) => (
  <li>
    <button
      type='button'
      onClick={onShow}
      aria-label={`${ part.label }, ${ Math.abs(part.points) } points off. ${ part.text } ` +
        'See it in the check-up.'}
      className='flex w-full flex-col gap-0.5 rounded-xl px-2 py-1.5 text-left'
      style={{ background: 'var(--paper-2)' }}
    >
      <span className='flex w-full items-baseline gap-2'>
        <span className='min-w-0 flex-1 text-sm font-extrabold'>{part.label}</span>
        <span className='shrink-0 text-sm font-black' style={{ color: 'var(--bad)' }}>
          {pointsText(part.points)}
        </span>
        <span aria-hidden='true' className='shrink-0 text-sm font-black' style={MUTED}>›</span>
      </span>
      <span className='text-xs' style={{ color: 'var(--ink-soft)' }}>{part.text}</span>
    </button>
  </li>
)

// The parts that cost health points, biggest first, each one a way into the check-up.
const HealthParts = ({ parts }) => {
  const [open, setOpen] = useState(false)

  if (parts.length === 0) {
    return (
      <p className='mt-2 text-xs font-bold' style={{ color: 'var(--good)' }}>
        Nothing is costing it health right now.
      </p>
    )
  }

  return (
    <div className='mt-2 flex flex-col gap-1'>
      <span className='text-xs font-extrabold' style={{ color: 'var(--ink-soft)' }}>
        What costs it health
      </span>
      <ul className='flex flex-col gap-1'>
        {partsShown(parts, open).map((part) => <PartRow key={part.key} part={part} />)}
      </ul>
      {parts.length > partsShown(parts, false).length && (
        <button
          type='button'
          className='toy-link self-start text-xs'
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {toggleText(parts, open)}
        </button>
      )}
    </div>
  )
}

const hasVerdict = (row) => row.verdict && row.verdict !== 'unknown'

const HealthStat = ({ state, waiting }) => {
  const ghost = isGhost(state)
  if (ghost) return <Stat label='Health' value='Gone' wide />

  const health = healthOf(state)
  if (health === null) return <NotYet label='Health' words={NOT_YET.health} waiting={waiting} />

  const parts = healthPartsOf(state, { ghost, health })
  const checks = state.vitals ?? []
  const known = checks.filter(hasVerdict).length
  const coverage = checks.length ? ` · ${ known } of ${ checks.length } checks with data` : ''

  return (
    <Stat label='Health' value={`${ health } / 100`} note={`Game score${ coverage }`} wide>
      <Bar value={health} colour={healthColour(health)} />
      {parts && <HealthParts parts={parts} />}
    </Stat>
  )
}

const EnergyStat = ({ state, waiting }) => {
  if (isGhost(state)) return <Stat label='Energy' value='Gone' wide />

  const asleep = state.conditions.includes('asleep')
  const unknown = !asleep && !isEnergyKnown(state)
  if (unknown) return <NotYet label='Energy' words={NOT_YET.energy} waiting={waiting} />

  return (
    <Stat
      label='Energy'
      value={asleep ? 'Asleep' : `${ state.energy } / 100`}
      note={state.energyText || 'How busy trading is'}
      wide
    >
      <Bar value={state.energy} colour='var(--accent)' />
    </Stat>
  )
}

// Bond counts up through levels now, with no cap and no streak to lose.
// level: game.pets[mint].level once the game is ready (it knows the pet's own ladder), else
// worked out from the care record.
const BondStat = ({ record, state, level: gameLevel = null }) => {
  if (!record) return <Stat label='Bond' value='…' />

  const level = gameLevel ?? levelOf(record.bond, state.address)
  const into = level.need ? Math.round((level.into / level.need) * 100) : 100
  const days = daysTogetherText(record.daysTogether ?? 0)

  return (
    <Stat
      label='Bond'
      value={`Level ${ level.level } · ${ level.name }`}
      note={bondPointsText(level)}
    >
      <Bar value={into} colour='var(--heart)' />
      <span className='mt-1 text-xs' style={MUTED}>{days}</span>
    </Stat>
  )
}

// Health and energy take the full width, since both explain themselves in a line or more. With
// free play the bond card shows the bond, so `bond` is off and the bag takes the row. `veiled`
// while the pet's check-up question waits: health, its parts and colour would answer it.
export const Stats = (props) => {
  const { state, facts, record, bagSale = null, waiting = false, bond = true } = props
  const { veiled = false, level = null } = props

  return (
    <div className='grid grid-cols-2 gap-2 px-5'>
      <Veil on={veiled} label='Health' className='col-span-2'>
        <HealthStat state={state} waiting={waiting} />
      </Veil>
      <EnergyStat state={state} waiting={waiting} />
      <HoldingStat
        state={state}
        facts={facts}
        bagSale={bagSale}
        wide={!bond}
        veiled={veiled}
      />

      {bond && <BondStat record={record} state={state} level={level} />}
    </div>
  )
}
