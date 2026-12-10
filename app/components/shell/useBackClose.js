'use client'

import { useEffect, useRef } from 'react'

// The phone's back button closes the top sheet or overlay instead of leaving the site. Each open
// overlay keeps one history entry. Back takes the entry away, so the top overlay puts it back
// and gets the back press, like Escape: it may close, step back a screen or ask "Leave?". When
// an overlay goes away (its X, Escape, a tap outside, or back) it takes its entry with it, so
// the next back goes to the overlay under it, or leaves the page when none is open.

const open = []

let lastId = 0
let ownBacks = 0
let listening = false

const entryIdNow = () => window.history.state?.backClose ?? null

const isOpen = (id) => open.some((entry) => entry.id === id)

const goBack = () => {
  ownBacks += 1
  window.history.back()
}

// An overlay that closed while a newer one was on top could not take its entry away then. Once
// the history comes back down to it, it goes too.
const skipLeftover = () => {
  const id = entryIdNow()
  if (id && !isOpen(id)) goBack()
}

const onPopState = () => {
  if (ownBacks > 0) {
    ownBacks -= 1
    skipLeftover()
    return
  }

  const top = open.at(-1)
  if (!top) return

  window.history.pushState({ backClose: top.id }, '')
  top.onBack.current()
}

const listen = () => {
  if (listening) return

  listening = true
  window.addEventListener('popstate', onPopState)
}

const removeEntry = (entry) => {
  const at = open.indexOf(entry)
  if (at >= 0) open.splice(at, 1)
  if (entryIdNow() === entry.id) goBack()
}

const addEntry = (onBack) => {
  lastId += 1
  const entry = { id: lastId, onBack, leaving: null }
  open.push(entry)
  window.history.pushState({ backClose: entry.id }, '')

  return entry
}

/**
 * Changes the address of the entry the page is on, and keeps its overlay mark.
 * @param {URL} url
 */
export const replaceUrl = (url) => {
  const id = entryIdNow()
  window.history.replaceState(id ? { backClose: id } : null, '', url)
}

/**
 * Call in every sheet and overlay while it is open. `onBack` runs on the back button when this
 * is the top one; it does what Escape does there.
 * @param {() => void} onBack
 */
export const useBackClose = (onBack) => {
  const onBackRef = useRef(onBack)
  const entryRef = useRef(null)

  useEffect(() => {
    onBackRef.current = onBack
  })

  useEffect(() => {
    listen()

    // React's strict mode mounts twice in development: the second mount keeps the first entry.
    const kept = entryRef.current
    if (kept?.leaving) {
      window.clearTimeout(kept.leaving)
      kept.leaving = null
    } else {
      entryRef.current = addEntry(onBackRef)
    }

    const entry = entryRef.current

    return () => {
      entry.leaving = window.setTimeout(() => removeEntry(entry), 0)
    }
  }, [])
}
