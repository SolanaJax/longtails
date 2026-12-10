import { rememberIn } from '@/app/lib/coingecko/cache'

// What the server last learned about each token, so a refresh only asks for what changes fast.
// Market snapshots come from the batched calls and are enough to value a holding and to spot a
// ghost. Detail snapshots also hold the per-token calls (GT Score, holders, trades, news).
// Both are capped, oldest first, so a server that runs for days does not grow without end.

const MAX_MARKET = 5_000
const MAX_DETAIL = 600

export const DETAIL_LEVEL = {
  full: 'full',
  partial: 'partial'
}

const isNewer = (snapshot, current) => (snapshot.fetchedAt ?? 0) >= (current?.fetchedAt ?? 0)

// Only a snapshot that heard from at least one endpoint is worth keeping.
const hasAnswers = (snapshot) => (snapshot?.answered ?? []).length > 0

const createStore = (maxEntries) => {
  const entries = new Map()

  const put = (address, entry) => rememberIn(entries, address, entry, maxEntries)

  return {
    get: (address) => entries.get(address) ?? null,
    put,
    clear: () => entries.clear(),
    size: () => entries.size
  }
}

const markets = createStore(MAX_MARKET)
const details = createStore(MAX_DETAIL)

export const marketOf = (address) => markets.get(address)?.snapshot ?? null

// When the market snapshot was stored, which can be later than its fetchedAt.
export const marketAgeOf = (address, now) => {
  const entry = markets.get(address)

  return entry
    ? now - entry.storedAt
    : Infinity
}

// A late answer never replaces a newer one: two loads of one wallet can overlap.
export const rememberMarket = (snapshot, now = Date.now()) => {
  if (!hasAnswers(snapshot)) return false
  if (!isNewer(snapshot, marketOf(snapshot.address))) return false

  markets.put(snapshot.address, { snapshot, storedAt: now })

  return true
}

export const detailOf = (address) => details.get(address)

// `retry` ({ misses, at }) is set while a missing health check is tried again: not before `at`.
export const rememberDetail = (snapshot, level, now = Date.now(), retry = null) => {
  if (!hasAnswers(snapshot)) return false
  if (!isNewer(snapshot, detailOf(snapshot.address)?.snapshot)) return false

  details.put(snapshot.address, { snapshot, level, at: now, retry })

  return true
}

// For tests.
export const resetMemory = () => {
  markets.clear()
  details.clear()
}

export const memorySizes = () => ({ markets: markets.size(), details: details.size() })
