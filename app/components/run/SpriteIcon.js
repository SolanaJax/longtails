import { pixelsOf } from '@/app/components/pet/sprites'

// The pets' small sprites (crumb, treat, thorn) drawn as SVG: one path per colour.

/**
 * The sprite's paths with its top left at 0 0, for inside an <svg> or a <symbol>.
 * @param {{ rows: string[] }} props
 */
export const PixelSprite = ({ rows }) => {
  const byColour = new Map()

  pixelsOf(rows).forEach(([x, y, fill]) => {
    byColour.set(fill, `${ byColour.get(fill) ?? '' }M${ x } ${ y }h1v1h-1z`)
  })

  return [...byColour].map(([fill, d]) => <path key={fill} fill={fill} d={d} />)
}

/**
 * The sprite as an icon, `px` screen pixels to a pixel.
 * @param {{ rows: string[], px?: number, faded?: boolean }} props
 */
export const SpriteIcon = ({ rows, px = 3, faded = false }) => {
  const width = rows[0].length
  const height = rows.length

  return (
    <svg
      width={width * px}
      height={height * px}
      viewBox={`0 0 ${ width } ${ height }`}
      shapeRendering='crispEdges'
      style={faded ? { opacity: 0.25, filter: 'grayscale(1)' } : undefined}
      aria-hidden='true'
    >
      <PixelSprite rows={rows} />
    </svg>
  )
}
