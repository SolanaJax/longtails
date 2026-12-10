'use client'

import { useSyncExternalStore } from 'react'
import { readGame, subscribe } from '@/app/lib/care/store'

const nothingOnServer = () => null

/**
 * What each pet wears in a scope, mint to look, read straight from the saved game. For places
 * that only draw pets (the pop-out) and must not count as a visit, which useGame would.
 * @param {string} scope Wallet address or 'demo'
 */
export const useWears = (scope) => {
  const game = useSyncExternalStore(subscribe, () => readGame(scope), nothingOnServer)

  return (mint) => game?.pets?.[mint]?.wear ?? null
}
