const MAX_WAIT_MS = 60_000
const MINUTE_MS = 60_000

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Lower runs first. Batched market calls decide what is on screen, so they never wait behind
// per-token detail calls, and slow lookups such as purchase dates wait for both.
export const PRIORITY = {
  market: 0,
  detail: 1,
  background: 2
}

export const abortError = () => Object.assign(new Error('Aborted'), { name: 'AbortError' })

export const isAbortError = (error) => error?.name === 'AbortError'

const comesFirst = (a, b) => a.priority - b.priority || a.order - b.order

/**
 * Spaces out the start of each call by gapMs, most urgent first. Calls may still overlap while
 * they run. With `perMinute`, no more than that many calls start in any 60 s: a short gap lets
 * a burst go out fast, and the budget keeps a busy minute inside the plan's limit. pause()
 * pushes every waiting call back, for example after a 429. A call whose `signal` aborts while
 * it waits is dropped and rejects with an AbortError.
 */
export const createQueue = ({ gapMs, perMinute = null }) => {
  const waiting = []
  const startedAt = []
  let nextStartAt = 0
  let order = 0
  let timer = null
  let timerTarget = 0

  // How long until the minute's budget allows one more start.
  const overBudgetMs = (now) => {
    if (!perMinute) return 0

    while (startedAt.length > 0 && now - startedAt[0] >= MINUTE_MS) startedAt.shift()

    return startedAt.length < perMinute
      ? 0
      : startedAt[0] + MINUTE_MS - now
  }

  const takeNext = () => {
    let first = 0

    for (let index = 1; index < waiting.length; index += 1) {
      if (comesFirst(waiting[index], waiting[first]) < 0) first = index
    }

    return waiting.splice(first, 1)[0]
  }

  const start = (entry) => {
    if (entry.signal?.aborted) {
      entry.reject(abortError())

      return false
    }

    nextStartAt = Math.max(nextStartAt, Date.now()) + gapMs
    if (perMinute) startedAt.push(Date.now())

    Promise.resolve().then(entry.task).then(entry.resolve, entry.reject)

    return true
  }

  // Starts the next call that was not dropped. A dropped call does not use up a gap.
  const startOne = () => {
    while (waiting.length > 0) {
      if (start(takeNext())) return
    }
  }

  const wait = (onDone) => {
    timerTarget = nextStartAt
    timer = setTimeout(onDone, Math.max(0, nextStartAt - Date.now()))
  }

  // Trusts the timer instead of Date.now(), and only waits again when pause() moved the start.
  const onTimer = () => {
    timer = null

    const budgetWaitMs = overBudgetMs(Date.now())
    if (budgetWaitMs > 0) nextStartAt = Math.max(nextStartAt, Date.now() + budgetWaitMs)

    if (nextStartAt > timerTarget) {
      wait(onTimer)

      return
    }

    startOne()
    schedule()
  }

  const schedule = () => {
    if (timer || waiting.length === 0) return

    wait(onTimer)
  }

  const run = (task, { priority = PRIORITY.market, signal = null } = {}) => {
    if (signal?.aborted) return Promise.reject(abortError())

    order += 1

    return new Promise((resolve, reject) => {
      waiting.push({ task, priority, signal, resolve, reject, order })
      schedule()
    })
  }

  const pause = (ms) => {
    nextStartAt = Math.max(nextStartAt, Date.now() + ms)
  }

  return { run, pause }
}

const retryAfterMs = (response) => {
  const header = response?.headers?.get?.('retry-after')
  if (!header) return null

  const seconds = Number(header)
  if (Number.isFinite(seconds)) {
    return seconds > 0
      ? seconds * 1000
      : null
  }

  const date = Date.parse(header)

  return Number.isFinite(date)
    ? Math.max(0, date - Date.now())
    : null
}

// Honours Retry-After when the server sends a real one, otherwise doubles the wait each
// attempt. The keyless GeckoTerminal API answers 429 with 'Retry-After: 0', so 0 is ignored.
export const retryDelayMs = (response, attempt, backoffMs = 1_000) => {
  const backoff = backoffMs * 2 ** attempt

  return Math.min(MAX_WAIT_MS, retryAfterMs(response) ?? backoff)
}

export const isRetryableStatus = (status) => status === 0 || status === 429 || status >= 500

/**
 * Sends through `queue` until a response is ok or there is no point in trying again (a status
 * that will not change, or `maxRetries` used up), and returns that last response. Waits
 * `waitAfter(response, attempt)` between tries, and holds the whole queue on a 429, since a
 * rate limit is for everyone. When `signal` aborts during a wait, throws an AbortError.
 */
export const sendWithRetries = async (input) => {
  const { queue, send, maxRetries, waitAfter, priority = PRIORITY.market, signal = null } = input

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const response = await queue.run(send, { priority, signal })
    const canRetry = attempt < maxRetries && isRetryableStatus(response.status)
    if (response.ok || !canRetry) return response

    const waitMs = waitAfter(response, attempt)
    if (response.status === 429) queue.pause(waitMs)

    await sleep(waitMs)
    if (signal?.aborted) throw abortError()
  }
}
