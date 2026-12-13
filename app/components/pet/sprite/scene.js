import { actorFor, speciesOf } from '@/app/components/pet/sprite/compose'
import { SETS } from '@/app/components/pet/sprite/motion'

export { indexOf, pictureOf } from '@/app/components/pet/sprite/compose'

export const actorOf = (props) => actorFor(props, SETS[speciesOf(props.state)].art)
