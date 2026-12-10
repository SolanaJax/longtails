import { FullShine, Queasy, Rumble } from '@/app/components/pet/parts/Appetite'
import { Arms } from '@/app/components/pet/parts/Arms'
import {
  Belly,
  BodyFill,
  BodyOutline,
  Feet,
  Markings
} from '@/app/components/pet/parts/Body'
import { CollarBand, Tag } from '@/app/components/pet/parts/Collar'
import { Ears } from '@/app/components/pet/parts/Ears'
import { Face, Sweat } from '@/app/components/pet/parts/Face'
import { FaceItems, HeadItems, Wings } from '@/app/components/pet/parts/Items'
import { Pivot } from '@/app/components/pet/parts/Pivot'
import { darkOf } from '@/app/components/pet/parts/Snout'
import { Tail } from '@/app/components/pet/parts/Tail'
import { Leash, Newspaper } from '@/app/components/pet/props/Things'

// A panda's arms are dark. Everyone else's are the colour of the body.
export const limbFillOf = ({ genome, colours }) => {
  return genome.look?.limbs === 'dark'
    ? darkOf(colours)
    : undefined
}

// The pet facing us. A ghost is the same pet, pale, with a wavy hem instead of feet.
export const Front = ({ art, pose, pet }) => {
  const { anatomy, colours, ids, stroke, path } = art
  const { body, ground } = anatomy

  // A big logo badge sits under the chin, so an open mouth goes over it, not under it.
  const badge = anatomy.tagY !== undefined

  const tag = (
    <Tag
      art={art}
      clipId={ids.tag}
      imageUrl={pet.imageUrl}
      symbol={pet.symbol}
      faded={pose.ghost}
    />
  )

  return (
    <Pivot x={body.cx} y={ground} className='lt-sway'>
      <Tail art={art} ghost={pose.ghost} />
      <Pivot x={body.cx} y={ground} className='lt-breathe'>
        <Wings art={art} />
        <Ears art={art} droop={pose.droop} />
        <BodyFill path={path} colour={colours.body} />
        <g clipPath={`url(#${ ids.body })`}>
          <Markings art={art} />
          <Belly art={art} />
          {pose.round && <FullShine art={art} />}
          {pose.face.green && <Queasy art={art} fadeId={ids.queasy} />}
          <CollarBand art={art} />
        </g>
        <BodyOutline path={path} colour={colours.outline} width={stroke} />
        <Ears art={art} droop={pose.droop} front />
        {badge && tag}
        <Face art={art} look={pose.face} />
        <FaceItems art={art} />
        <HeadItems art={art} />
        {!badge && tag}
        {pose.has('nervous') && <Sweat art={art} />}
        {pose.appetite === 'hungry' && !pose.eating && <Rumble art={art} />}
      </Pivot>
      {!pose.ghost && <Feet art={art} />}
      {pose.has('news') && <Newspaper art={art} />}
      <Pivot x={body.cx} y={ground} className='lt-breathe'>
        <Arms art={art} pose={pose.arms} fill={limbFillOf(art)} />
      </Pivot>
      {pose.has('leash') && <Leash art={art} />}
    </Pivot>
  )
}
