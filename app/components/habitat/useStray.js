'use client'

import { useEffect, useState } from 'react'

const isStray = (answer) => typeof answer?.mint === 'string' && Boolean(answer.state)

const loadStray = async (signal) => {
  try {
    const response = await fetch('/api/stray', { signal })
    if (!response.ok) return null

    const answer = await response.json()

    return isStray(answer) ? answer : null
  } catch {
    return null
  }
}

/**
 * The day's stray from /api/stray (stray/live.js strayOf), asked for once `day` is set: the
 * habitat's own pets come first. Null while it loads and when there is none. Then no stray
 * shows.
 * @param {string|null} day Real UTC day
 */
export const useStray = (day) => {
  const [stray, setStray] = useState(null)

  useEffect(() => {
    if (!day) return

    const controller = new AbortController()

    loadStray(controller.signal).then((answer) => {
      if (!controller.signal.aborted) setStray(answer)
    })

    return () => controller.abort()
  }, [day])

  return stray?.day === day ? stray : null
}
