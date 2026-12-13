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

// The same key as the wallet button next to it, so the two stand at one height.
const BUTTON_CLASS = 'toy-button w-11 shrink-0 !px-0'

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
    >
      <SpeakerIcon muted={muted} />
    </button>
  )
}
