'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { answerNeed, withNewPets } from '@/app/lib/care/book'
import { readBook, readGame, subscribe, writeBook } from '@/app/lib/care/store'
import { DEMO_WALLET } from '@/app/lib/demo'
import { clockOf } from '@/app/lib/game/sample'

const noBookOnServer = () => null

// The sample answers needs on its own clock (game/sample.js), so "Next day" brings them back.
// Its meals are stamped on the same clock (useMeals).
export const nowIn = (scope) => {
  return scope === DEMO_WALLET
    ? clockOf(readGame(scope), Date.now())
    : Date.now()
}

/**
 * The care book for one scope. `book` is null on the server and during hydration, so the first
 * browser render matches the server HTML, then it fills in.
 * @param {string} scope Wallet address, 'demo', or 'tokens'
 * @param {string[]} mints Pets on screen. Each gets a care record the first time it is seen.
 */
export const useCare = (scope, mints) => {
  const book = useSyncExternalStore(
    subscribe,
    () => readBook(scope),
    noBookOnServer
  )

  const mintList = mints.join(',')

  useEffect(() => {
    if (!mintList) return

    const current = readBook(scope)
    const next = withNewPets(current, mintList.split(','), nowIn(scope))
    if (next !== current) writeBook(scope, next)
  }, [scope, mintList])

  const answer = useCallback((mint, kind) => {
    writeBook(scope, answerNeed(readBook(scope), mint, kind, nowIn(scope)))
  }, [scope])

  return { book, answer }
}
