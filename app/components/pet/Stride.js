import { profileOf } from '@/app/components/pet/pixel/profile'
import { SHARED } from '@/app/components/pet/pixel/tone'

const Layer = ({ art, tone }) => art?.map(({ d, fill }) => (
  <path key={fill} fill={tone(fill)} d={d} />
))

const Leg = ({ side, hip, tone, far, pad, biped }) => {
  const edge = tone('line')
  const fur = tone(far ? 'deep' : 'body')
  const toe = tone(far ? 'shade' : pad)
  const height = far && !biped ? 21 : 22

  return (
    <g transform={`translate(${ hip } ${ height })`}>
      <g className={side}>
        <g className='lt-thigh'>
          <path fill={edge} d='M-2 -2h4v7h-4z' />
          <path fill={fur} d='M-1 -2h2v6h-2z' />
        </g>
        <g className='lt-boot'>
          <path fill={edge} d={biped ? 'M-2 2h4v2h2v1h1v3h-7z' : 'M-2 2h4v3h1v3h-5z'} />
          <path fill={fur} d='M-1 2h2v4h-2z' />
          <path fill={toe} d={biped ? 'M-1 5h4v1h1v1h-5z' : 'M-1 5h2v1h1v1h-3z'} />
        </g>
      </g>
    </g>
  )
}

const padOf = (look) => {
  if (look.look.limbs === 'dark') return 'night'
  if (look.look.feet === 'beak') return 'orange'
  if (look.species === 'robot') return 'iron'

  return look.marking === 'socks' || !look.species || look.species === 'dog' ? 'cream' : 'light'
}

export const Stride = ({ pose, look, body, colourOf, parts, head, children }) => {
  if (pose.ghost || pose.stage === 'egg') return null

  const art = profileOf(look, parts)
  const { biped, arm, tail } = art
  const swap = { line: 'outline', deep: 'earShade', accent: 'ear', ear: 'deep' }
  const tone = (name) => colourOf(name) ?? colourOf(swap[name]) ?? SHARED[name] ?? SHARED.ink
  const leg = { tone, pad: padOf(look), biped }
  const kind = pose.asleep ? 'lt-nest' : 'lt-stride'

  return (
    <g className={kind} display='none' transform={body ? 'translate(-2 -5)' : undefined}>
      <g className='lt-bearing' data-biped={biped || undefined}>
        {!biped && <Leg {...leg} side='lt-right' hip={9} far />}
        <Leg {...leg} side={biped ? 'lt-right' : 'lt-back'} hip={biped ? 16 : 24} far />
        {biped && <Leg {...leg} side='lt-left' hip={15} />}
        <g className='lt-trunk'>
          <g className='lt-trail' transform={biped ? 'translate(3 0)' : undefined}>
            <g className='lt-sway'><Layer art={tail} tone={tone} /></g>
          </g>
          <Layer art={art.body} tone={tone} />
          <g className='lt-nod'>
            <g transform={biped ? 'translate(-3 0)' : undefined}>{head}</g>
          </g>
          {children && <g transform='translate(3 4)'>{children}</g>}
          {arm && <g className='lt-arm'><Layer art={arm} tone={tone} /></g>}
        </g>
        {pose.asleep && (
          <g>
            <path fill={tone('line')} d='M4 20h5v3h3v1h9v5h-3v1H9v-1H6v-2H4z' />
            <path fill={tone('shade')} d='M5 21h3v3h3v1h8v3h-2v1h-7v-1H7v-2H5z' />
            <path fill={tone('light')} d='M5 21h2v4H5zM8 25h5v2H8z' />
          </g>
        )}
        {!biped && <Leg {...leg} side='lt-left' hip={7} />}
        {!biped && <Leg {...leg} side='lt-front' hip={22} />}
      </g>
    </g>
  )
}
