'use client'

import { useEffect, useState } from 'react'
import { fetchChart } from '@/app/components/sheet/WalkOverlay'
import { backtestOf } from '@/app/lib/basket/backtest'
import { togetherOf } from '@/app/lib/basket/together'

// The same 90 days of daily prices Beat the plan plays from (/api/chart, CoinGecko's on-chain
// pool candles), for each pet in the basket. The backtest uses the last 30.
const RANGE = '90d'

const chartOf = async ({ card, signal }) => {
  try {
    const chart = await fetchChart({ card, range: RANGE, signal })

    return chart
  } catch {
    return null
  }
}

/**
 * The basket's backtest from real prices: { test, loading }, `test` null while they load or with
 * none. The sample has made-up prices only, so it gets none. Each pet's chart loads once while
 * the sheet is open.
 * @param {{ cards: Object[], amountUsd: number, every: 'day'|'week', demo: boolean }} input
 *   cards: the picked pets' cards
 */
export const useBacktest = ({ cards, amountUsd, every, demo }) => {
  const [now] = useState(Date.now)
  const [charts, setCharts] = useState({})
  const missing = demo ? [] : cards.filter((card) => !(card.state.address in charts))
  const missingKey = missing.map((card) => card.state.address).join()

  useEffect(() => {
    if (!missingKey) return

    const controller = new AbortController()
    const signal = controller.signal

    Promise.all(missing.map((card) => chartOf({ card, signal }))).then((answers) => {
      if (signal.aborted) return

      const loaded = missing.map((card, index) => [card.state.address, answers[index]])
      setCharts((current) => ({ ...current, ...Object.fromEntries(loaded) }))
    })

    return () => controller.abort()

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey])

  if (demo || cards.length === 0) return { test: null, loading: false }
  if (missing.length > 0) return { test: null, loading: true }

  const series = cards.map((card) => ({
    mint: card.state.address,
    points: charts[card.state.address]?.points
  }))

  // Listed-coin samples have a different timestamp convention from daily pool candles.
  const pools = cards.filter((card) => {
    const source = charts[card.state.address]?.from

    return source === 'pool' || source === 'otherPool'
  })

  const pairs = []
  for (const [index, left] of pools.entries()) {
    for (const right of pools.slice(index + 1)) {
      const a = charts[left.state.address].points
      const b = charts[right.state.address].points
      const result = togetherOf(a, b, now)
      if (result) pairs.push({ ...result, left: left.state, right: right.state })
    }
  }

  return { test: backtestOf({ series, amountUsd, every }), loading: false, pairs }
}
