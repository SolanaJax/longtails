import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { actorFor } from '@/app/components/pet/sprite/compose'
import { bindSprite } from '@/app/components/pet/sprite/drive'
import { PetArt } from '@/app/components/pet/sprite/PetArt'
import { useGesture } from '@/app/components/pet/sprite/useGesture'

export const Performer = (props) => {
  const slot = useRef(null)
  const [command, setCommand] = useState({})
  const { action = props.action, west, tick } = command
  const { art, state, size, travel, sulking, reacting, meal, gift, wear } = props
  const actor = useMemo(() => actorFor({
    state, size, travel, sulking, reacting, meal, gift, wear, action
  }, art), [art, state, size, travel, sulking, reacting, meal, gift, wear, action])

  const walking = action === 'walk' || action === 'run' || action === 'door'
  const driven = size < 64 || walking || action === 'turn' || action === 'land' || props.svg
  const drawing = useGesture(slot, actor, driven)

  useLayoutEffect(() => {
    if (slot.current) return bindSprite(slot.current, setCommand)
  }, [])

  if (props.svg) return <PetArt {...props} actor={actor} />

  // A parade can command the server's span (data-command) before this component hydrates.
  return (
    <span
      ref={slot}
      suppressHydrationWarning
      data-performer={actor.kind}
      data-stage={actor.pose.stage}
      data-young={['baby', 'kid'].includes(actor.pose.stage)}
      style={{ display: 'inline-block', verticalAlign: 'middle', lineHeight: 0 }}
    >
      <PetArt
        {...props}
        actor={drawing}
        tick={walking ? tick : 0}
        west={west}
        withStyles
      />
    </span>
  )
}
