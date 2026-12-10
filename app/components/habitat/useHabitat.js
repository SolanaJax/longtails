'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isWaiting } from '@/app/lib/care/book'
import { DEMO_WALLET, demoHabitat } from '@/app/lib/demo'
import { useSampleDay } from '@/app/lib/game'
import { keepPalettes } from '@/app/lib/habitat/keep'
import { plainMessage, readLines, serverError } from '@/app/lib/lines'

export const POLL_MS = 60_000

// While some pets still wait for detail, check again sooner, a few times. A first load's full
// line is in about 14 s after it starts, so the first catch-up comes soon after the stream ends.
const FIRST_CATCH_UP_MS = 5_000
const CATCH_UP_MS = 20_000
const CATCH_UP_TRIES = 6

const LOAD_FAILED = 'We could not load these pets. Please try again in a minute.'

const QUERIES = [
  { query: '?fresh=1', isMatch: ({ fresh }) => fresh },
  { query: '?poll=1', isMatch: ({ poll }) => poll },
  { query: '', isMatch: () => true }
]

const queryOf = (kind) => QUERIES.find((row) => row.isMatch(kind)).query

// Coins held back while they are checked (habitat.checking) count too: they are not drawn yet.
const stillLoading = (habitat) => {
  const heldBack = (habitat.totals?.checking ?? 0) > 0

  return habitat.phase !== 'full' || heldBack || habitat.pets.some(isWaiting)
}

const errorOf = async (response) => {
  try {
    return (await response.json()).error || LOAD_FAILED
  } catch {
    return LOAD_FAILED
  }
}

/**
 * The wallet's habitat, streamed in passes and refreshed every minute while the tab is
 * visible. The sample habitat never touches the network: it is built for the sample's own day,
 * and built again on "Next day". `startedAt` is when the first pets arrived, so the page can
 * say when check-ups take unusually long.
 */
export const useHabitat = (wallet, { demo = false } = {}) => {
  const sampleDay = useSampleDay(demo ? DEMO_WALLET : null)
  const sample = useMemo(() => (demo ? demoHabitat(sampleDay) : null), [demo, sampleDay])
  const [loaded, setHabitat] = useState(null)
  const habitat = demo ? sample : loaded
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(!demo)
  const [loadedAt, setLoadedAt] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const busy = useRef(false)
  const catchUps = useRef(0)
  const timer = useRef(null)
  const abort = useRef(null)
  const latest = useRef(null)

  // A poll asks only for the last line. A fresh load reads the wallet's tokens again, after a
  // sell or a lay to rest, and replaces any poll still running.
  const load = useCallback(async ({ poll = false, fresh = false } = {}) => {
    if (demo) return
    if (busy.current && !fresh) return

    abort.current?.abort()

    const controller = new AbortController()
    busy.current = true
    abort.current = controller

    const onLine = (line) => {
      if (line.error) throw serverError(line.error)

      latest.current = keepPalettes(latest.current, line)
      setHabitat(latest.current)
      setError(null)
      setStartedAt((first) => first ?? Date.now())
    }

    try {
      const query = queryOf({ poll, fresh })
      const response = await fetch(`/api/habitat/${ wallet }${ query }`, {
        signal: controller.signal
      })

      if (!response.ok) throw serverError(await errorOf(response))

      await readLines(response, onLine)
      setLoadedAt(Date.now())
    } catch (problem) {
      if (problem.name !== 'AbortError') setError(plainMessage(problem, LOAD_FAILED))
    } finally {
      if (abort.current === controller) {
        busy.current = false
        setLoading(false)
      }
    }
  }, [wallet, demo])

  const reload = useCallback(() => {
    if (busy.current) return Promise.resolve()

    // The first load starts with `loading` already true, so only later loads switch it on.
    setLoading(true)

    return load({ poll: Boolean(latest.current) })
  }, [load])

  const reloadFresh = useCallback(() => {
    setLoading(true)

    return load({ fresh: true })
  }, [load])

  useEffect(() => {
    if (demo) return

    const nextWait = () => {
      const catchingUp = latest.current &&
        stillLoading(latest.current) &&
        catchUps.current < CATCH_UP_TRIES

      if (!catchingUp) return POLL_MS

      catchUps.current += 1

      return catchUps.current === 1 ? FIRST_CATCH_UP_MS : CATCH_UP_MS
    }

    const schedule = () => {
      clearTimeout(timer.current)

      timer.current = setTimeout(async () => {
        if (document.visibilityState === 'visible') await reload()

        schedule()
      }, nextWait())
    }

    const onVisible = () => {
      const stale = Date.now() - (latest.current?.updatedAt ?? 0) > POLL_MS
      if (document.visibilityState === 'visible' && stale) reload()
    }

    const start = async () => {
      await load()
      schedule()
    }

    start()
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearTimeout(timer.current)
      abort.current?.abort()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [demo, load, reload])

  return {
    habitat,
    error,
    loading,
    loadedAt,
    startedAt,
    refresh: reload,
    refreshFresh: reloadFresh
  }
}
