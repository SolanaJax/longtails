'use client'

import { useEffect, useState } from 'react'
import { BadgeArt } from '@/app/components/share/BadgeArt'
import { ShareSheet } from '@/app/components/share/ShareSheet'

// The badge shelf: every badge in a grid, earned ones in colour and the rest in grey with the
// next step. A badge just earned wears a small "New" tag. Tapping an earned badge opens its
// share sheet.

const TILE_CLASS = [
  'flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center',
  'active:translate-y-[2px]'
].join(' ')

const NewTag = () => (
  <span
    className='absolute right-1 -top-2 rounded-full border-2 px-1.5 text-[10px] font-extrabold'
    style={{ borderColor: 'var(--edge)', background: 'var(--accent)', color: 'var(--on-accent)' }}
  >
    New
  </span>
)

const EarnedTile = ({ badge, isNew, onOpen }) => (
  <li className='relative'>
    {isNew && <NewTag />}
    <button
      type='button'
      className={`${ TILE_CLASS } w-full`}
      style={{ borderColor: isNew ? 'var(--accent)' : 'var(--edge)', background: 'var(--paper)' }}
      aria-label={isNew ? `${ badge.name }, new` : undefined}
      onClick={() => onOpen(badge)}
    >
      <BadgeArt badge={badge.key} size={48} />
      <span className='text-xs font-extrabold leading-tight'>{badge.name}</span>
      <span className='text-[11px] font-bold' style={{ color: 'var(--accent)' }}>Share</span>
    </button>
  </li>
)

const LockedTile = ({ badge }) => (
  <li
    className={TILE_CLASS}
    style={{ borderColor: 'var(--line)', borderStyle: 'dashed', color: 'var(--ink-soft)' }}
    title={badge.how}
  >
    <span className='opacity-70'>
      <BadgeArt badge={badge.key} earned={false} size={48} />
    </span>
    <span className='text-xs font-extrabold leading-tight'>{badge.name}</span>
    <span className='text-[11px] font-bold leading-tight'>{badge.progress}</span>
  </li>
)

const BadgeDialog = ({ badge, onClose }) => {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className='fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center'
      style={{ background: 'color-mix(in srgb, var(--ink) 45%, transparent)' }}
      onClick={onClose}
    >
      <div
        role='dialog'
        aria-modal='true'
        aria-label={`Share the ${ badge.name } badge`}
        className='toy-card flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto p-4'
        onClick={(event) => event.stopPropagation()}
      >
        <div className='flex items-center gap-3'>
          <BadgeArt badge={badge.key} size={56} />
          <div className='flex min-w-0 flex-col'>
            <h2 className='font-display text-2xl font-bold leading-tight'>{badge.name}</h2>
            <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{badge.did}</p>
          </div>
        </div>
        <ShareSheet card={badge.card} />
        <button type='button' className='toy-button' onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

/**
 * @param {{ badges: Object[], fresh?: string[] }} props `badges` from badgesOf in
 *   lib/share/badges.js, `fresh` the keys of badges just earned, tagged "New"
 */
export const BadgeShelf = ({ badges, fresh = [] }) => {
  const [open, setOpen] = useState(null)
  const earned = badges.filter((badge) => badge.earned).length

  return (
    <section className='flex flex-col gap-2'>
      <div className='flex items-baseline justify-between gap-2'>
        <h2 className='font-display text-xl font-bold'>Badges</h2>
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          {earned} of {badges.length}
        </p>
      </div>
      <ul className='grid grid-cols-3 gap-2 sm:grid-cols-5'>
        {badges.map((badge) => (
          badge.earned
            ? (
              <EarnedTile
                key={badge.key}
                badge={badge}
                isNew={fresh.includes(badge.key)}
                onOpen={setOpen}
              />
            )
            : <LockedTile key={badge.key} badge={badge} />
        ))}
      </ul>
      {open && <BadgeDialog badge={open} onClose={() => setOpen(null)} />}
    </section>
  )
}
