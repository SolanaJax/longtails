'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { LoadFailed } from '@/app/components/habitat/LoadFailed'
import { LoadingScene } from '@/app/components/habitat/LoadingScene'
import { PetDetails } from '@/app/components/sheet/PetDetails'
import { ShareButton } from '@/app/components/token/ShareButton'
import { UnknownToken } from '@/app/components/token/UnknownToken'
import { POLL_MS } from '@/app/components/habitat/useHabitat'
import { isUnlistedCard } from '@/app/lib/care/book'
import { useLivePets } from '@/app/lib/care/useLivePets'
import { keepCardPalette } from '@/app/lib/habitat/keep'
import { plainMessage, readLines, serverError } from '@/app/lib/lines'
import { useWallet } from '@/app/lib/solana/wallet'
import { useNow } from '@/app/lib/useNow'

const CARE_SCOPE = 'tokens'
const LOAD_FAILED = 'We could not load this token. Please try again in a minute.'
const LOADING_TITLE = 'Hatching this pet'
const LOADING_NOTE = 'Asking CoinGecko about this token. This can take a few seconds.'

const useTokenView = (address, initial) => {
  const [view, setView] = useState(initial)
  const [error, setError] = useState(null)

  useEffect(() => {
    let stopped = false
    let timer = null
    const controller = new AbortController()

    const onLine = (line) => {
      if (line.error) throw serverError(line.error)
      if (stopped) return

      setView((previous) => ({ ...line, card: keepCardPalette(previous?.card, line.card) }))
    }

    const load = async () => {
      try {
        const response = await fetch(`/api/token/${ address }`, { signal: controller.signal })
        if (!response.ok) throw new Error(LOAD_FAILED)

        await readLines(response, onLine)
        setError(null)
      } catch (problem) {
        if (problem.name !== 'AbortError') setError(plainMessage(problem, LOAD_FAILED))
      }

      if (!stopped) timer = setTimeout(load, POLL_MS)
    }

    load()

    return () => {
      stopped = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [address])

  return { view, error }
}

export const TokenView = ({ address, initial }) => {
  const { view, error } = useTokenView(address, initial)
  const now = useNow()
  const cards = useMemo(() => (view ? [view.card] : []), [view])
  const { account } = useWallet()

  // Care stays with the token page, but meals belong to the wallet that pays for them.
  const { live, answer, meals } = useLivePets(CARE_SCOPE, cards, now, {
    mealScope: account?.address ?? CARE_SCOPE
  })

  const [pet] = live
  const trade = account ? { isOwner: true, demo: false } : null

  if (!view && error) return <LoadFailed message={error} />
  if (!view) return <LoadingScene title={LOADING_TITLE} note={LOADING_NOTE} />
  if (isUnlistedCard(view.card)) return <UnknownToken address={address} />

  const { state } = pet

  return (
    <div className='mx-auto flex w-full max-w-xl flex-col gap-4 px-3 pt-5 lg:max-w-5xl'>
      <div className='flex flex-wrap items-center justify-between gap-3 px-1'>
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          One token on its own, no wallet needed.
        </p>
        <ShareButton
          path={`/t/${ address }`}
          title={`${ state.name } on Longtails`}
          text={state.headline}
          className='toy-button toy-button-primary'
        />
      </div>
      <div className='toy-card overflow-clip'>
        <PetDetails
          layout='page'
          card={pet.card}
          state={state}
          care={pet.care}
          onAnswer={(kind) => answer(address, kind)}
          now={now}
          plan={view.plan}
          trade={trade}
          mealRecord={pet.meals}
          meals={meals}
        />
      </div>
      <p className='px-1 text-sm' style={{ color: 'var(--ink-soft)' }}>
        Want to see every pet in a wallet? <Link href='/' className='toy-link'>Paste a wallet</Link>
      </p>
    </div>
  )
}
