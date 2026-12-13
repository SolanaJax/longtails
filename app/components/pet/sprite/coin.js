import { coinAt, faceOf } from '@/app/components/pet/sprite/coinFace'

const faces = new WeakMap()

const paint = (look, unit) => {
  const source = look.logo ?? look
  if (!faces.has(source)) faces.set(source, new Map())

  const cache = faces.get(source)
  if (cache.has(unit)) return cache.get(unit)

  const { base, paths } = faceOf(look, unit)
  const side = unit * 14
  const view = `${ -side / 2 } ${ -side / 2 } ${ side } ${ side }`
  const art = (
    <>
      <path
        fill='#32192c'
        d='M-3-7h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1h-6v-1h-2v-1h-1v-2h-1v-6h1v-2h1v-1h2z'
      />
      <path fill='#e98a23' d='M-3-6h6v1h2v2h1v6h-1v2h-2v1h-6v-1h-2v-2h-1v-6h1v-2h2z'
      />
      <path fill='#ffdf65' d='M-3-6h6v1h2v2h1v5H5v1H-5v-1h-1v-5h1v-2h2z'
      />
      <path fill='#fffee4' d='M-3-6h4v1h-4zM-5-5h2v1h-1v1h-1zM-6-3h1v2h-1zM3 4h1v1H3z' />
      <path fill={base} d='M-2-5h4v1h2v2h1v4H4v2H2v1h-4v-1h-2v-2h-1v-4h1v-2h2z'
      />
      <svg x={-7} y={-7} width={14} height={14} viewBox={view}>
        {paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
      </svg>
    </>
  )
  cache.set(unit, art)

  return art
}

export const Coin = ({ actor, index, west, size }) => {
  const at = coinAt(actor, index)
  if (!at) return null

  const [x, y] = at
  const flip = west ? ' scale(-1 1)' : ''

  return (
    <g data-coin='' transform={`translate(${ x } ${ y })${ flip }`}>
      {paint(actor.look, Math.max(2, Math.floor(size / 44)))}
    </g>
  )
}
