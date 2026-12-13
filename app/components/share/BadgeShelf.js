'use client'

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BadgeArt } from '@/app/components/share/BadgeArt'
import { ShareSheet } from '@/app/components/share/ShareSheet'
import { useOwnKeys } from '@/app/components/sheet/WalkOverlay'

const BadgeDialog = ({ badge, onClose }) => {
  const box = useRef(null)
  const name = `Share the ${ badge.name } achievement`
  useOwnKeys(box, onClose)

  return createPortal(
    <div
      className='fixed inset-0 z-[80] grid place-items-center p-3'
      style={{ background: 'var(--scrim)' }}
      onClick={onClose}
    >
      <div
        ref={box}
        role='dialog'
        aria-modal='true'
        aria-label={name}
        tabIndex={-1}
        className='toy-card flex max-h-full w-full max-w-xl flex-col gap-3 overflow-y-auto p-4'
        onClick={(event) => event.stopPropagation()}
      >
        <div className='flex items-start gap-3'>
          <BadgeArt badge={badge.key} size={48} />
          <div className='flex min-w-0 flex-1 flex-col'>
            <h2 className='font-display text-xl'>{badge.name}</h2>
            <p className='text-sm font-bold'>{badge.did}</p>
          </div>
          <button type='button' className='toy-button' onClick={onClose}>Close</button>
        </div>
        <ShareSheet card={badge.card} />
      </div>
    </div>,
    document.body
  )
}

const Prize = ({ badge, fresh }) => (
  <>
    <span className='prize-niche'>
      <BadgeArt badge={badge.key} earned={badge.earned} size={48} />
      {fresh && <span className='prize-new'>New</span>}
    </span>
    <strong>{badge.name}</strong>
    {badge.earned
      ? <span className='prize-share'>Share</span>
      : <span className='prize-progress'>{badge.progress}</span>}
  </>
)

/**
 * @param {{ badges: Object[], fresh?: string[] }} props All achievements and newly earned keys.
 */
export const BadgeShelf = ({ badges, fresh = [] }) => {
  const [open, setOpen] = useState(null)
  const earned = badges.filter((badge) => badge.earned)
  const locked = badges.filter((badge) => !badge.earned)

  return (
    <section className='trophy-wall'>
      <div className='prize-count'>
        <strong>{earned.length} of {badges.length} earned</strong>
        <span aria-hidden='true' className='prize-meter'>
          {badges.map(({ key }, i) => <i key={key} data-lit={i < earned.length || undefined} />)}
        </span>
      </div>
      <ul className='prizes'>
        {earned.map((badge) => (
          <li key={badge.key}>
            <button type='button' className='prize' onClick={() => setOpen(badge)}>
              <Prize badge={badge} fresh={fresh.includes(badge.key)} />
            </button>
          </li>
        ))}
        {locked.map((badge) => (
          <li key={badge.key} className='prize' title={badge.how}>
            <Prize badge={badge} />
          </li>
        ))}
      </ul>
      {open && <BadgeDialog badge={open} onClose={() => setOpen(null)} />}
    </section>
  )
}
