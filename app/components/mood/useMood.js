'use client'

import { useEffect, useState } from 'react'

const moodUrlOf = (coinId) => `/api/mood?${ new URLSearchParams({ coin: coinId }) }`

const loadMood = async ({ coinId, signal }) => {
  try {
    const response = await fetch(moodUrlOf(coinId), { signal })
    if (!response.ok) return null

    const answer = await response.json()

    return Number.isFinite(answer?.value) ? answer : null
  } catch {
    return null
  }
}

/**
 * The market mood from /api/mood for today's question coin: { value, days, quiz, source }, or
 * null while it loads and when CoinGecko or the plan cannot give it. Then nothing shows. While
 * another coin loads the last answer stays, so the key does not blink; its `quiz.coinId` says
 * which coin the question is about.
 * @param {string|null} coinId
 * @param {string|null} day Real UTC day
 */
export const useMood = (coinId, day) => {
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    if (!coinId || !day) return

    const controller = new AbortController()

    loadMood({ coinId, signal: controller.signal }).then((mood) => {
      if (!controller.signal.aborted) setLoaded({ day, mood })
    })

    return () => controller.abort()
  }, [coinId, day])

  return loaded?.day === day && coinId ? loaded.mood : null
}
