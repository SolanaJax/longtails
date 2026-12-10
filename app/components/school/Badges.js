'use client'

import { useEffect, useRef, useState } from 'react'

// The badge shelf at the foot of the school path (share/BadgeShelf.js). It loads after the page,
// as the share sheet does (shell/ShareButton.js), so the card words never load ahead of the
// game's own modules they import.

const loadShelf = async () => {
  const shelf = await import('@/app/components/share/BadgeShelf')

  return shelf.BadgeShelf
}

const isFreshIn = (fresh) => (badge) => fresh.includes(badge.key)

/**
 * @param {{ badges?: Object[], fresh?: string[] }} props badges: game.badges (game/view.js,
 *   share/badges.js badgesOf). fresh: the keys just earned, from the badge note's "See them": the
 *   shelf scrolls into view with them named on top
 */
export const Badges = ({ badges, fresh = [] }) => {
  const [Shelf, setShelf] = useState(null)
  const box = useRef(null)

  useEffect(() => {
    let live = true

    loadShelf()
      .then((loaded) => {
        if (live) setShelf(() => loaded)
      })
      .catch(() => {})

    return () => {
      live = false
    }
  }, [])

  const freshCount = fresh.length
  const ready = Boolean(Shelf)

  useEffect(() => {
    if (ready && freshCount > 0) box.current?.scrollIntoView({ block: 'start' })
  }, [ready, freshCount])

  if (!Shelf || !Array.isArray(badges) || badges.length === 0) return null

  const newNames = badges.filter(isFreshIn(fresh)).map((badge) => badge.name)

  return (
    <div ref={box} className='flex scroll-mt-4 flex-col gap-2'>
      {newNames.length > 0 && (
        <p className='text-sm font-extrabold' style={{ color: 'var(--accent)' }}>
          New: {newNames.join(', ')}
        </p>
      )}
      <Shelf badges={badges} fresh={fresh} />
    </div>
  )
}
