'use client'

import { createContext, useContext, useState } from 'react'

// The pet sheet's lower parts (looks, health, price, check-up) wait behind one short row each,
// so the first view is the pet and what it needs today. A row opens on a tap. Something that
// points into a closed part (a health part's link to its check-up row) opens it first.

const FoldOpener = createContext(null)

/**
 * Opens a fold by its key from anywhere inside the sheet, then scrolls to `id` once it is in.
 * @returns {((key: string, id?: string) => void)|null} null outside a sheet with folds
 */
export const useFoldOpener = () => useContext(FoldOpener)

const SCROLL_AFTER_MS = 60

const scrollTo = (id) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const withKey = (keys, key) => new Set(keys).add(key)

const withoutKey = (keys, key) => {
  const next = new Set(keys)
  next.delete(key)

  return next
}

/**
 * Which folds are open, the ones in `startOpen` from the start.
 * @param {string[]} startOpen
 */
export const useFolds = (startOpen) => {
  const [open, setOpen] = useState(() => new Set(startOpen))

  const isOpen = (key) => open.has(key)

  const toggle = (key) => {
    setOpen((keys) => (keys.has(key) ? withoutKey(keys, key) : withKey(keys, key)))
  }

  const reveal = (key, id = null) => {
    setOpen((keys) => withKey(keys, key))
    if (id) window.setTimeout(() => scrollTo(id), SCROLL_AFTER_MS)
  }

  return { isOpen, toggle, reveal }
}

export const FoldsProvider = ({ reveal, children }) => (
  <FoldOpener.Provider value={reveal}>{children}</FoldOpener.Provider>
)

const ROW_CLASS = [
  'mx-5 flex min-h-11 w-[calc(100%-2.5rem)] items-center gap-3 rounded-2xl border-2 px-4 py-1.5',
  'text-left active:translate-y-[1px]'
].join(' ')

const ROW_STYLE = { borderColor: 'var(--line)', background: 'var(--paper)', color: 'var(--ink)' }

const Chevron = ({ open }) => (
  <svg
    aria-hidden='true'
    viewBox='0 0 12 12'
    className={`h-3 w-3 shrink-0 transition-transform ${ open ? 'rotate-180' : '' }`}
    fill='none'
    stroke='currentColor'
    strokeWidth='2.5'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M2 4.5 6 8.5 10 4.5' />
  </svg>
)

/**
 * One part of the sheet behind a short row: its title, one line of what is inside, and the part
 * itself once opened. The part inside leaves out its own title (the row is its heading).
 * @param {{ id?: string, title: string, summary?: string|null, open: boolean,
 *   onToggle: () => void, children: React.ReactNode }} props
 */
export const Fold = ({ id, title, summary = null, open, onToggle, children }) => (
  <div id={id} className='flex scroll-mt-4 flex-col gap-2'>
    <h3>
      <button
        type='button'
        className={ROW_CLASS}
        style={ROW_STYLE}
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className='font-display shrink-0 text-lg font-bold'>{title}</span>
        <span
          className='min-w-0 flex-1 truncate text-right text-sm font-bold'
          style={{ color: 'var(--ink-soft)' }}
        >
          {summary}
        </span>
        <Chevron open={open} />
      </button>
    </h3>
    {open && children}
  </div>
)

const STILL_CLASS = [
  'mx-5 flex w-[calc(100%-2.5rem)] flex-col gap-0.5 rounded-2xl border-2 border-dashed px-4',
  'py-1.5'
].join(' ')

/**
 * A row like a Fold's with nothing to open: its title and summary, and `line` saying why there
 * is nothing inside. Not a button, so it does not look tappable.
 * @param {{ title: string, summary?: string|null, line: string }} props
 */
export const StillRow = ({ title, summary = null, line }) => (
  <div className={STILL_CLASS} style={ROW_STYLE}>
    <h3 className='flex min-h-8 items-center gap-3'>
      <span className='font-display shrink-0 text-lg font-bold'>{title}</span>
      <span
        className='min-w-0 flex-1 truncate text-right text-sm font-bold'
        style={{ color: 'var(--ink-soft)' }}
      >
        {summary}
      </span>
    </h3>
    <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>{line}</p>
  </div>
)
