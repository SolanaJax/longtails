import { boundsOf, pathsOf } from '@/app/components/pet/pixel/grid'
import { SHARED } from '@/app/components/pet/pixel/tone'

// A small pixel drawing on its own (a treat, the bowl), drawn at the biggest whole scale that
// fits its box, so every grid pixel is the same number of screen pixels.

// The box in grid pixels: the drawing, centred, with the rest as air.
const viewOf = (cells, width, height) => {
  const { left, right, top, bottom } = boundsOf(cells)
  const across = right - left + 1
  const down = bottom - top + 1
  const scale = Math.max(1, Math.floor(Math.min(width / across, height / down)))
  const viewWidth = width / scale
  const viewHeight = height / scale
  const startX = Math.round((left + across / 2 - viewWidth / 2) * scale) / scale
  const startY = Math.round((top + down / 2 - viewHeight / 2) * scale) / scale

  return `${ startX } ${ startY } ${ viewWidth } ${ viewHeight }`
}

/**
 * @param {Object} props
 * @param {Array} props.cells Grid cells in SHARED tones
 * @param {Object<string, string>} [props.colours] Other tones, for the hand-drawn pets' things
 * @param {number} props.width Pixels
 * @param {number} props.height Pixels
 * @param {string} props.label
 * @param {string} [props.className]
 */
export const Sprite = ({ cells, colours = SHARED, width, height, label, className }) => {
  const colourOf = (tone) => colours[tone] ?? null

  return (
    <svg
      viewBox={viewOf(cells, width, height)}
      width={width}
      height={height}
      className={className}
      shapeRendering='crispEdges'
      role='img'
      aria-label={label}
    >
      {pathsOf(cells, colourOf).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}
