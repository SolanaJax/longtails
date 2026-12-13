// Hard caps, so a server that runs for days cannot grow without end. Expired entries go first,
// then the oldest. Each entry of the call cache holds a whole response.
const MAX_CALLS = 2_000
const MAX_TOKENS = 10_000

export const chunk = (items, size) => {
  const chunks = []

  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size))
  }

  return chunks
}

// Map insertion order is age order, so the first keys are the oldest.
export const keepAtMost = (map, max) => {
  for (const key of map.keys()) {
    if (map.size <= max) return

    map.delete(key)
  }
}

// Stores the value as the newest entry, then drops the oldest ones past `max`.
export const rememberIn = (map, key, value, max) => {
  map.delete(key)
  map.set(key, value)
  keepAtMost(map, max)
}

// Keeps at most maxEntries in a Map of { expiresAt } entries: expired ones go first, then the
// oldest added.
export const makeRoom = (entries, maxEntries, now) => {
  if (entries.size <= maxEntries) return

  for (const [key, entry] of entries) {
    if (entry.expiresAt <= now) entries.delete(key)
  }

  keepAtMost(entries, maxEntries)
}

// TTL cache of promises, so two callers asking for the same thing share one request.
// A failed load is dropped right away and the next caller tries again.
export const createCache = ({ maxEntries = MAX_CALLS } = {}) => {
  const entries = new Map()

  // `fresh: true` loads again even when a fresh copy is there, and keeps the new one.
  const remember = (key, ttlMs, load, { fresh = false } = {}) => {
    const now = Date.now()
    const hit = entries.get(key)
    const usable = !fresh && hit && hit.expiresAt > now
    if (usable) return hit.promise

    entries.delete(key)
    makeRoom(entries, maxEntries - 1, now)

    const promise = Promise.resolve().then(load)
    entries.set(key, { promise, expiresAt: now + ttlMs })

    promise.catch(() => {
      if (entries.get(key)?.promise === promise) entries.delete(key)
    })

    return promise
  }

  const clear = () => entries.clear()

  return { remember, clear, size: () => entries.size }
}

/**
 * Per-token cache in front of a batched endpoint, so any mix of addresses reuses what an
 * earlier call fetched, and a batch still in flight is shared. `loadBatch(keys)` resolves
 * to a Map of key to value for a batch that answered, or null when the call failed. A failed
 * batch is forgotten right away, so its keys are asked again next time.
 */
export const createTokenCache = ({ maxEntries = MAX_TOKENS } = {}) => {
  const entries = new Map()

  const isFresh = (key, now) => (entries.get(key)?.expiresAt ?? 0) > now

  const forgetFailed = (key, promise) => {
    promise.then((result) => {
      if (!result && entries.get(key)?.promise === promise) entries.delete(key)
    })
  }

  const startBatch = (batch, ttlMs, loadBatch) => {
    const batchPromise = Promise.resolve()
      .then(() => loadBatch(batch))
      .catch(() => null)

    const expiresAt = Date.now() + ttlMs

    for (const key of batch) {
      const promise = batchPromise.then((found) => {
        return found
          ? { value: found.get(key) ?? null }
          : null
      })

      entries.delete(key)
      entries.set(key, { promise, expiresAt })
      forgetFailed(key, promise)
    }
  }

  // Resolves to a Map of key to value, holding only the keys whose batch answered. Fresh
  // entries are read before making room, so a full cache never drops what this call needs.
  const getMany = async (keys, { batchSize, ttlMs, loadBatch }) => {
    const now = Date.now()
    const isFreshNow = (key) => isFresh(key, now)
    const fresh = new Map(keys.filter(isFreshNow).map((key) => [key, entries.get(key).promise]))
    const missing = [...new Set(keys)].filter((key) => !fresh.has(key))

    makeRoom(entries, maxEntries - missing.length, now)
    for (const batch of chunk(missing, batchSize)) startBatch(batch, ttlMs, loadBatch)

    // Hold promises for this caller before trimming a batch larger than the cache.
    const pending = keys.map((key) => fresh.get(key) ?? entries.get(key).promise)
    keepAtMost(entries, maxEntries)
    const results = await Promise.all(pending)

    const answered = keys
      .map((key, index) => [key, results[index]])
      .filter(([, result]) => result)

    return new Map(answered.map(([key, result]) => [key, result.value]))
  }

  const clear = () => entries.clear()

  return { getMany, clear, size: () => entries.size }
}
