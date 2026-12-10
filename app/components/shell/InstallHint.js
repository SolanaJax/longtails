'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

const HIDDEN_KEY = 'longtails:install-hint'

const IOS_STEPS = 'Tap the Share button, then "Add to Home Screen".'
const MENU_STEPS = 'Open the browser menu, then tap "Add to Home screen".'

const noHintOnServer = () => null
const neverChanges = () => () => {}

const isHidden = () => {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === 'hidden'
  } catch {
    return false
  }
}

const isPhone = () => window.matchMedia('(pointer: coarse)').matches
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches
const isIos = () => /iPhone|iPad|iPod/.test(window.navigator.userAgent)

// Only phones that have not added the app yet, and only until the person says no thanks.
const hintOf = () => {
  if (!isPhone() || isInstalled() || isHidden()) return null

  return isIos() ? 'ios' : 'menu'
}

// Chrome on Android offers its own install prompt. Keep it so a button can show it.
const useInstallPrompt = () => {
  const [prompt, setPrompt] = useState(null)

  useEffect(() => {
    const keep = (event) => {
      event.preventDefault()
      setPrompt(event)
    }

    window.addEventListener('beforeinstallprompt', keep)

    return () => window.removeEventListener('beforeinstallprompt', keep)
  }, [])

  return prompt
}

const hide = () => {
  try {
    window.localStorage.setItem(HIDDEN_KEY, 'hidden')
  } catch {
    // Blocked storage: the hint just comes back next visit.
  }
}

export const InstallHint = () => {
  const hint = useSyncExternalStore(neverChanges, hintOf, noHintOnServer)
  const prompt = useInstallPrompt()
  const [closed, setClosed] = useState(false)

  if (!hint || closed) return null

  const close = () => {
    hide()
    setClosed(true)
  }

  const install = async () => {
    await prompt.prompt()
    close()
  }

  return (
    <aside
      className='flex items-center gap-3 rounded-2xl border-2 px-3 py-2'
      style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
      aria-label='Add to home screen'
    >
      <p className='flex-1 text-sm' style={{ color: 'var(--ink-soft)' }}>
        <span className='font-extrabold' style={{ color: 'var(--ink)' }}>
          Keep your pets on your home screen.
        </span>
        {' '}
        {!prompt && (hint === 'ios' ? IOS_STEPS : MENU_STEPS)}
      </p>
      {prompt && (
        <button type='button' className='toy-button toy-button-primary shrink-0' onClick={install}>
          Add
        </button>
      )}
      <button
        type='button'
        className='toy-button shrink-0 !px-3'
        onClick={close}
      >
        No thanks
      </button>
    </aside>
  )
}
