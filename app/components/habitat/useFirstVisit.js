'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { VISITED_PREFIX } from '@/app/lib/habitat/paths'

// Whether this is the first time this browser opens a habitat (a wallet or the sample). The
// answer is read once per page load and kept, so it does not flip while the page is open.
// Someone who never played gets no "Welcome back".

const answers = new Map()

const readFirst = (scope) => {
  try {
    return window.localStorage.getItem(`${ VISITED_PREFIX }${ scope }`) === null
  } catch {
    return true
  }
}

const noChanges = () => () => {}

/**
 * @param {string|null} scope 'demo' or a wallet address
 * @returns {boolean} true on the first visit, and on the server
 */
export const useFirstVisit = (scope) => {
  const first = useSyncExternalStore(
    noChanges,
    () => {
      if (!scope) return true
      if (!answers.has(scope)) answers.set(scope, readFirst(scope))

      return answers.get(scope)
    },
    () => true
  )

  useEffect(() => {
    if (!scope) return

    try {
      window.localStorage.setItem(`${ VISITED_PREFIX }${ scope }`, String(Date.now()))
    } catch {
      // Private mode can refuse storage. Then every visit counts as a first one.
    }
  }, [scope])

  return first
}
