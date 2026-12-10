import { PixelPattern } from '@/app/components/world/PixelArt'
import { pixelVars } from '@/app/components/world/pixels'
import { HILL_HEIGHT, HILL_ROWS, PEBBLES, TUFTS } from '@/app/components/world/sprites'

// Grass (or the graveyard's grey earth) with a stepped pixel hill along its top, on the same
// grid as the pets standing on it. The hill and the tufts sit behind the children: an absolute
// element paints over plain ones, so without the stacking context (isolate) and the -z-10 they
// would cover a strip of any pet that pokes up past the ground line.

const LOOKS = {
  grass: {
    fill: 'var(--grass)',
    hill: { g: 'var(--grass)', e: 'var(--grass-edge)' },
    dots: TUFTS,
    dot: { d: 'var(--grass-deep)' }
  },
  grave: {
    fill: 'var(--grave)',
    hill: { g: 'var(--grave)', e: 'var(--grave-deep)' },
    dots: PEBBLES,
    dot: { s: 'var(--grave-deep)' }
  }
}

const HILL_STYLE = {
  top: `calc(var(--px) * -${ HILL_HEIGHT })`,
  height: `calc(var(--px) * ${ HILL_HEIGHT })`
}

/**
 * @param {{ grave?: boolean, px?: number, className?: string, style?: Object, children?: any }}
 *   props `px` is one grid pixel, from gridPixelOf for the pets in this scene. Without it the
 *   scene's own --px is used.
 */
export const Ground = ({ grave = false, px, className = '', style, children }) => {
  const look = LOOKS[grave ? 'grave' : 'grass']
  const size = px ?? 3

  return (
    <div
      className={`relative isolate ${ className }`}
      style={{ background: look.fill, ...(px ? pixelVars(px) : {}), ...style }}
    >
      <PixelPattern
        rows={HILL_ROWS}
        legend={look.hill}
        px={size}
        className='absolute inset-x-0 -z-10 w-full'
        style={HILL_STYLE}
      />
      <PixelPattern
        rows={look.dots}
        legend={look.dot}
        px={size}
        className='absolute inset-0 -z-10 h-full w-full'
      />
      {children}
    </div>
  )
}
