import { rememberIn } from '@/app/lib/coingecko/cache'
import { cacheFile, readJson, writeJson } from '@/app/lib/history/store'
import { liquidityFromOf } from '@/app/lib/pet/engine/signals'

const RETENTION_MS = 48 * 3_600_000

// Snapshots are cached for up to a minute, so one reading every few minutes is plenty
// for trends measured in hours.
const MIN_GAP_MS = 5 * 60_000

const FILE_NAME = 'history.json'

// Only pets on screen are recorded, so this is plenty. The ones updated longest ago go first.
const MAX_TOKENS = 600

const state = {
  file: null,
  points: null,
  loading: null
}

const load = async () => {
  const file = cacheFile(FILE_NAME)
  if (state.points && state.file === file) return state.points

  if (!state.loading || state.file !== file) {
    state.file = file
    state.loading = readJson(file, {}).then((saved) => {
      state.points = new Map(Object.entries(saved ?? {}))

      return state.points
    })
  }

  return state.loading
}

const keepRecent = (points, now) => points.filter((point) => now - point.t <= RETENTION_MS)

// Drops tokens nobody has looked at for 48 hours before writing the file.
const save = (now) => {
  for (const [address, points] of state.points) {
    const recent = keepRecent(points, now)

    if (recent.length === 0) state.points.delete(address)
    else state.points.set(address, recent)
  }

  return writeJson(state.file, Object.fromEntries(state.points))
}

const readingOf = (snapshot) => ({
  t: snapshot.fetchedAt ?? Date.now(),
  liquidityUsd: snapshot.liquidityUsd ?? null,
  liquidityFrom: liquidityFromOf(snapshot),
  holdersCount: snapshot.holders?.count ?? null,
  priceUsd: snapshot.priceUsd ?? null
})

const hasData = (point) => {
  return point.liquidityUsd !== null || point.holdersCount !== null || point.priceUsd !== null
}

// A first visit shows the token-level total first and the pools' liquidity seconds later, so
// the gap is kept per kind: one does not crowd out the other.
const isTooSoon = (points, point) => {
  const isSameKind = (earlier) => (earlier.liquidityFrom ?? 'token') === point.liquidityFrom
  const last = points.findLast(isSameKind)

  return Boolean(last && point.t - last.t < MIN_GAP_MS)
}

/**
 * Keeps one reading per token every few minutes for 48 hours, for the newest few hundred
 * tokens, in memory and in history.json in the cache folder (see store.js).
 * @param {import('@/app/lib/pet/contract').TokenSnapshot[]} snapshots
 */
export const recordSnapshots = async (snapshots) => {
  const points = await load()
  const now = Date.now()
  let changed = false

  for (const snapshot of snapshots ?? []) {
    if (!snapshot?.address) continue

    const reading = readingOf(snapshot)
    const kept = keepRecent(points.get(snapshot.address) ?? [], now)
    if (!hasData(reading) || isTooSoon(kept, reading)) continue

    rememberIn(points, snapshot.address, [...kept, reading], MAX_TOKENS)
    changed = true
  }

  if (!changed) return

  await save(now)
}

/**
 * Readings for one token from the last 48 hours, oldest first.
 * @param {string} address
 * @returns {Promise<import('@/app/lib/pet/contract').HistoryPoint[]>}
 */
export const historyOf = async (address) => {
  const points = await load()
  const recent = keepRecent(points.get(address) ?? [], Date.now())

  return recent.map((point) => ({ ...point }))
}

// For tests: forget what is in memory so the next call reads the file again.
export const resetHistory = () => {
  state.file = null
  state.points = null
  state.loading = null
}
