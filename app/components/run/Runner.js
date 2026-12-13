import { useLayoutEffect, useRef, useState } from 'react'
import { pathsOf, artOf } from '@/app/components/pet/pixel/grid'
import { paintOf } from '@/app/components/pet/sprite/colour'
import { bindSprite } from '@/app/components/pet/sprite/drive'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { wornLook } from '@/app/components/pet/wear'
import { runnerRows } from '@/app/components/run/runnerArt'

export const Runner = ({ state, wear, reacting, size }) => {
  const node = useRef(null)
  const [{ action, tick = 0 }, move] = useState({})
  const look = wornLook(pixelLookOf(state), wear)
  const kind = look.species || 'plain'
  const items = [look.wear, look.neck, ...look.items]
  if (look.famous.hat && wear == null) items.push('hat')
  const rows = runnerRows(kind, action, tick, items, state.stage, reacting)
  const cells = artOf(rows, paintOf(state, null, look), 0, 0)

  useLayoutEffect(() => bindSprite(node.current, move), [])

  return (
    <svg
      ref={node}
      viewBox='0 0 24 24'
      width={size}
      height={size}
      data-performer={kind}
      data-sprite={kind}
      data-pose={action ?? 'rest'}
      data-frame={tick}
      shapeRendering='crispEdges'
      role='img'
      aria-label={state.symbol || kind}
    >
      {pathsOf(cells, (fill) => fill).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}
