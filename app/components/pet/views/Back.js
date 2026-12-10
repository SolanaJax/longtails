import { Arms } from '@/app/components/pet/parts/Arms'
import { BodyFill, BodyOutline, Feet, Markings } from '@/app/components/pet/parts/Body'
import { Bow, CollarBand } from '@/app/components/pet/parts/Collar'
import { Ears } from '@/app/components/pet/parts/Ears'
import { HeadItems, Wings } from '@/app/components/pet/parts/Items'
import { Pivot } from '@/app/components/pet/parts/Pivot'
import { Tail } from '@/app/components/pet/parts/Tail'
import { limbFillOf } from '@/app/components/pet/views/Front'

const TUCKED_ARMS = { left: -14, right: -14 }

// Sulking: the pet turns its back on its owner. The tail curls up in front of us instead.
export const Back = ({ art }) => {
  const { anatomy, colours, ids, stroke, path } = art
  const { body, ground } = anatomy

  return (
    <Pivot x={body.cx} y={ground} className='lt-sway'>
      <Feet art={art} />
      <Pivot x={body.cx} y={ground} className='lt-breathe'>
        <Arms art={art} pose={TUCKED_ARMS} fill={limbFillOf(art)} />
        <Ears art={art} droop={8} back />
        <BodyFill path={path} colour={colours.body} />
        <g clipPath={`url(#${ ids.body })`}>
          <Markings art={art} />
          <CollarBand art={art} back />
        </g>
        <BodyOutline path={path} colour={colours.outline} width={stroke} />
        <Wings art={art} />
        <Bow art={art} />
        <HeadItems art={art} />
      </Pivot>
      <Tail art={art} back />
    </Pivot>
  )
}
