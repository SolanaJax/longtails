'use client'

import { useSyncExternalStore } from 'react'
import { SpeakerIcon } from '@/app/components/sheet/DockIcons'
import { isMuted, play, setMuted } from '@/app/lib/sound'

const listeners = new Set()

const subscribe = (listener) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const soundOnServer = () => false

const BUTTON_CLASS = 'pixel-box pixel-key grid h-10 w-10 shrink-0 place-items-center'

const BUTTON_STYLE = {
  '--px': '2px',
  '--pb-bg': 'var(--paper)',
  '--pb-edge': 'var(--pixel-edge)',
  color: 'var(--ink)'
}

// Sound on or off, saved in the browser. Turning it on plays a small note, so you hear it works.
export const SoundToggle = () => {
  const muted = useSyncExternalStore(subscribe, isMuted, soundOnServer)

  const toggle = () => {
    setMuted(!muted)
    listeners.forEach((listener) => listener())
    if (muted) play('pickup')
  }

  return (
    <button
      type='button'
      onClick={toggle}
      aria-pressed={!muted}
      aria-label={muted ? 'Sound is off. Turn it on' : 'Sound is on. Turn it off'}
      title={muted ? 'Sound off' : 'Sound on'}
      className={BUTTON_CLASS}
      style={BUTTON_STYLE}
    >
      <SpeakerIcon muted={muted} />
    </button>
  )
}
