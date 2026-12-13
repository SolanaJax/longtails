'use client'

import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { BadgeArt } from '@/app/components/share/BadgeArt'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { useOpenSound } from '@/app/components/shell/useSoundWhen'
import { useFlameWaiting } from '@/app/components/school/FlameMoment'
import { plural } from '@/app/lib/format'

// The badges just earned (game.newBadges, game/social.js), in one note at a calm point: only
// once the day's goals are done ("All done for today"), never between two steps of a flow, and
// never over a sheet, the school, a walk, the welcome or a flame moment. One badge gets its own
// note with Share. Several open together on the Achievements page.
// Either way the note is shown once: "Nice" or "See them" marks them seen (game.seeBadges).

const ART_MAX = 6

const BOX_CLASS = [
  'toy-card flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center',
  'max-h-full overflow-y-auto focus:outline-none'
].join(' ')

const Frame = ({ label, onSeen, children }) => {
  const box = useRef(null)

  useOwnKeys(box, onSeen)
  useOpenSound('lucky')

  return createPortal(
    <div
      className='animate-fade fixed inset-0 z-[80] grid place-items-center p-6'
      style={{ background: 'var(--scrim)' }}
    >
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={label}
        tabIndex={-1}
        className={BOX_CLASS}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

const NiceButton = ({ onSeen }) => (
  <button
    type='button'
    className='toy-button toy-button-primary !min-h-12 w-full'
    onClick={onSeen}
  >
    Nice
  </button>
)

const OneBadge = ({ badge, onSeen }) => (
  <Frame label={`New achievement: ${ badge.name }`} onSeen={onSeen}>
    <span className='animate-arrive'>
      <BadgeArt badge={badge.key} size={88} />
    </span>
    <p className='font-display text-2xl font-bold'>New achievement: {badge.name}</p>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{badge.did}</p>
    <NiceButton onSeen={onSeen} />
    <ShareButton card={badge.card} />
  </Frame>
)

const ManyBadges = ({ badges, onSeen, onShelf }) => {
  const title = `You earned ${ plural(badges.length, 'new achievement') }`
  const shown = badges.slice(0, ART_MAX)
  const names = badges.map((badge) => badge.name).join(', ')

  const toShelf = () => {
    onSeen()
    onShelf(badges.map((badge) => badge.key))
  }

  return (
    <Frame label={title} onSeen={onSeen}>
      <ul className='animate-arrive flex flex-wrap justify-center gap-2' aria-hidden='true'>
        {shown.map((badge) => (
          <li key={badge.key}>
            <BadgeArt badge={badge.key} size={48} />
          </li>
        ))}
      </ul>
      <p className='font-display text-2xl font-bold'>{title}</p>
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{names}.</p>
      <NiceButton onSeen={onSeen} />
      <button type='button' className='toy-button !min-h-11 w-full' onClick={toShelf}>
        See them
      </button>
    </Frame>
  )
}

/**
 * Mount once in the habitat.
 * @param {{ game: Object, quiet: boolean, calm: boolean, onShelf: (keys: string[]) => void }}
 *   props quiet: no other card is on screen. calm: the day's goals are done. onShelf opens the
 *   Achievements page with these marked
 */
export const BadgeNote = ({ game, quiet, calm, onShelf }) => {
  const flameWaits = useFlameWaiting()
  const badges = Array.isArray(game.newBadges) ? game.newBadges : []
  const canSee = typeof game.seeBadges === 'function'
  if (!quiet || !calm || flameWaits || badges.length === 0 || !canSee) return null

  if (badges.length === 1) return <OneBadge badge={badges[0]} onSeen={game.seeBadges} />

  return <ManyBadges badges={badges} onSeen={game.seeBadges} onShelf={onShelf} />
}
