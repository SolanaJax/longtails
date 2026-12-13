'use client'

import { ShareButton } from '@/app/components/shell/ShareButton'
import { gladSharePetIn } from '@/app/components/shell/sharePets'
import { useFriends } from '@/app/components/shell/useFriends'

// "Send your pet to visit": a visit link a friend opens to let the pet into their habitat
// (share/friends.js visitCardOf). The link holds this browser's player id, so a "thank you"
// postcard can find its way back.

/**
 * Only for a living, hatched pet: no egg, no ghost.
 * @param {{ game: Object, state: Object }} props
 */
export const SendVisit = ({ game, state, label = 'Send your pet to visit' }) => {
  const friends = useFriends()
  const pet = gladSharePetIn(game, state)
  const card = friends && pet ? friends.visitCardOf(pet, friends.myId) : null

  return <ShareButton card={card} label={label} className='self-start' />
}
