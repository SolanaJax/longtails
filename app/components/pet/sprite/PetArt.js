import { Coin } from '@/app/components/pet/sprite/coin'
import { pathsOf } from '@/app/components/pet/pixel/grid'
import { indexOf, pictureOf } from '@/app/components/pet/sprite/compose'

const pictures = new WeakMap()

const paint = (actor, index) => {
  if (!pictures.has(actor)) pictures.set(actor, new Map())

  const cache = pictures.get(actor)
  if (cache.has(index)) return cache.get(index)

  const { cells, shadow, ...bounds } = pictureOf(actor, index)
  const paths = pathsOf(cells, (fill) => fill)
  const layer = (
    <>
      {shadow > 0 && (
        <path
          opacity='0.24'
          fill='#16142b'
          d={`M${ 22 - shadow } 39h${ shadow * 2 }v2h-3v1H${ 25 - shadow }v-1h-3z`}
        />
      )}
      {paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </>
  )

  const tile = { layer, ...bounds }
  cache.set(index, tile)

  return tile
}

const viewOf = (size, { center, width }) => {
  const pixel = Math.max(1, Math.floor(size / width))
  const side = size / pixel
  const [x, y] = center.map((v) => v - Math.floor(size / 2) / pixel)

  return `${ x } ${ y } ${ side } ${ side }`
}

const cycleOf = (actor) => {
  if (actor.action === 'rest' && actor.kind === 'egg') return 22
  if (actor.action === 'rest') return 24
  if (actor.action === 'sleep') return 18
  if (actor.action === 'happy') return 10

  return 8
}

const loopOf = (actor, west, size) => {
  const count = cycleOf(actor)
  const timing = Array.from({ length: count }, (_, i) => indexOf(actor, i))

  return actor.frames.map((_, i) => {
    const keys = timing.map((frame, j) => {
      return `${ 100 * j / count }% { opacity: ${ Number(frame === i) } }`
    })

    const name = `sprite-${ actor.kind }-${ actor.action }-${ actor.offset }-${ i }`
    const css = `@keyframes ${ name } { ${ keys.join(' ') } }`

    const animation = `${ name } ${ count * 100 }ms step-end infinite`

    return (
      <g key={i} opacity={i === 0 ? 1 : 0} style={{ animation }}>
        <style>{`@media (prefers-reduced-motion: no-preference) { ${ css } }`}</style>
        {paint(actor, i).layer}
        <Coin actor={actor} index={i} west={west} size={size} />
      </g>
    )
  })
}

// Pass a prepared actor when a field clock drives the same set of drawings many times.
export const PetArt = (props) => {
  const { state, size = 160, tick, west, withStyles = true, actor } = props
  const { kind, action, frames, icon } = actor
  const animate = !icon && tick == null && withStyles && frames.length > 1
  const index = tick == null ? 0 : indexOf(actor, tick)
  const tile = paint(actor, index)
  const label = state?.name || state?.symbol || kind
  const key = props.meal?.key ?? props.reactionKey

  return (
    <svg
      key={key}
      viewBox={viewOf(size, tile)}
      width={size}
      height={size}
      data-sprite={kind}
      data-pose={action}
      data-expression={actor.expression ?? undefined}
      data-frame={index}
      role='img'
      aria-label={`${ label }, ${ kind }, ${ actor.expression ?? action }`}
      shapeRendering='crispEdges'
    >
      <g transform={west && !icon ? 'translate(44 0) scale(-1 1)' : undefined}>
        {animate ? loopOf(actor, west, size) : tile.layer}
        {!animate && <Coin actor={actor} index={index} west={west} size={size} />}
      </g>
    </svg>
  )
}
