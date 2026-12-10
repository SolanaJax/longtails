'use client'

import { useMemo } from 'react'
import { livePetsOf } from '@/app/lib/care/book'
import { bowlLeftOf } from '@/app/lib/care/meals'
import { useCare } from '@/app/lib/care/useCare'
import { useMeals } from '@/app/lib/care/useMeals'

const addressOf = (card) => card.state.address

/**
 * Cards as live pets: each with its care record and meal record applied, in the same order.
 * `bowlUsd` is the wallet's USDC from the last load and `bowlSince` when that was: meals fed
 * after it come off the bowl until the next load. Sample mode passes -Infinity. `mealScope` is
 * where meals are kept when it differs from the care scope: the token page keeps care under
 * 'tokens' but meals under the connected wallet.
 * @param {string} scope Wallet address, 'demo', or 'tokens'
 * @param {Object[]} cards Pet cards from the API
 * @param {number|null} now
 */
export const useLivePets = (scope, cards, now, options = {}) => {
  const { bowlUsd = null, bowlSince = -Infinity, mealScope = scope } = options
  const mints = useMemo(() => cards.map(addressOf), [cards])
  const { book, answer } = useCare(scope, mints)
  const meals = useMeals(mealScope)
  const bowlLeft = bowlLeftOf({ bowlUsd, book: meals.book, since: bowlSince })

  const live = useMemo(() => livePetsOf({
    cards,
    book,
    meals: meals.book,
    bowlUsd: bowlLeft,
    now
  }), [cards, book, meals.book, bowlLeft, now])

  return { live, answer, meals, bowlUsd: bowlLeft }
}
