'use client'

import { useCallback, useEffect, useState } from 'react'
import { isGhost } from '@/app/lib/attention'
import { isUnlistedCard } from '@/app/lib/care/book'
import { readLines } from '@/app/lib/lines'

const hasVitals = (card) => (card.state.vitals ?? []).length > 0

// Ghost cards can come without their check-up, to keep big wallets light.
const needsDetail = (card) => Boolean(card) && isGhost(card.state) && !hasVitals(card)

const fetchTokenCard = async (mint, signal) => {
  let last = null
  const response = await fetch(`/api/token/${ mint }`, { signal })
  if (!response.ok) return null

  await readLines(response, (line) => {
    if (line.card) last = line.card
  })

  return last
}

/**
 * Asks the token API once for the check-up of the ghost that is open, when its card came
 * without one. A failed answer is kept as null, so it is only asked again from `retry`.
 * @returns {{ details: Object, failed: boolean, retry: Function }} `details` are the loaded
 *   token cards by mint, `failed` is about the open card
 */
export const useGhostDetail = (card) => {
  const [details, setDetails] = useState({})
  const asked = card && card.state.address in details
  const mint = needsDetail(card) && !asked ? card.state.address : null

  useEffect(() => {
    if (!mint) return

    const controller = new AbortController()

    const load = async () => {
      try {
        const detail = await fetchTokenCard(mint, controller.signal)
        setDetails((current) => ({ ...current, [mint]: detail }))
      } catch (problem) {
        if (problem.name !== 'AbortError') setDetails((current) => ({ ...current, [mint]: null }))
      }
    }

    load()

    return () => controller.abort()
  }, [mint])

  const failed = Boolean(card) && details[card.state.address] === null

  const retry = useCallback((address) => {
    setDetails(({ [address]: _dropped, ...rest }) => rest)
  }, [])

  return { details, failed, retry }
}

// The token API judges the token afresh. When it finds it alive again, or no longer listed, its
// check-up is not this ghost's, so the sheet says so instead of mixing the two.
const isRevived = (detail) => !isGhost(detail.state) || isUnlistedCard(detail)

// The ghost keeps its own stage, holding and headline. The check-up comes from the token API.
const withDetail = (card, detail) => {
  if (!detail) return card
  if (isRevived(detail)) return { ...card, revived: true }

  return {
    ...card,
    detail: detail.detail,
    news: card.news?.length ? card.news : detail.news,
    facts: detail.facts ?? card.facts,
    pool: card.pool ?? detail.pool,
    coinId: card.coinId ?? detail.coinId,
    state: { ...card.state, vitals: detail.state.vitals, health: detail.state.health }
  }
}

export const withGhostDetails = (cards, details) => {
  return cards.map((card) => withDetail(card, details[card.state.address]))
}
