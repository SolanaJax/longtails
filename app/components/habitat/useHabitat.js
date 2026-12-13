'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { isWaiting } from '@/app/lib/care/book'
import { DEMO_WALLET, demoHabitat } from '@/app/lib/demo'
import { readGame, subscribe } from '@/app/lib/care/store'
import { clockOf, sampleDayOf } from '@/app/lib/game/sample'
import { useNow } from '@/app/lib/useNow'
import { pollWhileVisible } from '@/app/lib/visiblePoll'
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
  const realNow = useNow()
  const saved = () => demo ? readGame(DEMO_WALLET) : null
  const game = useSyncExternalStore(subscribe, saved, () => null)
  const sampleDay = sampleDayOf(game)
  const now = demo && realNow !== null ? clockOf(game, realNow) : realNow
  const sample = useMemo(() => (demo ? demoHabitat(sampleDay) : null), [demo, sampleDay])
  const [loaded, setHabitat] = useState(null)
  const habitat = demo ? sample : loaded
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(!demo)
  const [loadedAt, setLoadedAt] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const busy = useRef(false)
  const catchUps = useRef(0)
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
      if (controller.signal.aborted) return
      if (line.error) throw serverError(line.error)

      latest.current = keepPalettes(latest.current, line)
      setHabitat(latest.current)
      setError(null)
      setStartedAt((first) => first ?? Date.now())
      setLoadedAt(Date.now())
    }

    try {
      const query = queryOf({ poll, fresh })
      const response = await fetch(`/api/habitat/${ wallet }${ query }`, {
        signal: controller.signal
      })

      if (!response.ok) throw serverError(await errorOf(response))

      await readLines(response, onLine)
    } catch (problem) {
      if (!controller.signal.aborted) setError(plainMessage(problem, LOAD_FAILED))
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

    const stop = pollWhileVisible(() => latest.current ? reload() : load(), nextWait)

    return () => {
      stop()
      abort.current?.abort()

      // The stopped load only says it is done a moment later. React can start this effect again
      // before that (always in dev, and when a kept page is shown again), and that load must run.
      busy.current = false
    }
  }, [demo, load, reload])

  return {
    habitat,
    now,
    realNow,
    sampleDay,
    error,
    loading,
    loadedAt,
    startedAt,
    refresh: reload,
    refreshFresh: reloadFresh
  }
}
