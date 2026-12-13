'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useBackClose } from '@/app/components/shell/useBackClose'
import { useFocusTrap } from '@/app/components/shell/useFocusTrap'
import { useOpenSound } from '@/app/components/shell/useSoundWhen'
import { play } from '@/app/lib/sound'

const SCRIM_CLASS = 'fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6'

const PANEL_CLASS = [
  'game-sheet relative flex max-h-[92dvh] w-full flex-col overflow-hidden outline-none',
  'rounded-t-[28px] border-[2.5px] sm:rounded-[28px]'
].join(' ')

// How wide the panel gets. A split sheet shows two columns from lg up, each scrolling on its own,
// in a panel of a fixed height so the columns have something to fill.
const WIDTHS = {
  narrow: 'sm:max-w-xl',
  wide: 'sm:max-w-3xl',
  split: 'sm:max-w-xl lg:h-[min(88dvh,920px)] lg:max-w-[960px]'
}

const BODY_CLASSES = {
  plain: 'overflow-y-auto overscroll-contain',
  split: [
    'min-h-0 flex-1 scroll-pt-16 overflow-y-auto overscroll-contain',
    'lg:flex lg:flex-col lg:overflow-hidden'
  ].join(' ')
}

// Below lg a split sheet scrolls as one. Once it has scrolled, a strip with the name comes in
// behind the floating close button, so the button never sits on top of content. No fade: while
// a strip fades in, the button sits on the content under it.
const STRIP_CLASS = [
  'absolute inset-x-0 top-0 z-20 flex h-16 items-center border-b-2 px-5 pr-16',
  'lg:hidden'
].join(' ')

const SCROLLED_AT = 8

// How long the closing animation runs before the sheet goes away, see .animate-sheet-out.
const CLOSE_MS = 160

const CloseIcon = () => (
  <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'>
    <path
      fill='currentColor'
      d='M2 2h3v2h2v2h4V4h2V2h3v4h-2v2h-2v2h2v2h2v4h-3v-2h-2v-2H7v2H5v2H2v-4h2v-2h2V8H4V6H2z'
    />
  </svg>
)

const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A mouse or touch click has a click count; Enter or Space on a button has none.
const isPointerClick = (event) => event.detail > 0

const canScroll = (element, deltaY) => {
  const { overflowY } = window.getComputedStyle(element)
  const scrolls = /auto|scroll/.test(overflowY) && element.scrollHeight > element.clientHeight + 1
  if (!scrolls) return false

  return deltaY > 0
    ? element.scrollTop + element.clientHeight < element.scrollHeight - 1
    : element.scrollTop > 0
}

// Whether something between the pointer and the panel scrolls by itself for this wheel turn.
const scrollsItself = (target, panel, deltaY) => {
  const chain = []

  for (let node = target; node && panel.contains(node); node = node.parentElement) {
    chain.push(node)
  }

  return chain.some((node) => canScroll(node, deltaY))
}

const isScrollable = (element) => canScroll(element, 1) || canScroll(element, -1)

// The sheet's main content: the column marked data-sheet-main when it scrolls, else the body.
const mainScrollerOf = (panel) => {
  const candidates = [
    ...panel.querySelectorAll('[data-sheet-main]'),
    ...panel.querySelectorAll('[data-sheet-body]')
  ]

  return candidates.find(isScrollable) ?? null
}

const LINE_PIXELS = 16

const wheelPixelsOf = (event) => (event.deltaMode === 1 ? event.deltaY * LINE_PIXELS : event.deltaY)

const SheetHold = createContext(null)

const HELD_NOTE = 'Your wallet or the network is still working on this. Stay here until it ' +
  'says how it went, or the result will be hidden.'

/**
 * A flow inside a sheet calls this while the wallet is open or a transaction is being
 * confirmed. Until it lets go, closing the sheet shows a note instead.
 * @param {boolean} held
 */
export const useHoldSheet = (held) => {
  const setHeld = useContext(SheetHold)

  useEffect(() => {
    if (!setHeld || !held) return

    setHeld(true)

    return () => setHeld(false)
  }, [setHeld, held])
}

/**
 * A panel over the page: a bottom sheet on phones, a centred card on wide screens. A plain sheet
 * keeps its close button in its own strip; a split sheet floats it over the top corner and, from
 * lg up, lays its content out in two columns (see PetDetails).
 * Closes on Escape, the back button, the close button and a tap outside. Focus stays inside
 * while it is open and goes back to where it was when it closes. The wheel anywhere over the
 * sheet or the dimmed page around it scrolls the sheet's content, never the page.
 */
export const Sheet = (props) => {
  const { label, onClose, children, wide = false, split = false, tools = null } = props
  const panel = useRef(null)
  const closedBy = useRef('keyboard')
  const [held, setHeld] = useState(false)
  const [nudged, setNudged] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  const tryClose = (by = 'keyboard') => {
    if (held) return setNudged(true)
    if (leaving) return

    closedBy.current = by
    play('close')
    if (prefersLessMotion()) return onClose()

    setLeaving(true)
    setTimeout(onClose, CLOSE_MS)
  }

  const closeRef = useRef(tryClose)

  useEffect(() => {
    closeRef.current = tryClose
  })

  useOpenSound()
  useBackClose(() => closeRef.current())
  useFocusTrap(panel, { quiet: () => closedBy.current === 'pointer' })

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current()
    }

    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)

    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const onScrimClick = (event) => {
    if (event.target === event.currentTarget) tryClose('pointer')
  }

  const onCloseClick = (event) => tryClose(isPointerClick(event) ? 'pointer' : 'keyboard')

  const onWheel = (event) => {
    const box = panel.current
    const deltaY = wheelPixelsOf(event)
    if (!box || scrollsItself(event.target, box, deltaY)) return

    mainScrollerOf(box)?.scrollBy({ top: deltaY })
  }

  const onBodyScroll = (event) => setScrolled(event.currentTarget.scrollTop > SCROLLED_AT)

  const closeButton = (
    <button
      type='button'
      onClick={onCloseClick}
      aria-label='Close'
      className='toy-button !min-h-11 !w-11 !p-0'
    >
      <CloseIcon />
    </button>
  )

  const width = split ? WIDTHS.split : WIDTHS[wide ? 'wide' : 'narrow']

  return (
    <div
      className={`${ SCRIM_CLASS } ${ leaving ? 'animate-fade-out' : 'animate-fade' }`}
      style={{ background: 'var(--scrim)' }}
      onClick={onScrimClick}
      onWheel={onWheel}
    >
      <div
        ref={panel}
        role='dialog'
        aria-modal='true'
        aria-label={label}
        tabIndex={-1}
        className={`${ PANEL_CLASS } ${ width } ${ leaving ? 'animate-sheet-out' : 'animate-sheet' }`}
        style={{ background: 'var(--bg)', borderColor: 'var(--edge)' }}
      >
        {split && scrolled && (
          <div
            aria-hidden='true'
            className={STRIP_CLASS}
            style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
          >
            <p className='font-display truncate text-lg font-bold'>{label}</p>
          </div>
        )}
        {split
          ? <div className='absolute right-3 top-3 z-30'>{closeButton}</div>
          : (
            <div
              className='sheet-rail flex shrink-0 items-center gap-3 px-3 py-2'
              style={{ borderColor: 'var(--line)' }}
            >
              {tools}
              <span className='rail-pattern flex-1' aria-hidden='true' />
              {closeButton}
            </div>
          )}
        <div
          data-sheet-body
          className={`${ BODY_CLASSES[split ? 'split' : 'plain'] } pb-[env(safe-area-inset-bottom)]`}
          onScroll={split ? onBodyScroll : undefined}
        >
          {held && nudged && (
            <p
              role='alert'
              className='mx-5 mt-4 rounded-2xl border-2 px-3 py-2 text-sm font-bold'
              style={{ borderColor: 'var(--watch)', background: 'var(--watch-soft)' }}
            >
              {HELD_NOTE}
            </p>
          )}
          <SheetHold.Provider value={setHeld}>{children}</SheetHold.Provider>
        </div>
      </div>
    </div>
  )
}
