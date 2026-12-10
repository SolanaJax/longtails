import 'server-only'
import { io } from 'next/cache'
import { quickTokenCard } from '@/app/lib/habitat'

// Link preview crawlers wait for the page head and the image, so those wait longer than the
// first paint does. Keep this under the host's function time limit.
export const PREVIEW_WAIT_MS = 15_000
const DEFAULT_WAIT_MS = 8_000

// A crawler asks for the page, then its image a moment later. One answer serves both, so the
// title, description and image show the same numbers and Coingecko is asked once.
const RECENT_MS = 60_000
const RECENT_MAX = 200
const recent = new Map()

const nullAfter = (ms) => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), ms)
  timer.unref?.()
})

const isFresh = (entry, now) => Boolean(entry) && now - entry.at < RECENT_MS

const forgetOldest = () => {
  if (recent.size <= RECENT_MAX) return

  recent.delete(recent.keys().next().value)
}

const askFor = (address, now) => {
  const promise = quickTokenCard(address).catch(() => null)

  // A failed answer is not kept, so the next visitor asks again.
  promise.then((card) => {
    if (!card && recent.get(address)?.promise === promise) recent.delete(address)
  })

  recent.set(address, { promise, at: now })
  forgetOldest()

  return promise
}

const quickCardOf = (address) => {
  const now = Date.now()
  const entry = recent.get(address)

  return isFresh(entry, now) ? entry.promise : askFor(address, now)
}

// The quick pet for titles, link previews and the first paint. Gives up after `waitMs`, so a
// busy API never holds the page up for long. The call keeps going, and a later ask for the
// same token in the next minute gets its answer.
export const cardWithin = async (address, waitMs = DEFAULT_WAIT_MS) => {
  await io()

  return Promise.race([quickCardOf(address), nullAfter(waitMs)])
}
