import { round } from '@/app/components/pet/lib/geometry'

// Moves the origin to (x, y), so a CSS animation on `className` turns or squashes around that
// point. The static pose never depends on the animation.
export const Pivot = ({ x, y, className, style, children }) => (
  <g transform={`translate(${ round(x) } ${ round(y) })`}>
    <g className={className} style={style}>
      <g transform={`translate(${ round(-x) } ${ round(-y) })`}>{children}</g>
    </g>
  </g>
)

// Places children at (x, y), turned by `angle` degrees, mirrored when `flip` is set.
export const Place = ({ x, y, angle = 0, scale = 1, flip = false, className, children }) => {
  const mirror = flip ? -1 : 1
  const transform = [
    `translate(${ round(x) } ${ round(y) })`,
    `scale(${ round(scale * mirror * 100) / 100 } ${ round(scale * 100) / 100 })`,
    `rotate(${ round(angle) })`
  ].join(' ')

  return <g transform={transform} className={className}>{children}</g>
}
