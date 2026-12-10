'use client'

import { useEffect, useState } from 'react'

// share/friends.js for the screens, loaded after the page as the share sheet is
// (shell/ShareButton.js), with this browser's player id. The id is made the first time and is
// not a wallet: it only lets a postcard find its way back. Null until loaded.

const storageNow = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * @returns {{ myId: string|null, visitCardOf: Function, thanksCardOf: Function }|null}
 */
export const useFriends = () => {
  const [friends, setFriends] = useState(null)

  useEffect(() => {
    let live = true

    import('@/app/lib/share/friends')
      .then((loaded) => {
        if (!live) return

        setFriends({
          myId: loaded.playerIdOf(storageNow()),
          visitCardOf: loaded.visitCardOf,
          thanksCardOf: loaded.thanksCardOf
        })
      })
      .catch(() => {})

    return () => {
      live = false
    }
  }, [])

  return friends
}
