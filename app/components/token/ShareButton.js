'use client'

import { useState } from 'react'
import { play } from '@/app/lib/sound'

const COPIED_MS = 2500

// Uses the phone's share menu where there is one, and copies the link everywhere else.
export const ShareButton = ({ path, title, text, className = 'toy-button' }) => {
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = new URL(path, window.location.origin).href

    if (navigator.share) {
      await navigator.share({ title, text, url }).catch(() => null)
      return
    }

    try {
      await navigator.clipboard.writeText(url)
      play('pickup')
      setCopied(true)
      setTimeout(() => setCopied(false), COPIED_MS)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  return (
    <button type='button' className={className} onClick={share}>
      {copied ? 'Link copied' : 'Share this pet'}
    </button>
  )
}
