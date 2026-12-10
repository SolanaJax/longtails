'use client'

import { useEffect, useRef } from 'react'

const PANEL_CLASS = 'toy-card animate-fade absolute right-0 top-full z-40 mt-2 w-72 p-4'

// A small panel under a button. Closes on Escape and on a click outside. The button sits in
// the same parent, so a click on it is not "outside" and can toggle the panel itself.
export const Popover = ({ open, onClose, children, className = '' }) => {
  const panel = useRef(null)

  useEffect(() => {
    if (!open) return

    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }

    const onPointer = (event) => {
      const wrapper = panel.current?.parentElement
      if (!wrapper?.contains(event.target)) onClose()
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)

    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={panel}
      className={`${ PANEL_CLASS } ${ className }`}
    >
      {children}
    </div>
  )
}
