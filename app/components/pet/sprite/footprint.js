import { poseOf } from '@/app/components/pet/lib/pose'
import bounds from '@/app/components/pet/sprite/bounds.json'
import { speciesOf } from '@/app/components/pet/sprite/compose'
import { actionOf } from '@/app/components/pet/sprite/steps'

// Union of painted cells over all phases, with room for any hat and the head effects.
export const footprintOf = (state, wear) => {
  const kind = speciesOf(state)
  const art = bounds[kind]
  const pose = poseOf({ state })
  const action = actionOf(pose, {})
  const [left, top, right] = art[action] ?? art.rest
  const extra = wear || state.kind?.items?.length ? 9 : 0

  return {
    kind,
    radius: Math.max(22 - left, right - 22, 14),
    height: 44 - Math.max(0, top - extra)
  }
}
