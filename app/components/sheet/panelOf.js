'use client'

import { useEffect, useState } from 'react'
import { Sheet } from '@/app/components/sheet/Sheet'

const reload = () => window.location.reload()

const Notice = ({ failed, retry, onClose }) => (
  <div className='flex flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center'>
    {onClose && (
      <button
        type='button'
        className='toy-button absolute right-3 top-3'
        aria-label='Close'
        onClick={onClose}
      >
        ×
      </button>
    )}
    {failed
      ? (
        <>
          <p role='alert' className='font-display text-xl'>
            Could not load this panel. Check your connection and try again.
          </p>
          <button type='button' className='toy-button toy-button-primary' onClick={retry}>
            Try again
          </button>
          <button type='button' className='toy-link' onClick={reload}>Reload page</button>
        </>
      )
      : <p role='status'>Loading…</p>}
  </div>
)

// A rejected lazy import stays rejected. Keep only successful loads and keep the wallet's
// Suspense fallback out of panel opens, including the first one on a slow connection.
export const panelOf = (load, { inside = false, close = false } = {}) => {
  let loaded = null

  const Panel = (props) => {
    const [View, setView] = useState(() => loaded)
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
      if (View) return

      let active = true
      const open = async () => {
        try {
          loaded = await load()
          if (active) setView(() => loaded)
        } catch {
          if (active) setFailed(true)
        }
      }

      open()

      return () => { active = false }
    }, [View, attempt])

    if (View) return <View {...props} />

    const retry = () => {
      setFailed(false)
      setAttempt((number) => number + 1)
    }

    const onClose = props.onClose ?? props.onDone
    const notice = <Notice failed={failed} retry={retry} onClose={close && onClose} />
    if (inside) return notice

    return <Sheet label='Longtails' onClose={() => onClose()}>{notice}</Sheet>
  }

  return Panel
}
