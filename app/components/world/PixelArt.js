import { useId } from 'react'
import { pathsOf } from '@/app/components/pet/pixel/grid'
import { artOf, sizeOfRows } from '@/app/components/world/pixels'

// Pixel art for the world, drawn from rows of characters. The legend maps each character to a
// colour, usually a CSS variable, so the art follows the light and dark themes. One path per
// colour keeps a whole sprite to a handful of nodes.

const colourOf = (tone) => tone

const Paths = ({ rows, legend }) => pathsOf(artOf(rows, legend), colourOf).map(({ fill, d }) => (
  <path key={fill} fill={fill} d={d} />
))

/**
 * One sprite, every grid pixel `px` screen pixels.
 * @param {{ rows: string[], legend: Object<string, string>, px: number, className?: string,
 *   style?: Object, label?: string }} props
 */
export const PixelArt = ({ rows, legend, px, className, style, label }) => {
  const { width, height } = sizeOfRows(rows)

  return (
    <svg
      width={width * px}
      height={height * px}
      viewBox={`0 0 ${ width } ${ height }`}
      shapeRendering='crispEdges'
      className={className}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <Paths rows={rows} legend={legend} />
    </svg>
  )
}

const patternIdOf = (id) => `px${ id.replace(/[^a-zA-Z0-9]/g, '') }`

/**
 * A tile of pixel art repeated over the whole box: grass, stones, rain, a fence. The tile is a
 * whole number of screen pixels, so it repeats without seams.
 * @param {{ rows: string[], legend: Object<string, string>, px: number, className?: string,
 *   style?: Object }} props
 */
export const PixelPattern = ({ rows, legend, px, className, style }) => {
  const id = patternIdOf(useId())
  const { width, height } = sizeOfRows(rows)

  return (
    <svg aria-hidden='true' shapeRendering='crispEdges' className={className} style={style}>
      <defs>
        <pattern id={id} width={width * px} height={height * px} patternUnits='userSpaceOnUse'>
          <g transform={`scale(${ px })`}>
            <Paths rows={rows} legend={legend} />
          </g>
        </pattern>
      </defs>
      <rect width='100%' height='100%' fill={`url(#${ id })`} />
    </svg>
  )
}
