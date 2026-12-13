'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flyMany, popText } from '@/app/components/habitat/flight'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { play } from '@/app/lib/sound'

// Every counter on screen signs up here. A gain flies to the newest one, so inside a sheet it
// lands on the sheet's counter instead of the dimmed one in the header.
const counters = []

// Treats still in the air. Every counter holds them back, so no counter shows a gain before it
// lands, the dimmed one in the header included.
const flight = { treats: 0, listeners: new Set() }

const subscribeFlight = (listener) => {
  flight.listeners.add(listener)

  return () => flight.listeners.delete(listener)
}

const inFlight = () => flight.treats

const noneOnServer = () => 0

/**
 * How many treats are still in the air, so a screen can hold still until they land.
 * @returns {number}
 */
export const useTreatsInFlight = () => useSyncExternalStore(subscribeFlight, inFlight, noneOnServer)

const addInFlight = (amount) => {
  flight.treats = Math.max(0, flight.treats + amount)
  flight.listeners.forEach((listener) => listener())
}

/**
 * Treats gained somewhere: they fly from `from` (an element or a DOMRect) to the treat counter,
 * which bumps and plays the treat sound when they land.
 * @param {{ amount: number, from?: Element|DOMRect|null, label?: boolean }} gain
 */
export const sendTreats = ({ amount, from = null, label = true }) => {
  if (!(amount > 0)) return

  const counter = counters.at(-1)
  if (counter) counter({ amount, from, label })
}

const COUNTER_CLASS = [
  'pixel-box inline-flex min-h-10 items-center gap-1.5 px-2.5 text-base font-extrabold',
  'tabular-nums'
].join(' ')

const SOFT = { color: 'var(--ink-soft)' }

const COUNTER_STYLE = {
  '--px': '2px',
  '--pb-bg': 'var(--paper)',
  '--pb-edge': 'var(--pixel-edge)'
}

/**
 * The wallet's treats: the treat icon and the number. Gains fly in and show "+N" first, so the
 * number changes when they land, not before. `named` adds the word "treats", for the counter
 * people see first.
 * @param {{ treats: number, ready?: boolean, named?: boolean, className?: string }} props
 */
export const TreatCounter = ({ treats, ready = true, named = false, className = '' }) => {
  const icon = useRef(null)
  const pending = useTreatsInFlight()
  const [bump, setBump] = useState(0)

  useEffect(() => {
    const receive = ({ amount, from, label }) => {
      addInFlight(amount)
      if (label) popText({ at: from ?? icon.current, text: `+${ amount }`, icon: icon.current })

      // Each treat counts in as it lands, so the number climbs with the flight.
      flyMany({
        amount,
        from: from ?? icon.current,
        to: icon.current,
        node: icon.current,
        onEach: (share) => {
          addInFlight(-share)
          setBump((value) => value + 1)
        },
        onLand: () => play('treat')
      })
    }

    counters.push(receive)

    return () => {
      const index = counters.indexOf(receive)
      if (index >= 0) counters.splice(index, 1)
    }
  }, [])

  const shown = Math.max(0, treats - pending)

  return (
    <span
      className={`${ COUNTER_CLASS } ${ className }`}
      style={COUNTER_STYLE}
      role='status'
      aria-label={ready ? `${ treats } treats` : 'Treats'}
    >
      <span ref={icon} className='inline-flex'>
        <TreatIcon px={2} />
      </span>
      <span key={bump} className={bump > 0 ? 'animate-bump inline-block' : 'inline-block'}>
        {ready ? shown : '·'}
      </span>
      {named && <span className='hidden text-sm font-bold sm:inline' style={SOFT}>treats</span>}
    </span>
  )
}
