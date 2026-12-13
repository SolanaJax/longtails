'use client'

import { FarmBanner } from '@/app/components/world/FarmBanner'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from '@/app/components/sheet/Sheet'

// The "Share" button a win offers, next to its main button and never in its way. The share
// sheet opens only on a tap, over everything (moments sit up to z-80), and nothing leaves the
// browser until the player taps "Post on X" in it.
//
// The share sheet and the code check load after the page, so the card words (lib/share/kinds.js)
// never load ahead of the game's own modules they import. Ahead of them, a past import circle
// through game/words broke the page ("Cannot access 'WEEK_WORDS' before initialization").

const LAYER_CLASS = 'relative z-[90]'

const BUTTON_CLASSES = {
  normal: 'toy-button !min-h-10 !gap-1.5 !px-4 text-base',
  small: 'toy-button !min-h-11 !gap-1 !px-2.5 !py-0.5 text-sm'
}

const loadShare = async () => {
  const [sheet, payload] = await Promise.all([
    import('@/app/components/share/ShareSheet'),
    import('@/app/lib/share/payload')
  ])

  return { ShareSheet: sheet.ShareSheet, codeOf: payload.codeOf }
}

const useShareParts = () => {
  const [parts, setParts] = useState(null)

  useEffect(() => {
    let live = true

    loadShare()
      .then((loaded) => {
        if (live) setParts(loaded)
      })
      .catch(() => {})

    return () => {
      live = false
    }
  }, [])

  return parts
}

// An arrow up out of a tray, drawn on the 12-unit grid the dock icons use.
export const ShareIcon = () => (
  <svg
    aria-hidden='true'
    width='16'
    height='16'
    viewBox='0 0 12 12'
    fill='currentColor'
    shapeRendering='crispEdges'
  >
    <path d='M5 0h2v1h1v1h1v1h1v2H8V4H7v4H5V4H4v1H2V3h1V2h1V1h1zM0 7h2v3h8V7h2v5H0z' />
  </svg>
)

const ShareLayer = ({ ShareSheet, card, wallet, onClose }) => createPortal(
  <div className={LAYER_CLASS}>
    <Sheet label='Share' onClose={onClose}>
      <div className='farm-panel post-office flex flex-col gap-4 pb-4 text-left'>
        <FarmBanner place='post' title='Share' />
        <ShareSheet card={card} wallet={wallet} />
      </div>
    </Sheet>
  </div>,
  document.body
)

/**
 * The share sheet opened by something else than its own button (the Next button's share step).
 * Nothing until the sheet has loaded. A card that can't be shared calls `onClose` at once.
 * @param {{ card: Object|null, wallet?: string|null, onClose: () => void }} props
 */
export const ShareOpen = ({ card, wallet = null, onClose }) => {
  const parts = useShareParts()
  const cannot = Boolean(parts) && !(card && parts.codeOf(card))

  // A card the share code can't hold closes at once, so nothing waits on a sheet never shown.
  useEffect(() => {
    if (cannot) onClose()
  }, [cannot, onClose])

  if (cannot || !parts) return null

  return <ShareLayer ShareSheet={parts.ShareSheet} card={card} wallet={wallet} onClose={onClose} />
}

/**
 * @param {{ card: Object|null, wallet?: string|null, label?: string, small?: boolean,
 *   className?: string }} props No button when there is no card, or one the share code can't
 *   hold (a flame that is not a milestone). `wallet` only for the habitat card of a pasted
 *   wallet. `small` for a header, where it sits next to other words
 */
export const ShareButton = (props) => {
  const { card, wallet = null, label = 'Share', small = false, className = '' } = props
  const [open, setOpen] = useState(false)
  const parts = useShareParts()
  if (!card || !parts || !parts.codeOf(card)) return null

  return (
    <>
      <button
        type='button'
        className={`${ BUTTON_CLASSES[small ? 'small' : 'normal'] } ${ className }`}
        onClick={() => setOpen(true)}
      >
        <ShareIcon />
        {label}
      </button>
      {open && (
        <ShareLayer
          ShareSheet={parts.ShareSheet}
          card={card}
          wallet={wallet}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
