import { memo } from 'react'
import { PixelArt, PixelPattern } from '@/app/components/world/PixelArt'
import { sizeOfRows } from '@/app/components/world/pixels'
import {
  CLOUDS,
  RAIN_SKIES,
  RAIN_TILE,
  SUN_ROWS,
  SUN_SKIES
} from '@/app/components/world/sprites'
import { HILLS_ROWS, cloudRowsOf } from '@/app/components/run/sprites'

// The sky behind the walk: the habitat's sun and rain, and two layers that slide by slower than
// the ground, far hills and clouds. The game loop moves the layers; each is one tile wider than
// the box and slides by less than a tile, so it never runs out.

export const HILLS_SIZE = sizeOfRows(HILLS_ROWS)
export const CLOUDS_SIZE = sizeOfRows(cloudRowsOf(1))

// The hills go on below their tile, so they never show sky under them when the walk goes
// down into a valley.
const HILLS_FOOT = 900

// Even a sunny sky gets a couple of clouds, so the sky moves.
const MIN_CLOUDS = 2

// How fast each layer slides against the ground.
export const PARALLAX = { hills: 0.3, clouds: 0.1 }

const hillsLegendOf = (kind) => ({
  h: `color-mix(in srgb, var(--grass) 42%, var(--sky-${ kind }-bottom))`,
  e: `color-mix(in srgb, var(--grass-edge) 40%, var(--sky-${ kind }-bottom))`
})

const CLOUD_LEGEND = {
  c: 'var(--cloud)',
  s: 'color-mix(in srgb, var(--cloud) 78%, var(--rain))'
}

const SUN_LEGEND = {
  s: 'var(--sun)',
  h: 'color-mix(in srgb, var(--sun) 55%, transparent)'
}

const RAIN_LEGEND = { r: 'var(--rain)' }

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
 * @param {{ kind: string, px: number, hillsRef: Object, cloudsRef: Object, cloudsTop: number }}
 *   props `hillsRef` and `cloudsRef` are moved by the game loop
 */
const BackdropView = ({ kind, px, hillsRef, cloudsRef, cloudsTop }) => {
  const cloudRows = cloudRowsOf(Math.max(MIN_CLOUDS, CLOUDS[kind] ?? 1))
  const clouds = sizeOfRows(cloudRows)
  const legend = hillsLegendOf(kind)

  return (
    <div aria-hidden='true' className='pointer-events-none absolute inset-0 overflow-hidden'>
      {SUN_SKIES.includes(kind) && (
        <PixelArt
          rows={SUN_ROWS}
          legend={SUN_LEGEND}
          px={px}
          className='absolute'
          style={{ right: `${ px * 6 }px`, top: `${ cloudsTop }px` }}
        />
      )}
      <div
        ref={cloudsRef}
        className='absolute left-0'
        style={{
          top: cloudsTop,
          width: `calc(100% + ${ clouds.width * px }px)`,
          height: clouds.height * px,
          willChange: 'transform'
        }}
      >
        <PixelPattern rows={cloudRows} legend={CLOUD_LEGEND} px={px} className='h-full w-full' />
      </div>
      <div
        ref={hillsRef}
        className='absolute left-0 top-0 flex flex-col'
        style={{ width: `calc(100% + ${ HILLS_SIZE.width * px }px)`, willChange: 'transform' }}
      >
        <PixelPattern
          rows={HILLS_ROWS}
          legend={legend}
          px={px}
          className='w-full'
          style={{ height: HILLS_SIZE.height * px }}
        />
        <div className='w-full' style={{ height: HILLS_FOOT, background: legend.h }} />
      </div>
      {RAIN_SKIES.includes(kind) && <Rain px={px} />}
    </div>
  )
}

export const Backdrop = memo(BackdropView)
