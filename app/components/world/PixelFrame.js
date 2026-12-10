import { pixelVars } from '@/app/components/world/pixels'

// A frame for a pixel scene: stepped corners instead of round ones, and a hard border one grid
// pixel thick. The outer box is the border colour cut to the staircase; the inner box is cut one
// step less and sits one grid pixel in, so the border follows the steps.

const corner = (steps, toX, toY) => Array.from({ length: steps }, (_, k) => [
  [k, steps - k],
  [k + 1, steps - k]
]).flat().concat([[steps, 0]]).map(([x, y]) => `${ toX(x) } ${ toY(y) }`)

const at = (count) => `calc(var(--px) * ${ count })`

const fromEnd = (count) => `calc(100% - var(--px) * ${ count })`

const reversed = (list) => [...list].reverse()

/**
 * The staircase polygon for clip-path, with `steps` grid pixels cut off each corner.
 * @param {number} steps
 */
export const steppedClipOf = (steps) => {
  if (steps <= 0) return 'none'

  const points = [
    ...corner(steps, at, at),
    ...reversed(corner(steps, fromEnd, at)),
    ...corner(steps, fromEnd, fromEnd),
    ...reversed(corner(steps, at, fromEnd))
  ]

  return `polygon(${ points.join(', ') })`
}

/**
 * @param {{ px: number, steps?: number, className?: string, style?: Object,
 *   innerClassName?: string, innerStyle?: Object, children?: any }} props
 */
export const PixelFrame = ({
  px,
  steps = 3,
  className = '',
  style,
  innerClassName = '',
  innerStyle,
  children
}) => (
  <div
    className={className}
    style={{
      ...pixelVars(px),
      padding: px,
      background: 'var(--edge)',
      clipPath: steppedClipOf(steps),
      ...style
    }}
  >
    <div
      className={`relative overflow-hidden ${ innerClassName }`}
      style={{ clipPath: steppedClipOf(steps - 1), ...innerStyle }}
    >
      {children}
    </div>
  </div>
)
