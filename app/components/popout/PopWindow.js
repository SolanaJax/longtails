'use client'

import { useMemo } from 'react'
import { mayWaitWordsOf } from '@/app/components/habitat/checkupWaits'
import { useHabitat } from '@/app/components/habitat/useHabitat'
import { useWears } from '@/app/components/habitat/useWears'
import { PopEmpty, PopPet } from '@/app/components/popout/PopPet'
import { useLivePets } from '@/app/lib/care/useLivePets'
import { useNow } from '@/app/lib/useNow'

// The popup version of the desktop pet, for browsers without Document Picture-in-Picture.
export const PopWindow = ({ wallet, demo }) => {
  const { habitat, error } = useHabitat(wallet, { demo })
  const now = useNow()
  const wearOf = useWears(demo ? 'demo' : wallet)
  const cards = useMemo(() => habitat?.pets ?? [], [habitat])
  const { live } = useLivePets(demo ? 'demo' : wallet, cards, now, {
    bowlUsd: habitat?.totals?.bowlUsd ?? null,
    bowlSince: demo ? -Infinity : habitat?.updatedAt ?? -Infinity
  })

  // This window has no game, so it cannot tell an answered check-up: every pet that wants one
  // keeps quiet about what is wrong.
  const pets = live.map((pet) => ({ ...pet, checkupWords: mayWaitWordsOf({ pet, now }) }))

  const pick = (mint) => {
    const url = `/w/${ wallet }?pet=${ mint }`
    const opener = window.opener

    if (opener && !opener.closed) {
      opener.location.href = url
      opener.focus()
      return
    }

    window.open(url, '_blank')
  }

  if (!habitat) return <PopEmpty>{error ?? 'Waking the pets up…'}</PopEmpty>

  return <PopPet pets={pets} sample={demo} wearOf={wearOf} onPick={pick} />
}
