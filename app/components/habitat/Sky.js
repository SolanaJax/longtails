import { PixelArt, PixelPattern } from '@/app/components/world/PixelArt'
import {
  CLOUD_SHAPES,
  CLOUDS,
  RAIN_SKIES,
  RAIN_TILE,
  SUN_ROWS,
  SUN_SKIES
} from '@/app/components/world/sprites'

// The sky over a scene, in pixels on the same grid as the pets. Its colours and weather follow
// the wallet's overall mood. Everything that moves moves in whole grid pixels.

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

const SUN_LEGEND = {
  s: 'var(--sun)',
  h: 'color-mix(in srgb, var(--sun) 55%, transparent)'
}

const CLOUD_LEGEND = {
  c: 'var(--cloud)',
  s: 'color-mix(in srgb, var(--cloud) 78%, var(--rain))'
}

// How far a cloud travels in grid pixels before it starts over. Wide enough for any screen.
const DRIFT_STEPS = 480

const Sun = ({ px }) => (
  <PixelArt
    rows={SUN_ROWS}
    legend={SUN_LEGEND}
    px={px}
    className='absolute'
    style={{ right: `${ px * 4 }px`, top: `${ px * 2 }px` }}
  />
)

const Cloud = ({ index, px }) => (
  <span
    className='animate-pixel-drift absolute block'
    style={{
      left: `${ -px * 18 }px`,
      top: `${ px * (3 + (index % 3) * 5) }px`,
      animationDuration: `${ 90 + index * 31 }s`,
      animationDelay: `-${ 20 + index * 37 }s`,
      '--drift': `${ px * DRIFT_STEPS }px`
    }}
  >
    <PixelArt rows={CLOUD_SHAPES[index % 2]} legend={CLOUD_LEGEND} px={px} />
  </span>
)

const RAIN_LEGEND = { r: 'var(--rain)' }

// The rain is one tiled layer one tile taller than the sky. It falls by exactly one tile and
// starts over, so the loop has no jump.
const Rain = ({ px }) => {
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

/**
 * @param {{ kind: string, px?: number }} props px is one grid pixel of the pets in the scene
 */
export const Sky = ({ kind, px = 3 }) => (
  <div aria-hidden='true' className='pointer-events-none absolute inset-x-0 top-0 h-48'>
    {SUN_SKIES.includes(kind) && <Sun px={px} />}
    {Array.from({ length: CLOUDS[kind] ?? 1 }, (_, index) => (
      <Cloud key={index} index={index} px={px} />
    ))}
    {RAIN_SKIES.includes(kind) && <Rain px={px} />}
  </div>
)
