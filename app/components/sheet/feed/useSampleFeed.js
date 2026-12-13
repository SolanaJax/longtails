'use client'

import { useEffect, useRef, useState } from 'react'
import { pretendBuyOf } from '@/app/lib/pet/meals'
import { play } from '@/app/lib/sound'

// How long the pretend feed "waits for the network", so the steps read like the real one.
const PRETEND_SEND_MS = 1_200

/**
 * The feed steps for sample pets: the same shape as useFeed, with no wallet and nothing sent.
 * The quote is worked out the way a real swap would (pretendBuyOf): the pool fee, then the
 * slippage in the coin's pools. `onFed` gets a confirmed result with no signature, so the
 * sample meal log fills in and the sample bowl goes down.
 * @param {{ mint: string, priceUsd: number, liquidityUsd?: number|null,
 *   onFed: (result: Object) => void }} props
 */
export const useSampleFeed = ({ mint, priceUsd, liquidityUsd = null, onFed }) => {
  const [step, setStep] = useState({ kind: 'pick' })
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const ask = (usd) => {
    const quote = pretendBuyOf({ usd: Number(usd), priceUsd, liquidityUsd })
    if (!quote) return

    setStep({ kind: 'quoted', usd, quote: { ...quote, usd } })
  }

  const confirm = () => {
    if (step.kind !== 'quoted') return

    const { quote } = step
    setStep({ kind: 'confirming', quote })

    timer.current = setTimeout(() => {
      setStep({ kind: 'finished', outcome: 'confirmed', quote })
      play('feed')
      onFed({
        outcome: 'confirmed',
        signature: null,
        mint,
        usd: quote.usd,
        tokens: quote.outUiAmount,
        priceUsd: quote.pricePerTokenUsd
      })
    }, PRETEND_SEND_MS)
  }

  const reset = () => setStep({ kind: 'pick' })

  return {
    step,
    expired: false,
    ask,
    confirm,
    reset,
    refresh: () => ask(step.usd)
  }
}
