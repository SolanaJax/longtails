'use client'

import { useEffect, useRef } from 'react'
import { play } from '@/app/lib/sound'

// Plays a sound the first time `on` is true, once, even when React runs the effect twice.
export const useSoundWhen = (on, kind) => {
  const played = useRef(false)

  useEffect(() => {
    if (!on || played.current) return

    played.current = true
    play(kind)
  }, [on, kind])
}

// The sound a panel makes as it comes up.
export const useOpenSound = (kind = 'open') => useSoundWhen(true, kind)
