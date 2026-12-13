'use client'

import { useSyncExternalStore } from 'react'
import { hasUnsaved, retrySave, subscribe } from '@/app/lib/care/store'

export const SaveNotice = ({ scope }) => {
  const pending = useSyncExternalStore(subscribe, () => hasUnsaved(scope), () => false)
  if (!pending) return null

  return (
    <div role='status' className='toy-card flex flex-wrap items-center gap-2 p-2 text-sm'>
      <p>Changes may be lost when you leave. Allow browser storage or free up space.</p>
      <button type='button' className='toy-button' onClick={() => retrySave(scope)}>
        Try saving again
      </button>
    </div>
  )
}
