'use client'

import { useEffect, useState } from 'react'
import {
  FISH,
  FISH_LEGEND,
  LILY,
  POND,
  POND_LEGEND,
  POND_THINGS_LEGEND,
  REEDS,
  RIPPLES,
  SPLASH
} from '@/app/components/habitat/sceneryArt'
import { Butterfly, Firefly, Piece, sizeOf } from '@/app/components/habitat/sceneryParts'
import { PixelArt } from '@/app/components/world/PixelArt'

const JUMP_MS = 1200

const useBriefly = (ms) => {
  const [on, setOn] = useState(0)

  useEffect(() => {
    if (!on) return

    const timer = setTimeout(() => setOn(0), ms)

    return () => clearTimeout(timer)
  }, [on, ms])

  return [on, () => setOn(Date.now())]
}

const FISH_AT = { rows: FISH, at: [12, -4] }
const SPLASH_AT = { rows: SPLASH, at: [13, 1] }

const Jump = ({ px }) => (
  <>
    <Piece piece={FISH_AT} legend={FISH_LEGEND} px={px} className='sc-jump' />
    <Piece piece={SPLASH_AT} legend={FISH_LEGEND} px={px} className='sc-jump-splash' />
  </>
)

export const PondCell = ({ y, px }) => {
  const [jumping, jump] = useBriefly(JUMP_MS)
  const { width, height } = sizeOf(POND, px)
  const reedsSide = { right: -px * 3 }
  const delay = { animationDelay: '1.7s' }

  return (
    <li data-pond='' className='absolute right-[19%]' style={{ top: y - height, zIndex: y }}>
      <button
        type='button'
        aria-label='Make the fish jump'
        className='pointer-events-auto relative block cursor-pointer'
        style={{ width, height }}
        onClick={jump}
      >
        <PixelArt rows={POND} legend={POND_LEGEND} px={px} className='absolute left-0 top-0' />
        <Piece piece={RIPPLES[0]} legend={POND_LEGEND} px={px} className='sc-a' />
        <Piece piece={RIPPLES[1]} legend={POND_LEGEND} px={px} className='sc-b' />
        <Piece piece={LILY} legend={POND_THINGS_LEGEND} px={px} className='sc-dim' />
        <PixelArt
          rows={REEDS}
          legend={POND_THINGS_LEGEND}
          px={px}
          className='sc-dim absolute'
          style={{ ...reedsSide, bottom: px * 2 }}
        />
        {jumping
          ? <Jump key={jumping} px={px} />
          : (
            <>
              <Piece
                piece={FISH_AT}
                legend={FISH_LEGEND}
                px={px}
                className='sc-fish'
                style={delay}
              />
              <Piece
                piece={SPLASH_AT}
                legend={FISH_LEGEND}
                px={px}
                className='sc-splash'
                style={delay}
              />
            </>
            )}
        <Butterfly
          tone='gold'
          px={px}
          path={2}
          style={{ left: px * 4, top: -px * 9 }}
        />
        <Firefly px={px} delay={1.8} style={{ left: px * 14, top: -px * 6 }} />
      </button>
    </li>
  )
}
