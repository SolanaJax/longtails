'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

// Keyboard focus stays inside the top sheet or dialog: Tab and Shift+Tab wrap around inside it,
// and focus that lands outside (a click on the page, the browser handing it back) is pulled
// back in. On close, focus goes back to whatever had it when the dialog opened.

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

// Hidden ones (display none, a closed panel, an inert part) would take no focus, and Tab
// would stop on them.
const isShown = (element) => element.getClientRects().length > 0 && !element.closest('[inert]')

const focusablesIn = (box) => [...box.querySelectorAll(FOCUSABLE)].filter(isShown)

// Keeps Tab and Shift+Tab inside the box, wrapping around at either end.
const trapTab = (event, box) => {
  const items = focusablesIn(box)
  if (items.length === 0) {
    event.preventDefault()
    return
  }

  const first = items[0]
  const last = items.at(-1)
  const focused = document.activeElement
  const outside = !box.contains(focused) || focused === box
  const wrapBack = event.shiftKey && (focused === first || outside)
  const wrapForward = !event.shiftKey && (focused === last || outside)

  if (wrapBack) {
    event.preventDefault()
    last.focus()
  }

  if (wrapForward) {
    event.preventDefault()
    first.focus()
  }
}

/**
 * Focus goes back to where it was, but after a mouse or touch close it should not light up as
 * keyboard focus. data-quiet-focus turns the light off until the next key press or blur.
 * @param {HTMLElement|null} element
 * @param {boolean} quiet
 */
export const returnFocus = (element, quiet) => {
  if (!element?.focus || !element.isConnected) return

  if (quiet) {
    element.setAttribute('data-quiet-focus', '')

    const clear = () => {
      element.removeAttribute('data-quiet-focus')
      element.removeEventListener('blur', clear)
      window.removeEventListener('keydown', clear, true)
    }

    element.addEventListener('blur', clear)
    window.addEventListener('keydown', clear, true)
  }

  element.focus({ preventScroll: true, focusVisible: !quiet })
}

// The open traps. The top one is the one rendered last: a parent renders before its children,
// so a walk opened together with its sheet is still on top of it.
const open = []
const triggers = new WeakMap()

// A lazy panel replaces its loading sheet. Its original trigger can be several traps back.
const openerOf = () => {
  if (typeof document === 'undefined') return null

  return document.activeElement
}

const listeners = new Set()

const subscribe = (listener) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const changed = () => listeners.forEach((listener) => listener())

// Portals such as the stray, visitor and award cards own their own open state.
export const useDialogOpen = () => useSyncExternalStore(
  subscribe,
  () => open.length > 0,
  () => false
)

let lastOrder = 0

const isTop = (trap) => open.every((other) => other.order <= trap.order)

/**
 * Call in every sheet and dialog while it is open, with a ref to its box (which needs
 * tabIndex -1). `quiet()` says, at close, whether it was closed by mouse or touch.
 * @param {{ current: HTMLElement|null }} box
 * @param {{ quiet?: () => boolean }} options
 */
export const useFocusTrap = (box, { quiet = () => false } = {}) => {
  const [order] = useState(() => {
    lastOrder += 1

    return lastOrder
  })

  // Where focus was before this opened, read before a button inside takes it (autoFocus).
  const [opener] = useState(openerOf)
  const quietRef = useRef(quiet)

  useEffect(() => {
    quietRef.current = quiet
  })

  useEffect(() => {
    const trap = { order }
    if (box.current) triggers.set(box.current, opener)
    open.push(trap)
    changed()

    const onKey = (event) => {
      if (event.key !== 'Tab' || !isTop(trap) || !box.current) return

      trapTab(event, box.current)
    }

    const keepFocus = (event) => {
      if (!isTop(trap) || !box.current || box.current.contains(event.target)) return

      box.current.focus({ preventScroll: true })
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', keepFocus)

    const outside = !box.current?.contains(document.activeElement)
    if (isTop(trap) && outside) box.current?.focus({ preventScroll: true })

    return () => {
      open.splice(open.indexOf(trap), 1)
      changed()
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', keepFocus)
      let target = opener
      while (target && !target.isConnected && triggers.has(target)) target = triggers.get(target)
      returnFocus(target, quietRef.current())
    }
  }, [box, order, opener])
}
