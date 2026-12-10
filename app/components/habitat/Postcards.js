import { StampIcon } from '@/app/components/pet/Icons'

// The postcards from friends (game.friends, game/social.js friendsViewOf): the stamp, grey until
// the first, and the rules' line with the next reward ("2 postcards. 1 more for the friendship
// scarf."). How to get one is said once, so there is a reason to send a pet to visit.

const HOW = 'Send a pet to visit from its sheet. A friend who sends one back gives you a postcard.'

/**
 * @param {{ friends: Object|null, className?: string }} props friends: game.friends
 */
export const Postcards = ({ friends, className = '' }) => {
  if (!friends?.line) return null

  return (
    <section
      aria-label='Postcards from friends'
      className={`toy-card flex items-center gap-3 px-4 py-3 ${ className }`}
    >
      <StampIcon month='postcard' cleared={friends.stamp} size={36} title={null} />
      <span className='flex min-w-0 flex-col gap-0.5'>
        <span className='text-sm font-extrabold'>{friends.line}</span>
        {friends.next && (
          <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>{HOW}</span>
        )}
      </span>
    </section>
  )
}
