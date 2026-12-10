'use client'

import { useEffect } from 'react'

export const callingTitle = (count) => {
  const verb = count === 1 ? 'pet needs' : 'pets need'

  return `${ count } ${ verb } you · Longtails`
}

// The browser tab says when pets need you, and goes back to the page title when none do.
// Next.js can write the page title after this runs, so a change from outside is kept as the
// page title and ours goes back on top.
export const useTabTitle = (calling) => {
  useEffect(() => {
    if (calling === 0) return

    const ours = callingTitle(calling)
    let original = document.title

    const apply = () => {
      if (document.title === ours) return

      original = document.title
      document.title = ours
    }

    apply()

    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })

    return () => {
      observer.disconnect()
      if (document.title === ours) document.title = original
    }
  }, [calling])
}
