import { StampIcon } from '@/app/components/pet/Icons'
import { SendVisit } from '@/app/components/sheet/SendVisit'

export const Postcards = ({ game, pet }) => {
  const { friends } = game
  if (!friends?.line) return null

  return (
    <section className='friend-post' aria-label='Postcards from friends'>
      <StampIcon month='postcard' cleared={friends.stamp} size={48} title={null} />
      <div>
        <h2 className='font-display'>Friends</h2>
        <p>{friends.line}</p>
        {pet
          ? <SendVisit game={game} state={pet} label='Send a pet to visit' />
          : <p>A hatched pet can visit a friend.</p>}
      </div>
    </section>
  )
}
