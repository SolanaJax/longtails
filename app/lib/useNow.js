'use client'

import { useSyncExternalStore } from 'react'

const TICK_MS = 30_000

// Rounded so React gets the same value on every read within one tick.
const currentTick = () => Math.floor(Date.now() / TICK_MS) * TICK_MS

const subscribe = (listener) => {
  const timer = setInterval(listener, TICK_MS)

  return () => clearInterval(timer)
}

const noTimeOnServer = () => null

// The time, refreshed every 30 seconds. Null on the server and during hydration, so server
// HTML never depends on the clock.
export const useNow = () => useSyncExternalStore(subscribe, currentTick, noTimeOnServer)
