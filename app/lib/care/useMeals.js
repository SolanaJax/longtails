'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import {
  fedIn,
  mealRecordIn,
  plannedIn,
  pretendFedIn,
  skippedIn,
  stoppedIn
} from '@/app/lib/care/meals'
import { readMeals, subscribe, writeMeals } from '@/app/lib/care/store'
import { nowIn } from '@/app/lib/care/useCare'
import { DEMO_WALLET } from '@/app/lib/demo'

const noBookOnServer = () => null

/**
 * The meal book for one scope: every pet's meal plan and log. `book` is null on the server and
 * during hydration. Each change reads the latest book first, so two tabs never undo each other.
 * Meals, skips and a new plan's start are stamped on the scope's clock (the sample's own clock
 * in the sample), whatever `at` the screen passed.
 *
 * Meals are pretend in the sample and for a wallet that is only viewed: kept in this browser,
 * with no money moved, and labelled. With a connected wallet they are real buys.
 *   fed(mint, result)              a finished feed from the feed flow. Pretend in the sample
 *   pretendFed(mint, { priceUsd, amountUsd?, liquidityUsd? })
 *                                  a pretend meal at the price shown now, the plan's amount by
 *                                  default, after the pool fee and the slip in liquidityUsd
 *                                  (pretendBuyOf). For a wallet that is only viewed
 *   skip(mint, { sick })
 *   plan(mint, { amountUsd, every, pretend? })   always pretend in the sample
 *   stop(mint)
 * @param {string} scope Wallet address, 'demo', or 'tokens'
 */
export const useMeals = (scope) => {
  const book = useSyncExternalStore(
    subscribe,
    () => readMeals(scope),
    noBookOnServer
  )

  const change = useCallback((update) => {
    writeMeals(scope, update(readMeals(scope)))
  }, [scope])

  // Meals are stamped here, on the scope's clock: the sample's own clock in the sample, so a
  // pretend meal on sample day 4 counts for day 4's meal.
  const isSample = scope === DEMO_WALLET

  const fed = useCallback((mint, result) => {
    const pretend = isSample || result?.pretend === true

    change((current) => fedIn(current, mint, { ...result, pretend, at: nowIn(scope) }))
  }, [change, scope, isSample])

  const pretendFed = useCallback((mint, meal) => {
    change((current) => pretendFedIn(current, mint, { ...meal, at: nowIn(scope) }))
  }, [change, scope])

  const skip = useCallback((mint, skipped) => {
    change((current) => skippedIn(current, mint, { ...skipped, at: nowIn(scope) }))
  }, [change, scope])

  // A plan keeps its first start; a new one starts now on the scope's clock.
  const plan = useCallback((mint, mealPlan) => {
    change((current) => {
      const startAt = mealRecordIn(current, mint)?.plan?.startAt ?? nowIn(scope)
      const pretend = isSample || mealPlan?.pretend === true

      return plannedIn(current, mint, { ...mealPlan, startAt, pretend })
    })
  }, [change, scope, isSample])

  const stop = useCallback((mint) => {
    change((current) => stoppedIn(current, mint))
  }, [change])

  return useMemo(() => {
    return { book, fed, pretendFed, skip, plan, stop }
  }, [book, fed, pretendFed, skip, plan, stop])
}
