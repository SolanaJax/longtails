import { PixelPattern } from '@/app/components/world/PixelArt'
import { RAIN_TILE } from '@/app/components/world/sprites'

// The sky fades from top to bottom in a few hard bands instead of a smooth gradient.
const BAND_ROWS = 7

const bandOf = (kind, share) => {
  return `color-mix(in srgb, var(--sky-${ kind }-top) ${ share }%, var(--sky-${ kind }-bottom))`
}

const stop = (colour, from, to) => {
  return `${ colour } calc(var(--px, 3px) * ${ from }) calc(var(--px, 3px) * ${ to })`
}

export const skyBackground = (kind) => {
  const bands = [
    stop(bandOf(kind, 100), 0, BAND_ROWS),
    stop(bandOf(kind, 67), BAND_ROWS, BAND_ROWS * 2),
    stop(bandOf(kind, 33), BAND_ROWS * 2, BAND_ROWS * 3),
    `var(--sky-${ kind }-bottom) calc(var(--px, 3px) * ${ BAND_ROWS * 3 })`
  ]

  return `linear-gradient(180deg, ${ bands.join(', ') })`
}

const RAIN_LEGEND = { r: 'var(--rain)' }

// The rain is one tiled layer one tile taller than the sky. It falls by exactly one tile and
// starts over, so the loop has no jump.
export const Rain = ({ px }) => {
  const tile = RAIN_TILE.length * px

  return (
    <span
      className='animate-pixel-rain absolute inset-x-0 block'
      style={{ top: `${ -tile }px`, bottom: 0, '--tile': `${ tile }px` }}
    >
      <PixelPattern rows={RAIN_TILE} legend={RAIN_LEGEND} px={px} className='h-full w-full' />
    </span>
  )
}
