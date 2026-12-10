'use client'

import { useEffect, useState } from 'react'

export const isPast = (startedAt, lifetimeMs) => Date.now() - startedAt >= lifetimeMs

/**
 * True once `lifetimeMs` has passed since `startedAt`, false while there is no start time.
 * A new start time starts the clock again. Timers can run late in a background tab, so
 * handlers should also check isPast() themselves before using what ran out.
 */
export const useExpired = (startedAt, lifetimeMs) => {
  const [expiredFor, setExpiredFor] = useState(null)

  useEffect(() => {
    if (!startedAt) return

    const waitMs = Math.max(0, startedAt + lifetimeMs - Date.now())
    const timer = setTimeout(() => setExpiredFor(startedAt), waitMs)

    return () => clearTimeout(timer)
  }, [startedAt, lifetimeMs])

  return Boolean(startedAt) && expiredFor === startedAt
}
