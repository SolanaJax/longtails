import { createCache, createTokenCache } from '@/app/lib/coingecko/cache'
import { limitsOf, planOf, readKey, requestOf } from '@/app/lib/coingecko/config'
import {
  PRIORITY,
  createQueue,
  retryDelayMs,
  sendWithRetries
} from '@/app/lib/coingecko/queue'

const MAX_RETRIES = 3
const TIMEOUT_MS = 15_000
const UNAVAILABLE_FOR_MS = 3_600_000

const state = {
  queues: new Map(),
  cache: createCache(),
  tokenCaches: new Map(),
  unavailable: new Map(),
  strikes: new Map(),
  gapMs: null,
  backoffMs: null
}

// An upstream message could echo what we sent, so the key never appears in an error.
const withoutKey = (message) => {
  const key = readKey()

  return key
    ? String(message).replaceAll(key, '[key]')
    : String(message)
}

export const apiError = (status, endpoint, message) => {
  return Object.assign(new Error(withoutKey(message)), { status, endpoint })
}

export const isPlanError = (error) => error?.status === 401 || error?.status === 403

export const isNotFound = (error) => error?.status === 404

// A test's own spacing comes without the plan's per-minute budget.
const queueOf = (plan) => {
  if (!state.queues.has(plan)) {
    const { gapMs, perMinute = null } = limitsOf(plan)

    const spacing = state.gapMs === null
      ? { gapMs, perMinute }
      : { gapMs: state.gapMs }

    state.queues.set(plan, createQueue(spacing))
  }

  return state.queues.get(plan)
}

// For tests and scripts: drop caches and queues, optionally with other call spacing and
// back-off times.
export const resetClient = ({ gapMs = null, backoffMs = null } = {}) => {
  state.queues.clear()
  state.cache.clear()
  state.tokenCaches.clear()
  state.unavailable.clear()
  state.strikes.clear()
  state.gapMs = gapMs
  state.backoffMs = backoffMs
}

// One per-token cache per batched endpoint and plan. See createTokenCache.
export const tokenCacheOf = (name) => {
  const key = `${ planOf() } ${ name }`
  if (!state.tokenCaches.has(key)) state.tokenCaches.set(key, createTokenCache())

  return state.tokenCaches.get(key)
}

const isMarkedUnavailable = (plan, template) => {
  const until = state.unavailable.get(`${ plan } ${ template }`)

  return Boolean(until && until > Date.now())
}

const markUnavailable = (plan, template) => {
  state.unavailable.set(`${ plan } ${ template }`, Date.now() + UNAVAILABLE_FOR_MS)
}

const fetchOnce = async ({ url, headers }) => {
  try {
    return await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    return { ok: false, status: 0, networkError: error, headers: null }
  }
}

const readBody = async (response) => {
  try {
    return await response.json()
  } catch {
    return null
  }
}

const describe = async (response) => {
  if (response.networkError) return response.networkError.message

  const body = await readBody(response)

  return body?.status?.error_message ?? body?.errors?.[0]?.title ?? `HTTP ${ response.status }`
}

// A rate limit is for the whole IP or key, not for one call. So the wait after a 429 grows
// with every 429 in a row, across all calls, and only resets after a call gets through.
// Hammering a limited API on a short fixed wait only keeps it limited.
const waitAfter = (plan, response, attempt) => {
  const backoffMs = state.backoffMs ?? limitsOf(plan).backoffMs
  if (response.status !== 429) return retryDelayMs(response, attempt, backoffMs)

  const strikes = (state.strikes.get(plan) ?? 0) + 1
  state.strikes.set(plan, strikes)

  return retryDelayMs(response, strikes - 1, backoffMs)
}

/**
 * One Coingecko call through the shared queue, with retries on 429, 5xx and network errors.
 * Resolves to { body, endpoint, fetchedAt } or throws an error with `status` and `endpoint`.
 * `priority` places it in the queue (PRIORITY in queue.js). When `signal` aborts before the
 * call starts, it is dropped and throws an AbortError.
 */
export const callApi = async (template, options = {}) => {
  const { params = {}, query = {}, priority = PRIORITY.market, signal = null } = options
  const plan = planOf()
  const request = requestOf(template, params, query, plan)
  if (!request) throw apiError(403, template, `Not available on the ${ plan } plan`)
  if (isMarkedUnavailable(plan, template)) throw apiError(403, template, 'Not on this plan')

  const response = await sendWithRetries({
    queue: queueOf(plan),
    send: () => fetchOnce(request),
    maxRetries: MAX_RETRIES,
    waitAfter: (failed, attempt) => waitAfter(plan, failed, attempt),
    priority,
    signal
  })

  if (!response.ok) {
    const error = apiError(response.status, template, await describe(response))
    if (isPlanError(error)) markUnavailable(plan, template)

    throw error
  }

  state.strikes.delete(plan)

  const body = await readBody(response)
  if (body === null) throw apiError(502, template, 'Response was not JSON')

  return { body, endpoint: template, fetchedAt: Date.now() }
}

// The same call, cached for ttlMs under its full URL. The key holds no API key: that is a header.
export const cachedCall = (template, { params = {}, query = {}, ttlMs, priority, signal }) => {
  const plan = planOf()
  const request = requestOf(template, params, query, plan)
  const key = `${ plan } ${ request?.url ?? template }`

  return state.cache.remember(key, ttlMs, () => {
    return callApi(template, { params, query, priority, signal })
  })
}

// Runs a call and turns any failure into null, so one bad token never breaks a page.
export const orNull = async (promise) => {
  try {
    return await promise
  } catch {
    return null
  }
}
