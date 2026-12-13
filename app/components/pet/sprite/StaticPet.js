import { PetArt } from '@/app/components/pet/sprite/PetArt'
import { actorOf } from '@/app/components/pet/sprite/scene'

export const StaticPet = (props) => <PetArt {...props} actor={actorOf(props)} withStyles={false} />
