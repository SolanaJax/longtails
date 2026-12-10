'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { fedBasketOf, startedBasketOf } from '@/app/lib/basket/basket'
import { readBasket, subscribe, writeBasket } from '@/app/lib/care/store'
import { nowIn } from '@/app/lib/care/useCare'

const nothingOnServer = () => undefined

/**
 * The scope's basket, saved in this browser next to its game and meal books. `basket` is null
 * with none, and undefined on the server and during hydration. Stamps go on the scope's clock
 * (the sample's own clock in the sample), like meals.
 *   start({ mints, amountUsd, every })
 *   fed()     a basket meal ran: the next one is due on the schedule
 *   stop()
 * @param {string} scope Wallet address or 'demo'
 */
export const useBasket = (scope) => {
  const basket = useSyncExternalStore(subscribe, () => readBasket(scope), nothingOnServer)

  const start = useCallback((pick) => {
    writeBasket(scope, startedBasketOf({ ...pick, at: nowIn(scope) }))
  }, [scope])

  const fed = useCallback(() => {
    const current = readBasket(scope)
    if (current) writeBasket(scope, fedBasketOf(current, nowIn(scope)))
  }, [scope])

  const stop = useCallback(() => writeBasket(scope, null), [scope])

  return useMemo(() => ({ basket, start, fed, stop }), [basket, start, fed, stop])
}
