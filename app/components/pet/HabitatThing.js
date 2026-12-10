import { HABITAT_THINGS, THING_TONES } from '@/app/components/pet/habitatThings'
import { pathsOf } from '@/app/components/pet/pixel/grid'

// Frames swap with opacity, a whole frame at a time, like the pets. The CSS ships inside each
// moving SVG. Every frame after the first starts hidden, so with no CSS or with reduced motion a
// thing shows its first frame, which is a good still.
const THING_CSS = `
@keyframes lt-thing-2 {
  0% { opacity: 1 }
  50%, 100% { opacity: 0 }
}
@keyframes lt-thing-3 {
  0% { opacity: 1 }
  33.333%, 100% { opacity: 0 }
}
@media (prefers-reduced-motion: reduce) {
  .lt-thing-frame { animation: none !important }
}
`

const colourOf = (tone) => THING_TONES[tone] ?? null

const cellsOf = (rows) => rows.flatMap((row, y) => [...row].map((tone, x) => [x, y, tone]))

const Frame = ({ rows }) => pathsOf(cellsOf(rows), colourOf).map(({ fill, d }) => (
  <path key={fill} fill={fill} d={d} />
))

// Frame `index` of `count` shows for `tempo` seconds in turn: a negative delay starts each one
// at its own place in the shared cycle.
const frameStyleOf = (index, count, tempo) => {
  const delay = ((count - index) % count) * tempo

  return {
    opacity: index === 0 ? 1 : 0,
    animation: `lt-thing-${ count } ${ count * tempo }s step-end -${ delay }s infinite`
  }
}

// The view box: the art itself, or the art centred in a square for an icon.
const boxOf = ({ width, height }, square) => {
  if (!square) return { x: 0, y: 0, side: null }

  const side = Math.max(width, height)

  return {
    x: -Math.floor((side - width) / 2),
    y: -Math.floor((side - height) / 2),
    side
  }
}

/**
 * One habitat thing, drawn crisp. Things with frames move, unless reduced motion is on.
 * @param {Object} props
 * @param {string} props.thing One of HABITAT_THING_KEYS
 * @param {number} [props.scale] Screen pixels per grid pixel, to stand next to the pets
 * @param {number} [props.size] Draw it fitted into a square this many pixels wide instead, for
 *   the shop list
 * @param {string|null} [props.title] What a screen reader says; null when a label is next to it
 */
export const HabitatThing = ({ thing, scale = 3, size, title = null }) => {
  const art = HABITAT_THINGS[thing]
  if (!art) return null

  const { width, height, frames, tempo } = art
  const moving = frames.length > 1 && tempo
  const box = boxOf(art, Boolean(size))
  const viewWidth = box.side ?? width
  const viewHeight = box.side ?? height

  return (
    <svg
      width={size ?? width * scale}
      height={size ?? height * scale}
      viewBox={`${ box.x } ${ box.y } ${ viewWidth } ${ viewHeight }`}
      shapeRendering='crispEdges'
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      {moving && <style>{THING_CSS}</style>}
      {moving
        ? frames.map((rows, index) => (
          <g
            key={index}
            className='lt-thing-frame'
            style={frameStyleOf(index, frames.length, tempo)}
          >
            <Frame rows={rows} />
          </g>
        ))
        : <Frame rows={frames[0]} />}
    </svg>
  )
}
