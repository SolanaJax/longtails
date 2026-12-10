'use client'

import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { cardOfCode } from '@/app/lib/share/payload'
import {
  keepPostcard,
  keptPlayerIdOf,
  lastHabitatOf,
  letVisitIn,
  postcardOf
} from '@/app/lib/share/friends'

// The one button under a visit card ("Let it in") and under a thanks card ("Collect the
// postcard"). Each keeps the link's code in this browser and goes to the habitat played last;
// the habitat shows the visitor and pays, within the rules' limits. A thanks card for someone
// else has no button: the page's wallet field is the way in.

const BIG_CLASS = 'toy-button toy-button-primary w-full !py-3 text-xl'

const noChange = () => () => {}

const storageNow = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const myIdNow = () => keptPlayerIdOf(storageNow())

const noId = () => null

const useMyId = () => useSyncExternalStore(noChange, myIdNow, noId)

const BLOCKED = 'This browser would not keep it. Try another browser.'

const Blocked = () => (
  <p role='status' className='text-center text-sm font-bold' style={{ color: 'var(--bad)' }}>
    {BLOCKED}
  </p>
)

const useGoHome = () => {
  const router = useRouter()
  const [blocked, setBlocked] = useState(false)

  const keepThenGo = (keep) => {
    const storage = storageNow()
    const kept = keep(storage)

    if (kept) router.push(lastHabitatOf(storage))
    else setBlocked(true)
  }

  return [blocked, keepThenGo]
}

const Note = ({ children }) => (
  <p className='toy-card p-4 text-center font-bold'>{children}</p>
)

/**
 * @param {{ code: string }} props A visit link's code
 */
export const VisitDoor = ({ code }) => {
  const myId = useMyId()
  const [blocked, keepThenGo] = useGoHome()
  const isMine = myId !== null && cardOfCode(code)?.from === myId

  if (isMine) {
    return <Note>This is your own pet&apos;s visit link. Send it to a friend.</Note>
  }

  return (
    <div className='flex flex-col gap-2'>
      <button
        type='button'
        className={BIG_CLASS}
        onClick={() => keepThenGo((storage) => letVisitIn(storage, code, myId))}
      >
        Let it in
      </button>
      {blocked && <Blocked />}
    </div>
  )
}

/**
 * @param {{ code: string }} props A thanks link's code
 */
export const PostcardDoor = ({ code }) => {
  const myId = useMyId()
  const [blocked, keepThenGo] = useGoHome()
  const friend = postcardOf(code, myId)
  const isFromMe = myId !== null && cardOfCode(code)?.from === myId

  if (isFromMe) {
    return <Note>This thanks note is from you. Send it to your friend.</Note>
  }

  if (!friend) return null

  return (
    <div className='flex flex-col gap-2'>
      <button
        type='button'
        className={BIG_CLASS}
        onClick={() => keepThenGo((storage) => keepPostcard(storage, code, myId))}
      >
        Collect the postcard
      </button>
      {blocked && <Blocked />}
    </div>
  )
}
