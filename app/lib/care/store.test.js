import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keyOf } from '@/app/lib/care/book'
import {
  hasGame, hasUnsaved, readBook, readGame, retrySave, subscribe, writeGame
} from '@/app/lib/care/store'
import { newGameBook } from '@/app/lib/game/book'

const RECORD = {
  bond: 5,
  daysTogether: 1,
  lastCheckInDay: '2026-12-01',
  firstSeenAt: 1,
  answered: {}
}

// A window with just enough for the store: events and a localStorage.
const fakeWindow = () => {
  const items = new Map()
  const target = new EventTarget()

  target.localStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value)
  }

  return target
}

const storageEvent = (key) => {
  const event = new Event('storage')
  Object.defineProperty(event, 'key', { value: key })

  return event
}

describe('care store', () => {
  beforeEach(() => {
    globalThis.window = fakeWindow()
  })

  afterEach(() => {
    delete globalThis.window
  })

  it('tells listeners when another tab writes a care book', () => {
    const listener = vi.fn()
    const stop = subscribe(listener)

    window.localStorage.setItem(keyOf('wallet'), JSON.stringify({ MINT: RECORD }))
    window.dispatchEvent(storageEvent(keyOf('wallet')))

    expect(listener).toHaveBeenCalledTimes(1)
    expect(readBook('wallet')).toEqual({ MINT: RECORD })

    stop()
  })

  it('also tells them when the whole storage was cleared', () => {
    const listener = vi.fn()
    const stop = subscribe(listener)

    window.dispatchEvent(storageEvent(null))

    expect(listener).toHaveBeenCalledTimes(1)

    stop()
  })

  it('keeps a game book per scope, and knows when none was saved yet', () => {
    const listener = vi.fn()
    const stop = subscribe(listener)

    expect(hasGame('fresh')).toBe(false)
    expect(readGame('fresh')).toEqual(newGameBook())

    writeGame('fresh', { ...newGameBook(), treats: 3 })

    expect(hasGame('fresh')).toBe(true)
    expect(readGame('fresh').treats).toBe(3)
    expect(listener).toHaveBeenCalledTimes(1)

    stop()
  })

  it('ignores keys that are not care books', () => {
    const listener = vi.fn()
    const stop = subscribe(listener)

    window.dispatchEvent(storageEvent('something-else'))

    expect(listener).not.toHaveBeenCalled()

    stop()
  })

  it('never reads an older stored book over a newer one that could not be saved', () => {
    const older = { ...newGameBook(), treats: 3 }
    const newer = { ...newGameBook(), treats: 1 }

    writeGame('full', older)

    window.localStorage.setItem = () => {
      throw new Error('QuotaExceededError')
    }

    writeGame('full', newer)

    expect(readGame('full').treats).toBe(1)
  })

  it('warns when storage itself is blocked and can retry the latest progress', () => {
    const storage = window.localStorage
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => { throw new Error('Blocked') }
    })

    writeGame('blocked', { ...newGameBook(), treats: 9 })
    expect(hasUnsaved('blocked')).toBe(true)
    expect(hasUnsaved('other')).toBe(false)
    Object.defineProperty(window, 'localStorage', { value: storage })
    expect(readGame('blocked').treats).toBe(9)
    retrySave('blocked')
    expect(hasUnsaved('blocked')).toBe(false)
    expect(readGame('blocked').treats).toBe(9)
  })

  it('does not resurrect a cleared book from memory', () => {
    const stop = subscribe(() => {})
    writeGame('cleared', { ...newGameBook(), treats: 42 })
    window.localStorage = fakeWindow().localStorage
    window.dispatchEvent(storageEvent(null))
    expect(hasGame('cleared')).toBe(false)
    expect(readGame('cleared')).toEqual(newGameBook())
    stop()
  })
})
